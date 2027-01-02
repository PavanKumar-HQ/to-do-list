import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Brain,
  Plus,
  Lock,
  Unlock,
  Pin,
  History,
  Download,
  Eye,
  Edit3,
  Link2,
  AlertTriangle,
  Search,
  GitBranch,
  ExternalLink,
  Trash2,
  RotateCcw
} from 'lucide-react';
import { db } from '../../db/db';
import { MemoryRepository, MEMORY_CATEGORY_META } from '../../repositories/MemoryRepository';
import { parseSafeMarkdown, sanitizeExternalHref } from '../../utils/markdown';
import { formatDisplayDate } from '../../utils/dates';
import { useToast } from '../common/ToastContext';
import type {
  MemoryItem,
  MemoryCategory,
  MemoryRetentionState,
  MemoryEpistemicStatus,
  MemoryVersionItem
} from '../../types';

const MEMORY_TEMPLATES: Array<{ label: string; category: MemoryCategory; title: string; content: string }> = [
  {
    label: 'Decision Record',
    category: 'project',
    title: 'Decision: ',
    content: '## Context\n\n## Alternatives Considered\n- \n\n## Decision & Rationale\n\n## Consequences\n- '
  },
  {
    label: 'Meeting Note',
    category: 'relationship',
    title: 'Meeting: ',
    content: '## Attendees\n- \n\n## Key Points\n- \n\n## Commitments & Follow-ups\n- [ ] '
  },
  {
    label: 'Research & Source',
    category: 'source',
    title: 'Research: ',
    content: '## Core Claim\n\n## Evidence & Excerpts\n> \n\n## Open Questions\n- '
  },
  {
    label: 'Procedure / Runbook',
    category: 'procedural',
    title: 'Procedure: ',
    content: '## Purpose\n\n## Steps\n- [ ] Step 1\n- [ ] Step 2\n\n## Verification\n- '
  },
  {
    label: 'Lesson Learned',
    category: 'reflective',
    title: 'Lesson: ',
    content: '## What Happened\n\n## Root Cause\n\n## Rule Going Forward\n- '
  },
  {
    label: 'Principle',
    category: 'semantic',
    title: 'Principle: ',
    content: '## Core Principle\n\n## Why It Matters\n\n## When To Apply\n- '
  }
];

