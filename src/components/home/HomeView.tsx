import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Calendar,
  Clock,
  Plus,
  Mail,
  Send,
  FolderKanban,
  BookOpen,
  RefreshCw,
  Network,
  Sparkles,
  Zap,
  ArrowRight,
  AlertCircle,
  Check,
  Lightbulb,
  FileText,
  CheckSquare
} from 'lucide-react';
import { db, generateId } from '../../db/db';
import { getTodayDateString, formatDisplayDate } from '../../utils/dates';
import { useTimeAwareGreeting } from '../../utils/greeting';
import { useToast } from '../common/ToastContext';
import { AttentionService } from '../../services/attentionService';
import { TaskRepository } from '../../repositories';
import { KnowledgeGraphService, type GraphSnapshot } from '../../services/knowledgeGraphService';
import { LocalAIService, type RecallAnswer } from '../../services/localAIService';
import { ContextModal } from '../common/ContextModal';
import { ItemDetailModal } from '../common/ItemDetailModal';
import { LifeReviewModal } from '../loops/LifeReviewModal';
import { FutureMessageModal } from '../loops/FutureMessageModal';
import { LifeLoadExplanationModal } from './LifeLoadExplanationModal';
import { MissedRemindersBanner } from '../reminders/MissedRemindersBanner';
import { checkMissedReminders, refreshNextReminderTimer } from '../../services/notificationService';
import { eventBus } from '../../services/eventBus';
import type {
  AttentionItem,
  LifeLoadAssessment,
  TaskItem,
  TaskStatus,
  EntityType,
  FutureMessageItem,
  ReminderItem
} from '../../types';

interface HomeViewProps {
  onNavigateTo: (screen: string) => void;
  onOpenQuickAdd: (type?: any) => void;
}

const MiniSparkline: React.FC<{ color: string; points: string }> = ({ color, points }) => (
  <svg className="kpi-sparkline" width="64" height="26" viewBox="0 0 72 28" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <polyline
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      points={points}
    />
  </svg>
);

