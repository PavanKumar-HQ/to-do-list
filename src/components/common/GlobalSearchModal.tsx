// GlobalSearchModal — "Search Your Life" Across All First-Class Records (Sections 1, 38)

import React, { useState, useEffect } from 'react';
import {
  Search,
  X,
  CheckSquare,
  Bell,
  FileText,
  Lightbulb,
  Wallet,
  BookOpen,
  Users,
  ArrowRight,
  Layers,
  HelpCircle,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  Plus,
  Home,
  Inbox,
  Target,
  Settings,
  Sun,
  Moon,
  Command
} from 'lucide-react';
import { db } from '../../db/db';
import { formatMoney } from '../../utils/currency';
import { formatDisplayDate } from '../../utils/dates';
import type { EntityType } from '../../types';

interface SearchResultItem {
  id: string;
  type: EntityType;
  title: string;
  subtitle: string;
  date?: string;
}

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTo: (screen: string) => void;
  onOpenQuickAdd?: (type?: EntityType) => void;
  onToggleTheme?: () => void;
  currentTheme?: 'light' | 'dark';
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigateTo,
  onOpenQuickAdd,
  onToggleTheme,
  currentTheme = 'light'
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'task' | 'loop' | 'commitment' | 'decision' | 'note' | 'expense' | 'person' | 'event'>('all');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const commands: CommandItem[] = React.useMemo(() => {
    const list: CommandItem[] = [];
    if (onOpenQuickAdd) {
      list.push({
        id: 'cmd_new_task',
        label: 'New Task',
        hint: 'Create a task with due date & priority',
        icon: <Plus size={16} color="var(--accent)" />,
        run: () => { onClose(); onOpenQuickAdd('task'); }
      });
      list.push({
        id: 'cmd_quick_inbox',
        label: 'Quick Capture to Inbox',
        hint: 'Save an uncategorized thought or note',
        icon: <Inbox size={16} color="var(--warning)" />,
        run: () => { onClose(); onOpenQuickAdd('inbox'); }
      });
    }
    if (onToggleTheme) {
      list.push({
        id: 'cmd_toggle_theme',
        label: currentTheme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        hint: 'Toggle appearance',
        icon: currentTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
        run: () => { onToggleTheme(); onClose(); }
      });
    }
    const navTargets: Array<{ id: string; label: string; icon: React.ReactNode }> = [
      { id: 'home', label: 'Go to Home', icon: <Home size={16} /> },
      { id: 'tasks', label: 'Go to Tasks', icon: <CheckSquare size={16} /> },
      { id: 'projects', label: 'Go to Projects', icon: <Layers size={16} /> },
      { id: 'inbox', label: 'Go to Universal Inbox', icon: <Inbox size={16} /> },
      { id: 'memory', label: 'Go to Memory Vault', icon: <FileText size={16} /> },
      { id: 'graph', label: 'Go to Knowledge Graph', icon: <Layers size={16} /> },
      { id: 'assistant', label: 'Go to Local Recall & AI', icon: <Search size={16} /> },
      { id: 'notes', label: 'Go to Notes & Ideas', icon: <FileText size={16} /> },
      { id: 'calendar', label: 'Go to Calendar', icon: <Calendar size={16} /> },
      { id: 'goals', label: 'Go to Goals & Habits', icon: <Target size={16} /> },
      { id: 'reviews', label: 'Go to Reviews & Analytics', icon: <CheckCircle2 size={16} /> },
      { id: 'loops', label: 'Go to Open Loops', icon: <HelpCircle size={16} /> },
      { id: 'settings', label: 'Go to Settings & Backups', icon: <Settings size={16} /> }
    ];
    navTargets.forEach((n) => {
      list.push({
        id: `nav_${n.id}`,
        label: n.label,
        hint: 'Navigate',
        icon: n.icon,
        run: () => { onNavigateTo(n.id); onClose(); }
      });
    });
    return list;
  }, [onOpenQuickAdd, onToggleTheme, currentTheme, onNavigateTo, onClose]);

  const matchingCommands = React.useMemo(() => {
    const term = query.trim().replace(/^>/, '').toLowerCase();
    if (!term) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(term) || c.hint.toLowerCase().includes(term)
    );
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, typeFilter, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      return;
    }
  }, [isOpen]);

  useEffect(() => {
    const term = query.trim().toLowerCase();
    if (!term) {
      setResults([]);
      return;
    }

    setIsSearching(true);
    const searchTimer = setTimeout(async () => {
      try {
        const found: SearchResultItem[] = [];

        // Tasks
        if (typeFilter === 'all' || typeFilter === 'task') {
          const tasks = await db.tasks
            .filter((t) => !t.deletedAt && (t.title.toLowerCase().includes(term) || (t.description || '').toLowerCase().includes(term) || (t.why || '').toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          tasks.forEach((t) => {
            found.push({
              id: t.id,
              type: 'task',
              title: t.title,
              subtitle: `Task · ${t.status} ${t.why ? `· Why: ${t.why}` : ''}`,
              date: t.dueDate
            });
          });
        }

        // Open Loops
        if (typeFilter === 'all' || typeFilter === 'loop') {
          const loops = await db.openLoops
            .filter((l) => !l.deletedAt && (l.title.toLowerCase().includes(term) || (l.waitingOnPersonName || '').toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          loops.forEach((l) => {
            found.push({
              id: l.id,
              type: 'open_loop',
              title: l.title,
              subtitle: `Open Loop · ${l.loopType.replace('_', ' ')} ${l.waitingOnPersonName ? `· Waiting on: ${l.waitingOnPersonName}` : ''}`,
              date: l.createdAt.slice(0, 10)
            });
          });
        }

        // Commitments
        if (typeFilter === 'all' || typeFilter === 'commitment') {
          const comms = await db.commitments
            .filter((c) => !c.deletedAt && (c.what.toLowerCase().includes(term) || c.who.toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          comms.forEach((c) => {
            found.push({
              id: c.id,
              type: 'commitment',
              title: c.what,
              subtitle: `Commitment · Promised to: ${c.who} (${c.status})`,
              date: c.promisedDate
            });
          });
        }

        // Decisions
        if (typeFilter === 'all' || typeFilter === 'decision') {
          const decs = await db.decisions
            .filter((d) => !d.deletedAt && (d.title.toLowerCase().includes(term) || d.reason.toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          decs.forEach((d) => {
            found.push({
              id: d.id,
              type: 'decision',
              title: d.title,
              subtitle: `Decision · Reason: ${d.reason.slice(0, 50)}...`,
              date: d.decisionDate
            });
          });
        }

        // Notes
        if (typeFilter === 'all' || typeFilter === 'note') {
          const notes = await db.notes
            .filter((n) => !n.deletedAt && (n.title.toLowerCase().includes(term) || n.content.toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          notes.forEach((n) => {
            found.push({
              id: n.id,
              type: 'note',
              title: n.title,
              subtitle: n.content ? (n.content.length > 50 ? n.content.slice(0, 50) + '...' : n.content) : 'Empty note',
              date: n.updatedAt ? n.updatedAt.slice(0, 10) : undefined
            });
          });
        }

        // Expenses
        if (typeFilter === 'all' || typeFilter === 'expense') {
          const expenses = await db.expenses
            .filter((e) => !e.deletedAt && ((e.notes || '').toLowerCase().includes(term) || e.category.toLowerCase().includes(term) || (e.why || '').toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          expenses.forEach((e) => {
            found.push({
              id: e.id,
              type: 'expense',
              title: `${formatMoney(e.amountMinor)} · ${e.category}`,
              subtitle: e.notes || e.why || `${e.paymentMethod.toUpperCase()} expense`,
              date: e.date
            });
          });
        }

        // People
        if (typeFilter === 'all' || typeFilter === 'person') {
          const people = await db.people
            .filter((p) => !p.deletedAt && (p.name.toLowerCase().includes(term) || (p.relationship || '').toLowerCase().includes(term) || (p.notes || '').toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          people.forEach((p) => {
            found.push({
              id: p.id,
              type: 'person',
              title: p.name,
              subtitle: `Person · ${p.relationship || 'Contact'} ${p.notes ? `· ${p.notes}` : ''}`,
              date: p.createdAt.slice(0, 10)
            });
          });
        }

        // Events
        if (typeFilter === 'all' || typeFilter === 'event') {
          const events = await db.events
            .filter((e) => !e.deletedAt && (e.title.toLowerCase().includes(term) || (e.notes || '').toLowerCase().includes(term) || (e.location || '').toLowerCase().includes(term)))
            .limit(15)
            .toArray();
          events.forEach((e) => {
            found.push({
              id: e.id,
              type: 'event',
              title: e.title,
              subtitle: `Event · ${e.startTime || 'All day'} ${e.location ? `· ${e.location}` : ''}`,
              date: e.date
            });
          });
        }

        // Warranties
        if (typeFilter === 'all') {
          const warranties = await db.warranties
            .filter((w) => !w.deletedAt && (w.itemName.toLowerCase().includes(term) || (w.brand || '').toLowerCase().includes(term) || (w.serialNumber || '').toLowerCase().includes(term)))
            .limit(10)
            .toArray();
          warranties.forEach((w) => {
            found.push({
              id: w.id,
              type: 'warranty',
              title: `${w.itemName} ${w.brand ? `(${w.brand})` : ''}`,
              subtitle: `Warranty · Expires: ${w.warrantyEnd} (${w.status})`,
              date: w.warrantyEnd
            });
          });
        }

        // Family Members
        if (typeFilter === 'all' || typeFilter === 'person') {
          const family = await db.familyMembers
            .filter((fm) => !fm.deletedAt && (fm.name.toLowerCase().includes(term) || fm.relationship.toLowerCase().includes(term) || (fm.notes || '').toLowerCase().includes(term)))
            .limit(10)
            .toArray();
          family.forEach((fm) => {
            found.push({
              id: fm.id,
              type: 'family_member',
              title: `${fm.name} · Family`,
              subtitle: `Family Care · ${fm.relationship} ${fm.notes ? `· ${fm.notes}` : ''}`,
              date: fm.createdAt.slice(0, 10)
            });
          });
        }

        // Documents
        if (typeFilter === 'all') {
          const docs = await db.documents
            .filter((d) => !d.deletedAt && (d.title.toLowerCase().includes(term) || d.fileName.toLowerCase().includes(term) || (d.notes || '').toLowerCase().includes(term)))
            .limit(10)
            .toArray();
          docs.forEach((d) => {
            found.push({
              id: d.id,
              type: 'document',
              title: d.title,
              subtitle: `Document · ${d.category.toUpperCase()} · ${d.fileName}`,
              date: d.createdAt.slice(0, 10)
            });
          });
        }

        setResults(found);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 150);

    return () => clearTimeout(searchTimer);
  }, [query, typeFilter]);

  if (!isOpen) return null;

  const getIcon = (type: EntityType) => {
    switch (type) {
      case 'task': return <CheckSquare size={16} color="var(--accent)" />;
      case 'open_loop': return <Layers size={16} color="#d97706" />;
      case 'commitment': return <CheckCircle2 size={16} color="#059669" />;
      case 'decision': return <HelpCircle size={16} color="#7c3aed" />;
      case 'note': return <FileText size={16} color="#2563eb" />;
      case 'expense': return <Wallet size={16} color="#dc2626" />;
      case 'person': return <Users size={16} color="#0891b2" />;
      case 'family_member': return <Users size={16} color="#ec4899" />;
      case 'event': return <Calendar size={16} color="#4f46e5" />;
      case 'canvas': return <FileText size={16} color="#8b5cf6" />;
      case 'warranty': return <ShieldCheck size={16} color="#f59e0b" />;
      case 'document': return <FileText size={16} color="#10b981" />;
      default: return <Search size={16} />;
    }
  };

  const handleSelectResult = (item: SearchResultItem) => {
    let screen = 'home';
    if (item.type === 'task') screen = 'tasks';
    else if (item.type === 'open_loop' || item.type === 'commitment' || item.type === 'decision') screen = 'loops';
    else if (item.type === 'note') screen = 'notes';
    else if (item.type === 'expense') screen = 'money';
    else if (item.type === 'person') screen = 'people';
    else if (item.type === 'family_member') screen = 'family';
    else if (item.type === 'event') screen = 'calendar';
    else if (item.type === 'canvas') screen = 'canvas';
    else if (item.type === 'warranty') screen = 'warranties';
    else if (item.type === 'document') screen = 'documents';

    onNavigateTo(screen);
    onClose();
  };

  const totalNavigable = matchingCommands.length + results.length;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (totalNavigable === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalNavigable);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalNavigable) % totalNavigable);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex < matchingCommands.length) {
        matchingCommands[activeIndex]?.run();
      } else {
        const res = results[activeIndex - matchingCommands.length];
        if (res) handleSelectResult(res);
      }
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Command Palette">
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown} style={{ minHeight: '65vh', maxHeight: '85vh', maxWidth: '640px', margin: '0 auto' }}>
        <div className="sheet-handle" />

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Command size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--accent)' }} />
            <input
              type="text"
              placeholder="Search records or run a command (e.g. New Task, Go to...)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              style={{ paddingLeft: '38px', fontSize: '15px' }}
            />
          </div>
          <button onClick={onClose} className="btn-ghost btn-icon" aria-label="Close command palette">
            <X size={20} />
          </button>
        </div>

        {/* Filter chips */}
        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', marginBottom: '14px', scrollbarWidth: 'none' }}>
          {(['all', 'task', 'loop', 'commitment', 'decision', 'note', 'expense', 'person', 'event'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setTypeFilter(filter)}
              className={`btn btn-sm ${typeFilter === filter ? 'btn-primary' : 'btn-secondary'}`}
              style={{ borderRadius: 'var(--radius-full)', padding: '4px 10px', fontSize: '12px', textTransform: 'capitalize', whiteSpace: 'nowrap' }}
            >
              {filter.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {isSearching && (
            <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
              Searching your local life records...
            </div>
          )}

          {!isSearching && query.trim() && results.length === 0 && matchingCommands.length === 0 && (
            <div className="empty-state" style={{ padding: '32px 16px' }}>
              <div className="empty-state-title">No matching records or commands</div>
              <div className="empty-state-desc">
                Nothing found for "{query}". Check spelling or try a different term.
              </div>
            </div>
          )}

          {matchingCommands.length > 0 && (
            <div style={{ marginBottom: '6px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '2px 4px 6px' }}>
                Commands & Navigation
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {matchingCommands.map((cmd, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={cmd.id}
                      onClick={cmd.run}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '10px 12px',
                        background: isActive ? 'var(--accent-light)' : 'var(--bg-subtle)',
                        borderRadius: 'var(--radius-md)',
                        textAlign: 'left',
                        width: '100%',
                        border: isActive ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {cmd.icon}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>{cmd.label}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{cmd.hint}</div>
                      </div>
                      <ArrowRight size={15} color="var(--text-muted)" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results.length > 0 && (
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '4px 4px 2px' }}>
              Records
            </div>
          )}

          {results.map((res, rIdx) => {
            const isActive = matchingCommands.length + rIdx === activeIndex;
            return (
            <button
              key={`${res.type}_${res.id}`}
              onClick={() => handleSelectResult(res)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px',
                background: isActive ? 'var(--accent-light)' : 'var(--bg-subtle)',
                borderRadius: 'var(--radius-md)',
                textAlign: 'left',
                width: '100%',
                border: isActive ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                cursor: 'pointer'
              }}
            >
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  background: 'var(--bg-surface)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                {getIcon(res.type)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {res.title}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {res.subtitle}
                </div>
              </div>
              {res.date && (
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', flexShrink: 0 }}>
                  {formatDisplayDate(res.date)}
                </div>
              )}
              <ArrowRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