export const MemoryView: React.FC = () => {
  const { showToast, confirmAction } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MemoryCategory>('all');
  const [retentionFilter, setRetentionFilter] = useState<'active' | MemoryRetentionState | 'orphans'>('active');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'read' | 'edit'>('read');
  const [showHistory, setShowHistory] = useState(false);

  // Editor state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState<MemoryCategory>('semantic');
  const [draftEpistemic, setDraftEpistemic] = useState<MemoryEpistemicStatus>('fact');
  const [draftProjectId, setDraftProjectId] = useState('');
  const [draftSourceLabel, setDraftSourceLabel] = useState('');
  const [draftSourceUrl, setDraftSourceUrl] = useState('');
  const [draftTags, setDraftTags] = useState('');

  const memories = useLiveQuery(() => db.memories.filter((m) => !m.deletedAt).toArray(), []) || [];
  const projects = useLiveQuery(() => db.projects.filter((p) => !p.deletedAt).toArray(), []) || [];

  const selectedMemory = useMemo(
    () => memories.find((m) => m.id === selectedId) || null,
    [memories, selectedId]
  );

  const versions = useLiveQuery(async () => {
    if (!selectedId) return [];
    const list = await db.memoryVersions.where('memoryId').equals(selectedId).toArray();
    return list.sort((a, b) => b.versionNumber - a.versionNumber);
  }, [selectedId]) || [];

  const loadIntoEditor = (mem: MemoryItem, nextMode: 'read' | 'edit' = 'read') => {
    setSelectedId(mem.id);
    setDraftTitle(mem.title);
    setDraftContent(mem.content);
    setDraftCategory(mem.category);
    setDraftEpistemic(mem.epistemicStatus || 'fact');
    setDraftProjectId(mem.projectId || '');
    setDraftSourceLabel(mem.sourceLabel || '');
    setDraftSourceUrl(mem.sourceUrl || '');
    setDraftTags((mem.tags || []).join(', '));
    setMode(nextMode);
    setShowHistory(false);
  };

  const filteredMemories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return memories
      .filter((m) => {
        if (retentionFilter === 'active') {
          if (m.retentionState === 'archived' || m.retentionState === 'superseded') return false;
        } else if (retentionFilter === 'orphans') {
          const backlinks = MemoryRepository.getBacklinks(m.title, memories);
          if ((m.wikiLinks?.length || 0) > 0 || backlinks.length > 0) return false;
        } else if (m.retentionState !== retentionFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
        if (q) {
          const hay = `${m.title} ${m.content} ${(m.tags || []).join(' ')} ${m.sourceLabel || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pinA = a.retentionState === 'pinned' || a.retentionState === 'locked' ? 1 : 0;
        const pinB = b.retentionState === 'pinned' || b.retentionState === 'locked' ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [memories, searchTerm, categoryFilter, retentionFilter]);

  const backlinks = useMemo(() => {
    if (!selectedMemory) return [];
    return MemoryRepository.getBacklinks(selectedMemory.title, memories);
  }, [selectedMemory, memories]);

  const potentialDuplicates = useMemo(() => {
    if (!selectedMemory) return [];
    return MemoryRepository.findPotentialDuplicates(selectedMemory, memories);
  }, [selectedMemory, memories]);

  const handleCreateMemory = async (template?: typeof MEMORY_TEMPLATES[number]) => {
    const created = await MemoryRepository.create({
      title: template ? `${template.title}Untitled` : 'Untitled Memory',
      content: template ? template.content : '',
      category: template ? template.category : 'semantic',
      retentionState: 'ordinary',
      epistemicStatus: 'fact'
    });
    loadIntoEditor(created, 'edit');
    showToast('Memory created', { type: 'success' });
  };

  const handleSave = async () => {
    if (!selectedMemory) return;
    try {
      const updated = await MemoryRepository.update(selectedMemory.id, {
        title: draftTitle.trim(),
        content: draftContent,
        category: draftCategory,
        epistemicStatus: draftEpistemic,
        projectId: draftProjectId || undefined,
        sourceLabel: draftSourceLabel.trim() || undefined,
        sourceUrl: draftSourceUrl.trim() || undefined,
        tags: draftTags.split(',').map((t) => t.trim()).filter(Boolean),
        lastReviewedAt: new Date().toISOString()
      });
      loadIntoEditor(updated, 'read');
      showToast('Memory saved & versioned', { type: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save memory', { type: 'error' });
    }
  };

  const handleToggleLock = async () => {
    if (!selectedMemory) return;
    const isLocked = selectedMemory.retentionState === 'locked';
    if (isLocked) {
      const ok = await confirmAction(
        'Unlocking allows modifications to this protected memory record.',
        { title: 'Unlock Memory?', confirmLabel: 'Unlock' }
      );
      if (!ok) return;
      const updated = await MemoryRepository.setRetentionState(selectedMemory.id, 'pinned');
      loadIntoEditor(updated, mode);
      showToast('Memory unlocked (pinned)', { type: 'info' });
    } else {
      const updated = await MemoryRepository.setRetentionState(selectedMemory.id, 'locked');
      loadIntoEditor(updated, 'read');
      showToast('Memory locked against accidental edits', { type: 'success' });
    }
  };

  const handleSupersede = async () => {
    if (!selectedMemory) return;
    const successor = await MemoryRepository.supersede(selectedMemory.id, {
      title: `${selectedMemory.title} (Updated)`,
      content: selectedMemory.content,
      category: selectedMemory.category,
      projectId: selectedMemory.projectId,
      tags: selectedMemory.tags
    });
    loadIntoEditor(successor, 'edit');
    showToast('Previous memory marked superseded; editing successor.', { type: 'success' });
  };

  const handleOpenWikiLink = async (linkTitle: string) => {
    const existing = memories.find((m) => m.title.toLowerCase() === linkTitle.toLowerCase());
    if (existing) {
      loadIntoEditor(existing, 'read');
      return;
    }
    const created = await MemoryRepository.create({
      title: linkTitle,
      content: '',
      category: 'semantic'
    });
    loadIntoEditor(created, 'edit');
    showToast(`Created linked memory "${linkTitle}"`, { type: 'success' });
  };

  const handleExportMarkdown = () => {
    if (!selectedMemory) return;
    const md = MemoryRepository.exportToMarkdown(selectedMemory);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedMemory.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'memory'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!selectedMemory) return;
    if (selectedMemory.retentionState === 'locked') {
      showToast('Unlock this memory before deleting it.', { type: 'warning' });
      return;
    }
    const ok = await confirmAction(`Move "${selectedMemory.title}" to Trash?`, {
      title: 'Delete Memory?',
      confirmLabel: 'Move to Trash',
      danger: true
    });
    if (!ok) return;
    await MemoryRepository.softDelete(selectedMemory.id);
    setSelectedId(null);
    showToast('Memory moved to trash');
  };

  const renderInlineWithWikiLinks = (text: string) => {
    const parts = text.split(/(\[\[[^\]]+\]\])/g);
    return parts.map((part, i) => {
      const m = part.match(/^\[\[([^\]]+)\]\]$/);
      if (m) {
        return (
          <button
            key={i}
            type="button"
            onClick={() => handleOpenWikiLink(m[1].trim())}
            style={{
              background: 'var(--accent-light)',
              color: 'var(--accent)',
              border: 'none',
              borderRadius: '5px',
              padding: '1px 6px',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: 'inherit'
            }}
          >
            [[{m[1].trim()}]]
          </button>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="page-shell">
      <header className="page-header">
        <div>
          <h1 className="page-title">Memory Vault</h1>
          <p className="page-subtitle">
            Explicit retention, locked facts, version history, and linked recall.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            aria-label="Create memory from template"
            value=""
            onChange={(e) => {
              const tpl = MEMORY_TEMPLATES.find((t) => t.label === e.target.value);
              if (tpl) handleCreateMemory(tpl);
            }}
            style={{ width: 'auto', fontSize: '12.5px' }}
          >
            <option value="">From template...</option>
            {MEMORY_TEMPLATES.map((tpl) => (
              <option key={tpl.label} value={tpl.label}>{tpl.label}</option>
            ))}
          </select>
          <button type="button" onClick={() => handleCreateMemory()} className="btn btn-primary btn-sm" style={{ gap: '5px' }}>
            <Plus size={14} /> New Memory
          </button>
        </div>
      </header>

      <div className="split-workspace">
        {/* Left List */}
        <div className="card" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search memories, tags, sources..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ paddingLeft: '32px', fontSize: '13px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as any)} style={{ fontSize: '12px' }}>
              <option value="all">All Categories</option>
              {(Object.keys(MEMORY_CATEGORY_META) as MemoryCategory[]).map((cat) => (
                <option key={cat} value={cat}>{MEMORY_CATEGORY_META[cat].label}</option>
              ))}
            </select>
            <select value={retentionFilter} onChange={(e) => setRetentionFilter(e.target.value as any)} style={{ fontSize: '12px' }}>
              <option value="active">Active</option>
              <option value="pinned">Pinned</option>
              <option value="locked">Locked</option>
              <option value="superseded">Superseded</option>
              <option value="archived">Archived</option>
              <option value="orphans">Orphan Notes</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '62vh', overflowY: 'auto' }}>
            {filteredMemories.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 10px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                No memories match this filter.
              </div>
            ) : (
              filteredMemories.map((mem) => {
                const isSelected = mem.id === selectedId;
                return (
                  <button
                    key={mem.id}
                    type="button"
                    onClick={() => loadIntoEditor(mem, 'read')}
                    style={{
                      textAlign: 'left',
                      padding: '10px',
                      borderRadius: '9px',
                      border: isSelected ? '1.5px solid var(--accent)' : '1px solid var(--border-subtle)',
                      background: isSelected ? 'var(--accent-light)' : 'var(--bg-subtle)',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                      <span style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {mem.title}
                      </span>
                      <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                        {mem.retentionState === 'locked' && <Lock size={12} color="var(--warning)" />}
                        {mem.retentionState === 'pinned' && <Pin size={12} color="var(--accent)" />}
                      </div>
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px' }}>
                      {MEMORY_CATEGORY_META[mem.category].label} · {formatDisplayDate(mem.updatedAt)}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Main Workspace */}
        <div className="card" style={{ padding: '18px', minHeight: '480px' }}>
          {!selectedMemory ? (
            <div style={{ padding: '24px 12px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ textAlign: 'center', maxWidth: '460px', margin: '0 auto' }}>
                <Brain size={32} style={{ color: 'var(--accent)', margin: '0 auto 8px' }} />
                <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Select a memory or start from a template
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Capture principles, decisions, research, and lessons with locking, version history, and linked recall.
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                {MEMORY_TEMPLATES.map((tpl, idx) => {
                  const tones = [
                    { bg: 'color-mix(in srgb, var(--success-light) 70%, var(--bg-surface))', accent: 'var(--success)' },
                    { bg: 'color-mix(in srgb, var(--accent) 14%, var(--bg-surface))', accent: 'var(--accent)' },
                    { bg: 'color-mix(in srgb, var(--warning-light) 75%, var(--bg-surface))', accent: 'var(--warning)' },
                    { bg: 'color-mix(in srgb, var(--info-light) 75%, var(--bg-surface))', accent: 'var(--info)' },
                    { bg: 'color-mix(in srgb, var(--danger-light) 65%, var(--bg-surface))', accent: 'var(--danger)' },
                    { bg: 'color-mix(in srgb, var(--accent) 10%, var(--bg-surface))', accent: 'var(--accent)' }
                  ];
                  const tone = tones[idx % tones.length];
                  return (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => handleCreateMemory(tpl)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        minHeight: '88px',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        background: tone.bg,
                        border: '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>{tpl.label}</span>
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', background: 'var(--bg-surface)', color: tone.accent }}>
                        # {MEMORY_CATEGORY_META[tpl.category].label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div style={{ textAlign: 'center' }}>
                <button type="button" onClick={() => handleCreateMemory()} className="btn btn-primary btn-sm">
                  + Blank Memory
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Toolbar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setMode('read')}
                    className={`btn btn-sm ${mode === 'read' ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    <Eye size={14} /> Read
                  </button>
                  <button
                    type="button"
                    disabled={selectedMemory.retentionState === 'locked'}
                    onClick={() => setMode('edit')}
                    className={`btn btn-sm ${mode === 'edit' ? 'btn-primary' : 'btn-secondary'}`}
                    title={selectedMemory.retentionState === 'locked' ? 'Unlock memory to edit' : 'Edit memory'}
                  >
                    <Edit3 size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      MemoryRepository.setRetentionState(
                        selectedMemory.id,
                        selectedMemory.retentionState === 'pinned' ? 'ordinary' : 'pinned'
                      ).then((u) => loadIntoEditor(u, mode))
                    }
                    className="btn btn-secondary btn-sm"
                  >
                    <Pin size={14} /> {selectedMemory.retentionState === 'pinned' ? 'Unpin' : 'Pin'}
                  </button>
                  <button type="button" onClick={handleToggleLock} className="btn btn-secondary btn-sm">
                    {selectedMemory.retentionState === 'locked' ? <Unlock size={14} /> : <Lock size={14} />}
                    {selectedMemory.retentionState === 'locked' ? 'Unlock' : 'Lock'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => setShowHistory((p) => !p)} className="btn btn-secondary btn-sm">
                    <History size={14} /> History ({versions.length})
                  </button>
                  <button type="button" onClick={handleSupersede} className="btn btn-secondary btn-sm" title="Preserve this record and create a successor">
                    <GitBranch size={14} /> Supersede
                  </button>
                  <button type="button" onClick={handleExportMarkdown} className="btn btn-secondary btn-sm" title="Export Markdown">
                    <Download size={14} /> .md
                  </button>
                  <button type="button" onClick={handleDelete} className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} title="Move to Trash">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {selectedMemory.retentionState === 'locked' && (
                <div style={{ padding: '9px 12px', borderRadius: '8px', background: 'var(--warning-light)', color: 'var(--warning)', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Lock size={14} />
                  <span><strong>Locked Memory:</strong> Protected from accidental edits. Click Unlock to modify.</span>
                </div>
              )}

              {selectedMemory.retentionState === 'superseded' && (
                <div style={{ padding: '9px 12px', borderRadius: '8px', background: 'var(--info-light)', color: 'var(--info)', fontSize: '12.5px' }}>
                  <strong>Superseded:</strong> A newer memory replaced this record while preserving historical provenance.
                </div>
              )}

              {/* Version History Panel */}
              {showHistory && (
                <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--bg-subtle)', border: '1px solid var(--border-light)' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '8px' }}>Revision History</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                    {versions.map((v: MemoryVersionItem) => (
                      <div key={v.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', background: 'var(--bg-surface)', borderRadius: '6px', fontSize: '12px' }}>
                        <div>
                          <strong>v{v.versionNumber}</strong> · {v.changeReason || 'Update'} · {formatDisplayDate(v.createdAt)}
                        </div>
                        {selectedMemory.retentionState !== 'locked' && (
                          <button
                            type="button"
                            onClick={() => MemoryRepository.restoreVersion(selectedMemory.id, v).then((u) => loadIntoEditor(u, 'read'))}
                            className="btn btn-secondary btn-sm"
                          >
                            <RotateCcw size={12} /> Restore
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {mode === 'edit' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Memory title"
                    style={{ fontSize: '18px', fontWeight: 700 }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                    <select value={draftCategory} onChange={(e) => setDraftCategory(e.target.value as MemoryCategory)}>
                      {(Object.keys(MEMORY_CATEGORY_META) as MemoryCategory[]).map((cat) => (
                        <option key={cat} value={cat}>{MEMORY_CATEGORY_META[cat].label}</option>
                      ))}
                    </select>
                    <select value={draftEpistemic} onChange={(e) => setDraftEpistemic(e.target.value as MemoryEpistemicStatus)}>
                      <option value="fact">Confirmed Fact</option>
                      <option value="confirmed_decision">Confirmed Decision</option>
                      <option value="proposed_decision">Proposed Decision</option>
                      <option value="hypothesis">Hypothesis</option>
                      <option value="opinion">Personal Opinion</option>
                    </select>
                    <select value={draftProjectId} onChange={(e) => setDraftProjectId(e.target.value)}>
                      <option value="">No project</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={12}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="Write in Markdown... Type [[ to link memories or projects."
                    className="note-content"
                    style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '13.5px', lineHeight: 1.6 }}
                  />
                  {(() => {
                    const linkMatch = draftContent.match(/\[\[([^\[\]\n]*)$/);
                    if (!linkMatch) return null;
                    const q = linkMatch[1].toLowerCase().trim();
                    const suggestions = [
                      ...memories.filter((m) => m.id !== selectedMemory?.id).map((m) => ({ title: m.title, kind: 'Memory' })),
                      ...projects.map((p) => ({ title: p.title, kind: 'Project' }))
                    ]
                      .filter((item) => !q || item.title.toLowerCase().includes(q))
                      .slice(0, 6);
                    if (suggestions.length === 0) return null;
                    return (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>Link:</span>
                        {suggestions.map((s) => (
                          <button
                            key={`${s.kind}_${s.title}`}
                            type="button"
                            onClick={() => {
                              setDraftContent((prev) => prev.replace(/\[\[([^\[\]\n]*)$/, `[[${s.title}]] `));
                            }}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '11.5px', padding: '3px 8px' }}
                          >
                            {s.title} <span style={{ color: 'var(--text-muted)', fontSize: '10px' }}>({s.kind})</span>
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '8px' }}>
                    <input type="text" value={draftSourceLabel} onChange={(e) => setDraftSourceLabel(e.target.value)} placeholder="Source label / citation" />
                    <input type="url" value={draftSourceUrl} onChange={(e) => setDraftSourceUrl(e.target.value)} placeholder="Source URL (https://...)" />
                    <input type="text" value={draftTags} onChange={(e) => setDraftTags(e.target.value)} placeholder="Tags (comma-separated)" />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button type="button" onClick={() => setMode('read')} className="btn btn-secondary">Cancel</button>
                    <button type="button" onClick={handleSave} className="btn btn-primary">Save Memory</button>
                  </div>
                </div>
              ) : (
                <div className="note-content" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '9999px', background: 'var(--accent-light)', color: 'var(--accent)' }}>
                        {MEMORY_CATEGORY_META[selectedMemory.category].label}
                      </span>
                      {selectedMemory.epistemicStatus && (
                        <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '9999px', background: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}>
                          {selectedMemory.epistemicStatus.replace('_', ' ')}
                        </span>
                      )}
                      {selectedMemory.tags.map((tag) => (
                        <span key={tag} style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '9999px', background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}>
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <h1 style={{ fontSize: '22px', fontWeight: 700, margin: 0 }}>{selectedMemory.title}</h1>
                  </div>

                  {/* Rendered Safe Markdown */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', lineHeight: 1.65 }}>
                    {parseSafeMarkdown(selectedMemory.content).map((block, idx) => {
                      if (block.type === 'heading') {
                        const Tag = block.level === 1 ? 'h2' : block.level === 2 ? 'h3' : 'h4';
                        return <Tag key={idx} style={{ margin: '6px 0 2px', fontWeight: 700 }}>{renderInlineWithWikiLinks(block.text)}</Tag>;
                      }
                      if (block.type === 'code') {
                        return (
                          <pre key={idx} style={{ padding: '12px', borderRadius: '8px', background: 'var(--bg-subtle)', overflowX: 'auto', fontSize: '12.5px' }}>
                            <code>{block.code}</code>
                          </pre>
                        );
                      }
                      if (block.type === 'quote') {
                        return (
                          <blockquote key={idx} style={{ borderLeft: '3px solid var(--accent)', paddingLeft: '12px', color: 'var(--text-secondary)', margin: 0 }}>
                            {renderInlineWithWikiLinks(block.text)}
                          </blockquote>
                        );
                      }
                      if (block.type === 'checklist') {
                        return (
                          <ul key={idx} style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {block.items.map((it, j) => (
                              <li key={j} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input type="checkbox" readOnly checked={it.checked} style={{ accentColor: 'var(--accent)' }} />
                                <span style={{ textDecoration: it.checked ? 'line-through' : 'none' }}>{renderInlineWithWikiLinks(it.text)}</span>
                              </li>
                            ))}
                          </ul>
                        );
                      }
                      if (block.type === 'list') {
                        return (
                          <ul key={idx} style={{ paddingLeft: '20px', margin: 0 }}>
                            {block.items.map((it, j) => (
                              <li key={j}>{renderInlineWithWikiLinks(it)}</li>
                            ))}
                          </ul>
                        );
                      }
                      return <p key={idx} style={{ margin: 0 }}>{renderInlineWithWikiLinks(block.text)}</p>;
                    })}
                    {!selectedMemory.content.trim() && (
                      <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Empty memory. Click Edit to write content.</p>
                    )}
                  </div>

                  {/* Provenance & Source */}
                  {(selectedMemory.sourceLabel || selectedMemory.sourceUrl) && (
                    <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-subtle)', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong>Source:</strong>
                      <span>{selectedMemory.sourceLabel || selectedMemory.sourceUrl}</span>
                      {selectedMemory.sourceUrl && sanitizeExternalHref(selectedMemory.sourceUrl) && (
                        <a
                          href={sanitizeExternalHref(selectedMemory.sourceUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                        >
                          Open <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Backlinks */}
                  {backlinks.length > 0 && (
                    <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Link2 size={13} /> Backlinks ({backlinks.length})
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {backlinks.map((b) => (
                          <button key={b.id} type="button" onClick={() => loadIntoEditor(b, 'read')} className="btn btn-secondary btn-sm">
                            {b.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Potential Duplicates */}
                  {potentialDuplicates.length > 0 && (
                    <div style={{ padding: '9px 12px', borderRadius: '8px', background: 'var(--info-light)', color: 'var(--info)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <AlertTriangle size={14} />
                      <span>Possible related/duplicate records:</span>
                      {potentialDuplicates.map((d) => (
                        <button key={d.id} type="button" onClick={() => loadIntoEditor(d, 'read')} style={{ background: 'transparent', border: 'none', textDecoration: 'underline', color: 'inherit', cursor: 'pointer', fontWeight: 600 }}>
                          {d.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