export const HomeView: React.FC<HomeViewProps> = ({ onNavigateTo, onOpenQuickAdd }) => {
  const { showToast } = useToast();
  const todayStr = getTodayDateString();

  const settings = useLiveQuery(() => db.settings.get('current_settings'), []);
  const { greeting } = useTimeAwareGreeting(settings?.displayName);

  const [selectedDetail, setSelectedDetail] = useState<{
    type: 'task' | 'event' | 'reminder' | 'loop' | 'expense' | null;
    data: any | null;
  }>({ type: null, data: null });

  const [isLifeLoadModalOpen, setIsLifeLoadModalOpen] = useState(false);
  const [contextModal, setContextModal] = useState<{ isOpen: boolean; type: EntityType | null; id: string | null }>({
    isOpen: false,
    type: null,
    id: null
  });
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [futureModalConfig, setFutureModalConfig] = useState<{ isOpen: boolean; messageToRead: FutureMessageItem | null }>({
    isOpen: false,
    messageToRead: null
  });
  const [missedReminders, setMissedReminders] = useState<ReminderItem[]>([]);

  const [attentionData, setAttentionData] = useState<{
    attentionItems: AttentionItem[];
    lifeLoad: LifeLoadAssessment | null;
    minimumDayTasks: TaskItem[];
  }>({ attentionItems: [], lifeLoad: null, minimumDayTasks: [] });

  const [graphSnapshot, setGraphSnapshot] = useState<GraphSnapshot | null>(null);

  // Embedded Kanban state
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string>('all');
  const [addingInCol, setAddingInCol] = useState<TaskStatus | null>(null);
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');

  // Docked Quick Capture state
  const [quickCaptureText, setQuickCaptureText] = useState('');

  // Docked Assistant state
  const [assistantQuery, setAssistantQuery] = useState('');
  const [assistantAnswer, setAssistantAnswer] = useState<RecallAnswer | null>(null);
  const [isAskingAssistant, setIsAskingAssistant] = useState(false);

  const refreshAttention = async () => {
    try {
      const res = await AttentionService.evaluateAttention();
      setAttentionData(res);
    } catch (err) {
      console.error('Failed to evaluate attention:', err);
    }
  };

  useEffect(() => {
    refreshAttention();
    checkMissedReminders().then(setMissedReminders);
    KnowledgeGraphService.buildGraph().then(setGraphSnapshot).catch(() => {});

    const unsubMissed = eventBus.subscribe('MISSED_REMINDERS', (e) => {
      if (e.data?.items) setMissedReminders(e.data.items);
    });
    const unsubMutated = eventBus.subscribe('REMINDER_MUTATED', () => {
      checkMissedReminders().then(setMissedReminders);
      refreshNextReminderTimer();
      refreshAttention();
    });
    const unsubTask = eventBus.subscribe('TASK_MUTATED', () => refreshAttention());
    const unsubEvent = eventBus.subscribe('EVENT_MUTATED', () => refreshAttention());
    const unsubLoop = eventBus.subscribe('OPEN_LOOP_MUTATED', () => refreshAttention());

    return () => {
      unsubMissed();
      unsubMutated();
      unsubTask();
      unsubEvent();
      unsubLoop();
    };
  }, []);

  // Real Dexie Queries
  const allTasks = useLiveQuery(() => db.tasks.filter((t) => !t.deletedAt).toArray(), []) || [];
  const activeProjects = useLiveQuery(() => db.projects.filter((p) => !p.deletedAt && p.status === 'active').toArray(), []) || [];
  const allProjects = useLiveQuery(() => db.projects.filter((p) => !p.deletedAt).toArray(), []) || [];
  const openLoopsList = useLiveQuery(() => db.openLoops.filter((l) => !l.deletedAt && l.status === 'open').toArray(), []) || [];
  const memoriesCount = useLiveQuery(() => db.memories.filter((m) => !m.deletedAt && !m.archivedAt).count(), []) || 0;
  const notesCount = useLiveQuery(() => db.notes.filter((n) => !n.deletedAt).count(), []) || 0;
  const readyFutureMessages = useLiveQuery(() => db.futureMessages.filter((m) => !m.deletedAt && !m.isOpened && m.openDate <= todayStr).toArray(), [todayStr]) || [];
  const todayEvents = useLiveQuery(() => db.events.where('date').equals(todayStr).filter((e) => !e.deletedAt).toArray(), [todayStr]) || [];
  const todayReminders = useLiveQuery(() => db.reminders.where('date').equals(todayStr).filter((r) => !r.deletedAt && (r.status === 'active' || r.status === 'snoozed')).toArray(), [todayStr]) || [];
  const recentAudit = useLiveQuery(() => db.auditHistory.orderBy('timestamp').reverse().limit(5).toArray(), []) || [];

  const projectMap = useMemo(() => new Map(allProjects.map((p) => [p.id, p])), [allProjects]);

  const todayTasks = useMemo(
    () => allTasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived' && (!t.dueDate || t.dueDate === todayStr)),
    [allTasks, todayStr]
  );

  const kanbanTasks = useMemo(() => {
    return allTasks.filter((t) => {
      if (t.status === 'archived' || t.status === 'cancelled') return false;
      if (selectedProjectFilter !== 'all' && t.projectId !== selectedProjectFilter) return false;
      return true;
    });
  }, [allTasks, selectedProjectFilter]);

  const todayTimelineItems = useMemo(() => {
    const items: Array<{ id: string; type: 'event' | 'task' | 'reminder'; time: string; title: string; subtitle?: string; rawItem: any; color: string }> = [];
    todayEvents.forEach((ev) => {
      items.push({ id: ev.id, type: 'event', time: ev.startTime || 'All day', title: ev.title, subtitle: ev.location, rawItem: ev, color: '#7865D7' });
    });
    todayTasks.forEach((t) => {
      items.push({ id: t.id, type: 'task', time: t.dueTime || 'Today', title: t.title, rawItem: t, color: '#10B981' });
    });
    todayReminders.forEach((r) => {
      items.push({ id: r.id, type: 'reminder', time: r.time || 'Today', title: r.title, subtitle: 'Reminder', rawItem: r, color: '#3B82F6' });
    });
    items.sort((a, b) => {
      if (a.time === 'All day' || a.time === 'Today') return 1;
      if (b.time === 'All day' || b.time === 'Today') return -1;
      return a.time.localeCompare(b.time);
    });
    return items;
  }, [todayEvents, todayTasks, todayReminders]);

  const handleInlineCreateTask = async (status: TaskStatus, e: React.FormEvent) => {
    e.preventDefault();
    const title = inlineTaskTitle.trim();
    if (!title) return;
    await TaskRepository.create({
      title,
      status,
      priority: 'medium',
      projectId: selectedProjectFilter !== 'all' ? selectedProjectFilter : undefined,
      dueDate: status === 'todo' ? todayStr : undefined
    });
    setInlineTaskTitle('');
    setAddingInCol(null);
    showToast('Task added', { type: 'success' });
  };

  const handleAskAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = assistantQuery.trim();
    if (!q) return;
    setIsAskingAssistant(true);
    try {
      const res = await LocalAIService.ask(q);
      setAssistantAnswer(res);
    } finally {
      setIsAskingAssistant(false);
    }
  };

  const handleQuickCaptureCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickCaptureText.trim();
    if (!text) {
      onOpenQuickAdd('task');
      return;
    }
    const nowIso = new Date().toISOString();
    await db.inbox.add({
      id: generateId(),
      rawText: text,
      tags: [],
      isProcessed: false,
      createdAt: nowIso,
      updatedAt: nowIso
    });
    setQuickCaptureText('');
    showToast('Captured to Inbox', { type: 'success' });
  };

  const dateChipText = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const kanbanColumns: Array<{ id: TaskStatus; label: string; dot: string; bg: string; border: string }> = [
    { id: 'inbox', label: 'Backlog', dot: '#6E6E7A', bg: 'var(--bg-subtle)', border: 'var(--border-subtle)' },
    { id: 'todo', label: 'Next Up', dot: '#D97706', bg: 'color-mix(in srgb, var(--warning-light) 45%, var(--bg-surface))', border: 'var(--border-subtle)' },
    { id: 'in_progress', label: 'In Progress', dot: '#3B82F6', bg: 'color-mix(in srgb, var(--info-light) 50%, var(--bg-surface))', border: 'var(--border-subtle)' },
    { id: 'blocked', label: 'Blocked', dot: '#DC2626', bg: 'color-mix(in srgb, var(--danger-light) 45%, var(--bg-surface))', border: 'var(--border-subtle)' },
    { id: 'completed', label: 'Done', dot: '#10B981', bg: 'color-mix(in srgb, var(--success-light) 45%, var(--bg-surface))', border: 'var(--border-subtle)' }
  ];

  const miniNodes = (graphSnapshot?.nodes || []).slice(0, 7);
  const miniEdges = (graphSnapshot?.edges || []).slice(0, 8);
  const featuredProject = activeProjects[0] || allProjects[0] || null;
  const featuredProjectTasks = featuredProject ? allTasks.filter((t) => t.projectId === featuredProject.id) : [];
  const featuredProjectDone = featuredProjectTasks.filter((t) => t.status === 'completed').length;
  const featuredProjectPct = featuredProjectTasks.length > 0 ? Math.round((featuredProjectDone / featuredProjectTasks.length) * 100) : 0;

  return (
    <div className="bento-home-shell">
      {/* 1. TOP ROW: ATMOSPHERIC SCENIC HERO + DOCKED QUICK CAPTURE */}
      <div className="bento-top-grid">
        <section
          style={{
            position: 'relative',
            borderRadius: '16px',
            overflow: 'hidden',
            padding: '22px 24px',
            background: 'linear-gradient(120deg, var(--bg-surface) 0%, color-mix(in srgb, var(--accent) 12%, var(--bg-surface)) 55%, color-mix(in srgb, var(--accent) 26%, var(--bg-subtle)) 100%)',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '16px',
            minHeight: '196px'
          }}
        >
          {/* Offline SVG Architectural Horizon Artwork */}
          <svg
            viewBox="0 0 480 180"
            preserveAspectRatio="xMaxYMid slice"
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: 0,
              top: 0,
              height: '100%',
              width: '55%',
              opacity: 0.45,
              pointerEvents: 'none'
            }}
          >
            <defs>
              <linearGradient id="heroHill1" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.06" />
              </linearGradient>
            </defs>
            <circle cx="380" cy="48" r="34" fill="var(--accent)" fillOpacity="0.16" />
            <path d="M0 155 Q120 95 240 130 T480 105 L480 180 L0 180 Z" fill="url(#heroHill1)" />
            <path d="M80 180 Q210 118 330 145 T480 132 L480 180 Z" fill="var(--accent)" fillOpacity="0.14" />
            <rect x="330" y="72" width="44" height="58" rx="6" fill="var(--bg-surface)" fillOpacity="0.55" />
            <rect x="342" y="54" width="20" height="22" rx="4" fill="var(--bg-surface)" fillOpacity="0.65" />
            <rect x="378" y="88" width="32" height="42" rx="5" fill="var(--bg-surface)" fillOpacity="0.45" />
          </svg>

          <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <button
                type="button"
                onClick={() => setIsLifeLoadModalOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  background: 'rgba(24, 23, 38, 0.72)',
                  color: '#F3F2EE',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginBottom: '10px'
                }}
              >
                <Calendar size={12} color="#A496EE" />
                <span>{dateChipText}</span>
              </button>
              <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: '0 0 4px 0', lineHeight: 1.15 }}>
                {greeting}
              </h1>
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
                Build. Learn. Grow.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsReviewModalOpen(true)}
              className="btn btn-secondary btn-sm"
              style={{ borderRadius: '9999px' }}
            >
              Daily Check-in
            </button>
          </div>

          {/* 4 Inline Hero Metric Pills */}
          <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
            {[
              { label: 'Today', count: todayTasks.length, screen: 'tasks', color: 'var(--info)' },
              { label: 'Projects', count: activeProjects.length, screen: 'projects', color: 'var(--accent)' },
              { label: 'Open Loops', count: openLoopsList.length, screen: 'loops', color: 'var(--warning)' },
              { label: 'Knowledge', count: memoriesCount + notesCount, screen: 'memory', color: 'var(--success)' }
            ].map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => onNavigateTo(m.screen)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'var(--bg-surface)', border: `1.5px solid ${m.color}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, color: m.color }}>
                  {m.count}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{m.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Right: Docked Quick Capture Card */}
        <aside
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '16px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
              <Zap size={15} color="var(--warning)" />
              <span>Quick Capture</span>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Press C</span>
          </div>

          <form onSubmit={handleQuickCaptureCardSubmit} style={{ display: 'flex', gap: '6px' }}>
            <input
              type="text"
              value={quickCaptureText}
              onChange={(e) => setQuickCaptureText(e.target.value)}
              placeholder="What's on your mind?"
              style={{ flex: 1, fontSize: '12.5px', padding: '8px 10px' }}
            />
            <button type="submit" className="btn btn-primary btn-sm" aria-label="Capture thought">
              <ArrowRight size={14} />
            </button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
            {[
              { label: 'Task', icon: CheckSquare, action: () => onOpenQuickAdd('task') },
              { label: 'Note', icon: FileText, action: () => onOpenQuickAdd('note') },
              { label: 'Reminder', icon: Clock, action: () => onOpenQuickAdd('reminder') },
              { label: 'Project', icon: FolderKanban, action: () => onNavigateTo('projects') }
            ].map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.label}
                  type="button"
                  onClick={tile.action}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    padding: '8px 4px',
                    borderRadius: '9px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Icon size={14} color="var(--accent)" />
                  <span>{tile.label}</span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Alerts (only when present) */}
      {missedReminders.length > 0 && (
        <MissedRemindersBanner missedItems={missedReminders} onReview={() => onNavigateTo('reminders')} onClear={() => setMissedReminders([])} />
      )}
      {readyFutureMessages.length > 0 && (
        <div className="editorial-panel" style={{ borderLeft: '3px solid var(--accent)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Mail size={16} color="var(--accent)" />
            <span style={{ fontSize: '13.5px', fontWeight: 600 }}>Note from past self: {readyFutureMessages[0].title}</span>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setFutureModalConfig({ isOpen: true, messageToRead: readyFutureMessages[0] })}>Open</button>
        </div>
      )}

      {/* 2. FOUR TINTED KPI SUMMARY CARDS */}
      <section className="bento-kpi-grid">
        <button
          type="button"
          onClick={() => onNavigateTo('tasks')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderRadius: '14px',
            background: 'color-mix(in srgb, var(--accent) 8%, var(--bg-surface))',
            border: '1px solid color-mix(in srgb, var(--accent) 18%, var(--border-subtle))',
            cursor: 'pointer',
            textAlign: 'left',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1 }}>{todayTasks.length}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500, marginTop: '2px', whiteSpace: 'nowrap' }}>Tasks Today</div>
            </div>
          </div>
          <MiniSparkline color="var(--accent)" points="2,22 18,18 32,20 46,10 58,14 70,6" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTo('projects')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderRadius: '14px',
            background: 'color-mix(in srgb, var(--success-light) 55%, var(--bg-surface))',
            border: '1px solid var(--success-border)',
            cursor: 'pointer',
            textAlign: 'left',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--success)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <FolderKanban size={18} />
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1 }}>{activeProjects.length}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500, marginTop: '2px', whiteSpace: 'nowrap' }}>Active Projects</div>
            </div>
          </div>
          <MiniSparkline color="var(--success)" points="2,24 16,20 30,17 44,19 58,11 70,8" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTo('loops')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderRadius: '14px',
            background: 'color-mix(in srgb, var(--warning-light) 55%, var(--bg-surface))',
            border: '1px solid var(--warning-border)',
            cursor: 'pointer',
            textAlign: 'left',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--warning)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <RefreshCw size={18} />
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1 }}>{openLoopsList.length}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500, marginTop: '2px', whiteSpace: 'nowrap' }}>Open Loops</div>
            </div>
          </div>
          <MiniSparkline color="var(--warning)" points="2,20 18,22 34,15 48,17 60,11 70,13" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTo('memory')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderRadius: '14px',
            background: 'color-mix(in srgb, var(--info-light) 55%, var(--bg-surface))',
            border: '1px solid var(--info-border)',
            cursor: 'pointer',
            textAlign: 'left',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--info)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <BookOpen size={18} />
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1 }}>{memoriesCount + notesCount}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500, marginTop: '2px', whiteSpace: 'nowrap' }}>Knowledge Notes</div>
            </div>
          </div>
          <MiniSparkline color="var(--info)" points="2,24 18,19 32,16 46,12 60,9 70,5" />
        </button>
      </section>

      {/* 3. MAIN WORKSPACE: EMBEDDED KANBAN + DOCKED CADENCE ASSISTANT */}
      <section className="bento-main-grid">
        {/* Left: Embedded Kanban Board */}
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '16px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            minWidth: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FolderKanban size={18} color="var(--text-primary)" />
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>Projects</h2>
              <button
                type="button"
                onClick={() => onNavigateTo('tasks')}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '11.5px', padding: '4px 10px' }}
              >
                Open Board
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={selectedProjectFilter}
                onChange={(e) => setSelectedProjectFilter(e.target.value)}
                aria-label="Filter home board by project"
                style={{ width: 'auto', fontSize: '12px', padding: '5px 8px' }}
              >
                <option value="all">All Projects</option>
                {allProjects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onOpenQuickAdd('task')}
                className="btn btn-primary btn-sm"
                style={{ gap: '5px' }}
              >
                <Plus size={14} />
                <span>New Task</span>
              </button>
            </div>
          </div>

          {/* 5 Kanban Columns */}
          <div className="bento-kanban-grid">
            {kanbanColumns.map((col) => {
              const colTasks = kanbanTasks.filter((t) => t.status === col.id).slice(0, 4);
              return (
                <div
                  key={col.id}
                  style={{
                    background: col.bg,
                    border: `1px solid ${col.border}`,
                    borderRadius: '12px',
                    padding: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    minHeight: '220px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 2px 4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: col.dot }} />
                      <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>{col.label}</span>
                    </div>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {kanbanTasks.filter((t) => t.status === col.id).length}
                    </span>
                  </div>

                  {colTasks.map((task) => {
                    const proj = task.projectId ? projectMap.get(task.projectId) : undefined;
                    const priorityTone =
                      task.priority === 'high'
                        ? { border: '#EF4444', bg: 'rgba(239, 68, 68, 0.14)', text: '#F87171', label: 'High' }
                        : task.priority === 'low'
                        ? { border: '#10B981', bg: 'rgba(16, 185, 129, 0.14)', text: '#34D399', label: 'Low' }
                        : { border: '#7865D7', bg: 'rgba(120, 101, 215, 0.16)', text: '#A496EE', label: 'Med' };
                    return (
                      <div
                        key={task.id}
                        onClick={() => setSelectedDetail({ type: 'task', data: task })}
                        style={{
                          background: `color-mix(in srgb, ${priorityTone.border} 6%, var(--bg-surface))`,
                          border: '1px solid var(--border-subtle)',
                          borderLeft: `3px solid ${priorityTone.border}`,
                          borderRadius: '9px',
                          padding: '9px 10px',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          boxShadow: 'var(--shadow-sm)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                            {task.title}
                          </span>
                          {col.id === 'completed' ? (
                            <Check size={13} color="var(--success)" style={{ flexShrink: 0 }} />
                          ) : col.id === 'blocked' ? (
                            <AlertCircle size={13} color="var(--danger)" style={{ flexShrink: 0 }} />
                          ) : null}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '5px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                            <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 6px', borderRadius: '9999px', background: priorityTone.bg, color: priorityTone.text }}>
                              {priorityTone.label}
                            </span>
                            {proj && (
                              <span style={{ fontSize: '10.5px', fontWeight: 600, padding: '1px 6px', borderRadius: '9999px', background: 'var(--accent-light)', color: 'var(--accent)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80px' }}>
                                {proj.title}
                              </span>
                            )}
                          </div>
                          {task.dueDate && <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', flexShrink: 0 }}>{formatDisplayDate(task.dueDate)}</span>}
                        </div>
                      </div>
                    );
                  })}

                  {addingInCol === col.id ? (
                    <form onSubmit={(e) => handleInlineCreateTask(col.id, e)} style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginTop: 'auto' }}>
                      <input
                        type="text"
                        autoFocus
                        placeholder="Task title..."
                        value={inlineTaskTitle}
                        onChange={(e) => setInlineTaskTitle(e.target.value)}
                        style={{ fontSize: '12px', padding: '6px 8px' }}
                      />
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button type="submit" className="btn btn-primary btn-sm" style={{ flex: 1, fontSize: '11px', padding: '4px' }}>Add</button>
                        <button type="button" onClick={() => setAddingInCol(null)} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '4px 8px' }}>✕</button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingInCol(col.id);
                        setInlineTaskTitle('');
                      }}
                      className="btn btn-secondary btn-sm"
                      style={{
                        marginTop: 'auto',
                        width: '100%',
                        fontSize: '11.5px',
                        padding: '5px 8px',
                        justifyContent: 'center'
                      }}
                    >
                      + Add Task
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Docked Cadence Assistant */}
        <aside
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '16px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            minWidth: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={15} />
              </div>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>Cadence Assistant</div>
                <div style={{ fontSize: '11px', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)' }} />
                  <span>Local Recall</span>
                </div>
              </div>
            </div>
            <button type="button" onClick={() => onNavigateTo('assistant')} className="btn btn-secondary btn-sm" style={{ fontSize: '11.5px', padding: '4px 9px' }}>
              Expand
            </button>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', minHeight: '140px' }}>
            {assistantAnswer ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ alignSelf: 'flex-end', background: 'var(--accent)', color: '#fff', padding: '8px 11px', borderRadius: '10px 10px 2px 10px', fontSize: '12.5px', maxWidth: '90%' }}>
                  {assistantQuery}
                </div>
                <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', padding: '10px', borderRadius: '10px', fontSize: '12.5px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                  {assistantAnswer.answerText}
                </div>
                {assistantAnswer.citations.slice(0, 2).map((c) => (
                  <button
                    key={`${c.entityType}_${c.entityId}`}
                    type="button"
                    onClick={() => onNavigateTo(c.entityType === 'task' ? 'tasks' : c.entityType === 'project' ? 'projects' : 'memory')}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.title}</div>
                    <div style={{ color: 'var(--accent)', fontSize: '11px', marginTop: '2px' }}>View Details →</div>
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  Ask about your tasks, decisions, projects, or memories. Powered by local deterministic recall.
                </div>
                {['What am I waiting on?', 'Show high priority tasks', 'What decisions did I record?'].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setAssistantQuery(prompt)}
                    style={{
                      textAlign: 'left',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '12px',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer'
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleAskAssistant} style={{ display: 'flex', gap: '6px', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
            <input
              type="text"
              value={assistantQuery}
              onChange={(e) => setAssistantQuery(e.target.value)}
              placeholder="Ask anything..."
              style={{ flex: 1, fontSize: '12.5px', padding: '7px 10px' }}
            />
            <button type="submit" disabled={isAskingAssistant} className="btn btn-primary btn-sm" aria-label="Send query">
              <Send size={13} />
            </button>
          </form>
        </aside>
      </section>

      {/* 4. BOTTOM 4-PANEL BENTO ROW */}
      <section className="bento-bottom-grid">
        {/* Knowledge Graph Mini Preview */}
        <div className="editorial-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
              <Network size={15} color="var(--accent)" />
              <span>Knowledge Graph</span>
            </div>
            <button type="button" onClick={() => onNavigateTo('graph')} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '3px 9px' }}>
              Open Graph
            </button>
          </div>
          <div
            onClick={() => onNavigateTo('graph')}
            style={{
              height: '130px',
              borderRadius: '10px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden'
            }}
          >
            {miniNodes.length === 0 ? (
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Create records to build your graph</span>
            ) : (
              <svg width="100%" height="100%" viewBox="0 0 240 120">
                {miniEdges.map((edge, idx) => {
                  const sIdx = miniNodes.findIndex((n) => n.id === edge.source);
                  const tIdx = miniNodes.findIndex((n) => n.id === edge.target);
                  if (sIdx < 0 || tIdx < 0) return null;
                  const sx = 40 + ((sIdx * 37) % 160);
                  const sy = 24 + ((sIdx * 29) % 72);
                  const tx = 40 + ((tIdx * 37) % 160);
                  const ty = 24 + ((tIdx * 29) % 72);
                  return <line key={idx} x1={sx} y1={sy} x2={tx} y2={ty} stroke="var(--border-strong)" strokeWidth="1.2" />;
                })}
                {miniNodes.map((n, idx) => {
                  const cx = 40 + ((idx * 37) % 160);
                  const cy = 24 + ((idx * 29) % 72);
                  return <circle key={n.id} cx={cx} cy={cy} r={idx === 0 ? 11 : 7} fill={idx === 0 ? 'var(--accent)' : 'var(--bg-surface)'} stroke="var(--accent)" strokeWidth="1.8" />;
                })}
              </svg>
            )}
          </div>
        </div>

        {/* Today's Timeline */}
        <div className="editorial-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
              <Clock size={15} color="var(--accent)" />
              <span>Today&apos;s Timeline</span>
            </div>
            <button type="button" onClick={() => onNavigateTo('calendar')} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '3px 9px' }}>
              Calendar
            </button>
          </div>
          {todayTimelineItems.length === 0 ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', padding: '12px 0' }}>No scheduled items for today.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {todayTimelineItems.slice(0, 3).map((item) => (
                <button
                  key={`${item.type}_${item.id}`}
                  type="button"
                  onClick={() => setSelectedDetail({ type: item.type, data: item.rawItem })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    background: 'var(--bg-subtle)',
                    border: 'none',
                    borderLeft: `3px solid ${item.color}`,
                    borderRadius: '6px',
                    padding: '7px 10px',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', minWidth: '42px' }}>{item.time}</span>
                  <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Open Loops */}
        <div className="editorial-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
              <RefreshCw size={15} color="var(--warning)" />
              <span>Open Loops</span>
            </div>
            <button type="button" onClick={() => onNavigateTo('loops')} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '3px 9px' }}>
              View All
            </button>
          </div>
          {openLoopsList.length === 0 ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', padding: '12px 0' }}>No unresolved open loops.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {openLoopsList.slice(0, 3).map((loop) => (
                <button
                  key={loop.id}
                  type="button"
                  onClick={() => setSelectedDetail({ type: 'loop', data: loop })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '7px 10px',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {loop.title}
                  </span>
                  <ArrowRight size={12} color="var(--text-muted)" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Project Overview */}
        <div className="editorial-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', fontWeight: 700 }}>
              <FolderKanban size={15} color="var(--accent)" />
              <span>{featuredProject ? `Project — ${featuredProject.title}` : 'Project Overview'}</span>
            </div>
            <button type="button" onClick={() => onNavigateTo('projects')} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '3px 9px' }}>
              View Project
            </button>
          </div>
          {!featuredProject ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', padding: '12px 0' }}>
              No active projects yet. Start one in Projects to track progress.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                {featuredProject.description || featuredProject.nextAction || 'Active project workspace'}
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                  <span>Progress ({featuredProjectDone}/{featuredProjectTasks.length} tasks)</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{featuredProjectPct}%</span>
                </div>
                <div style={{ height: '6px', borderRadius: '9999px', background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                  <div style={{ width: `${featuredProjectPct}%`, height: '100%', background: 'var(--accent)', borderRadius: '9999px' }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Modals */}
      <LifeLoadExplanationModal isOpen={isLifeLoadModalOpen} onClose={() => setIsLifeLoadModalOpen(false)} lifeLoad={attentionData.lifeLoad} />
      <ContextModal isOpen={contextModal.isOpen} onClose={() => setContextModal({ isOpen: false, type: null, id: null })} entityType={contextModal.type} entityId={contextModal.id} />
      <LifeReviewModal isOpen={isReviewModalOpen} onClose={() => { setIsReviewModalOpen(false); refreshAttention(); }} />
      <FutureMessageModal isOpen={futureModalConfig.isOpen} onClose={() => setFutureModalConfig({ isOpen: false, messageToRead: null })} messageToRead={futureModalConfig.messageToRead} onSaved={refreshAttention} />
      <ItemDetailModal isOpen={!!selectedDetail.type} onClose={() => setSelectedDetail({ type: null, data: null })} itemType={selectedDetail.type} itemData={selectedDetail.data} onOpenContext={(type, id) => setContextModal({ isOpen: true, type, id })} />
    </div>
  );
};
