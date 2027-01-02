import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Calendar,
  Plus,
  Mail,
  Send,
  FolderKanban,
  Brain,
  RefreshCw,
  AlertTriangle,
  ChevronRight,
  Pin,
  Check,
  Play,
  Pause,
  X
} from 'lucide-react';
import { db, generateId } from '../../db/db';
import {
  getTodayDateString,
  getTomorrowDateString,
  getCurrentMonthString,
  formatDisplayDate
} from '../../utils/dates';
import { formatMoney } from '../../utils/currency';
import { useTimeAwareGreeting } from '../../utils/greeting';
import { parseNaturalQuickInput } from '../../utils/naturalParser';
import { useToast } from '../common/ToastContext';
import { AttentionService } from '../../services/attentionService';
import {
  TaskRepository,
  ExpenseRepository,
  ReminderRepository
} from '../../repositories';
import { ContextModal } from '../common/ContextModal';
import { ItemDetailModal } from '../common/ItemDetailModal';
import { LifeReviewModal } from '../loops/LifeReviewModal';
import { FutureMessageModal } from '../loops/FutureMessageModal';
import { LifeLoadExplanationModal } from './LifeLoadExplanationModal';
import { MomentumCard } from './MomentumCard';
import { MissedRemindersBanner } from '../reminders/MissedRemindersBanner';
import { checkMissedReminders, refreshNextReminderTimer } from '../../services/notificationService';
import { eventBus } from '../../services/eventBus';
import type {
  AttentionItem,
  LifeLoadAssessment,
  TaskItem,
  EntityType,
  FutureMessageItem,
  ReminderItem
} from '../../types';

interface HomeViewProps {
  onNavigateTo: (screen: string) => void;
  onOpenQuickAdd: (type?: any) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onNavigateTo, onOpenQuickAdd }) => {
  const { showToast } = useToast();
  const todayStr = getTodayDateString();
  const tomorrowStr = getTomorrowDateString();
  const currentMonth = getCurrentMonthString();

  const settings = useLiveQuery(() => db.settings.get('current_settings'), []);
  const currencySymbol = settings?.currencySymbol || '₹';
  const currencyCode = settings?.currencyCode || 'INR';
  const { greeting, subtleDate } = useTimeAwareGreeting(settings?.displayName);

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
  const [captureText, setCaptureText] = useState('');
  const [isSubmittingCapture, setIsSubmittingCapture] = useState(false);
  const [isPlanningDay, setIsPlanningDay] = useState(false);
  const [focusTask, setFocusTask] = useState<TaskItem | null>(null);
  const [focusDurationMin, setFocusDurationMin] = useState(25);
  const [focusSecondsLeft, setFocusSecondsLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);

  useEffect(() => {
    if (!focusTask || !focusRunning) return;
    const timer = setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          showToast(`Focus session complete for "${focusTask.title}"`, { type: 'success' });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [focusTask, focusRunning]);

  const [attentionData, setAttentionData] = useState<{
    attentionItems: AttentionItem[];
    lifeLoad: LifeLoadAssessment | null;
    minimumDayTasks: TaskItem[];
  }>({ attentionItems: [], lifeLoad: null, minimumDayTasks: [] });

  const parsedCapture = useMemo(() => {
    if (!captureText.trim()) return null;
    return parseNaturalQuickInput(captureText);
  }, [captureText]);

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

  const allTasks = useLiveQuery(() => db.tasks.filter((t) => !t.deletedAt).toArray(), []) || [];
  const activeProjects = useLiveQuery(() => db.projects.filter((p) => !p.deletedAt && p.status === 'active').limit(4).toArray(), []) || [];
  const openLoopsList = useLiveQuery(() => db.openLoops.filter((l) => !l.deletedAt && l.status === 'open').limit(4).toArray(), []) || [];
  const recentMemories = useLiveQuery(() => db.memories.filter((m) => !m.deletedAt && !m.archivedAt).reverse().limit(4).toArray(), []) || [];
  const readyFutureMessages = useLiveQuery(() => db.futureMessages.filter((m) => !m.deletedAt && !m.isOpened && m.openDate <= todayStr).toArray(), [todayStr]) || [];
  const todayEvents = useLiveQuery(() => db.events.where('date').equals(todayStr).filter((e) => !e.deletedAt).toArray(), [todayStr]) || [];
  const todayReminders = useLiveQuery(() => db.reminders.where('date').equals(todayStr).filter((r) => !r.deletedAt && (r.status === 'active' || r.status === 'snoozed')).toArray(), [todayStr]) || [];
  const todayExpenses = useLiveQuery(() => db.expenses.where('date').equals(todayStr).filter((e) => !e.deletedAt).toArray(), [todayStr]) || [];
  const monthlyExpenses = useLiveQuery(() => db.expenses.filter((e) => !e.deletedAt && e.date.startsWith(currentMonth)).toArray(), [currentMonth]) || [];

  const upNextItems = useLiveQuery(async () => {
    const [tasks, events, reminders] = await Promise.all([
      db.tasks.where('dueDate').equals(tomorrowStr).filter((t) => !t.deletedAt && t.status !== 'completed').toArray(),
      db.events.where('date').equals(tomorrowStr).filter((e) => !e.deletedAt).toArray(),
      db.reminders.where('date').equals(tomorrowStr).filter((r) => !r.deletedAt && (r.status === 'active' || r.status === 'snoozed')).toArray()
    ]);
    return [
      ...tasks.map((t) => ({ id: t.id, title: t.title, type: 'Task' })),
      ...events.map((e) => ({ id: e.id, title: e.title, type: 'Event' })),
      ...reminders.map((r) => ({ id: r.id, title: r.title, type: 'Reminder' }))
    ];
  }, [tomorrowStr]) || [];

  const todayTasks = useMemo(
    () => allTasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived' && (!t.dueDate || t.dueDate === todayStr)),
    [allTasks, todayStr]
  );

  const backlogTasks = useMemo(
    () => allTasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived' && t.dueDate !== todayStr).slice(0, 6),
    [allTasks, todayStr]
  );

  const todayTimelineItems = useMemo(() => {
    const items: Array<{ id: string; type: 'event' | 'task' | 'reminder'; time: string; title: string; isCompleted?: boolean; rawItem: any }> = [];
    todayEvents.forEach((ev) => {
      items.push({ id: ev.id, type: 'event', time: ev.startTime || 'All day', title: ev.title, rawItem: ev });
    });
    todayTasks.forEach((t) => {
      items.push({ id: t.id, type: 'task', time: t.dueTime || 'Today', title: t.title, isCompleted: t.status === 'completed', rawItem: t });
    });
    todayReminders.forEach((r) => {
      items.push({ id: r.id, type: 'reminder', time: r.time || 'Today', title: r.title, rawItem: r });
    });
    items.sort((a, b) => {
      if (a.time === 'All day' || a.time === 'Today') return 1;
      if (b.time === 'All day' || b.time === 'Today') return -1;
      return a.time.localeCompare(b.time);
    });
    return items;
  }, [todayEvents, todayTasks, todayReminders]);

  const handleQuickCaptureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = captureText.trim();
    if (!trimmed) {
      onOpenQuickAdd('task');
      return;
    }
    setIsSubmittingCapture(true);
    try {
      const parsed = parseNaturalQuickInput(trimmed);
      if (parsed.detectedType === 'expense') {
        const exp = await ExpenseRepository.create({
          amountMinor: parsed.amountMinor || 0,
          currency: currencyCode,
          date: parsed.dueDate || todayStr,
          category: parsed.category || 'Other',
          notes: parsed.title
        });
        eventBus.emit('EXPENSE_MUTATED', { type: 'EXPENSE_MUTATED', entityId: exp.id });
        showToast(`Expense logged: ${formatMoney(parsed.amountMinor || 0, currencySymbol)}`, { type: 'success' });
      } else if (parsed.detectedType === 'reminder') {
        const rem = await ReminderRepository.create({
          title: parsed.title,
          date: parsed.dueDate || todayStr,
          time: parsed.dueTime || undefined,
          status: 'active'
        });
        eventBus.emit('REMINDER_MUTATED', { type: 'REMINDER_MUTATED', entityId: rem.id });
        showToast(`Reminder set for ${rem.date}`, { type: 'success' });
      } else if (parsed.detectedType === 'idea') {
        const nowIso = new Date().toISOString();
        await db.ideas.add({
          id: generateId(),
          title: parsed.title,
          description: '',
          category: 'General',
          tags: [],
          isPinned: false,
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso
        });
        showToast(`Idea saved: ${parsed.title}`, { type: 'success' });
      } else {
        await TaskRepository.create({
          title: parsed.title,
          status: 'todo',
          priority: 'medium',
          dueDate: parsed.dueDate || todayStr,
          dueTime: parsed.dueTime || undefined
        });
        showToast(`Task added: ${parsed.title}`, { type: 'success' });
      }
      setCaptureText('');
    } finally {
      setIsSubmittingCapture(false);
    }
  };

  const todayTotalSpentMinor = todayExpenses.reduce((sum, e) => sum + e.amountMinor, 0);
  const monthlyTotalSpentMinor = monthlyExpenses.reduce((sum, e) => sum + e.amountMinor, 0);

  if (focusTask) {
    const mins = String(Math.floor(focusSecondsLeft / 60)).padStart(2, '0');
    const secs = String(focusSecondsLeft % 60).padStart(2, '0');
    return (
      <div className="page-shell page-shell--narrow" style={{ paddingTop: '48px' }}>
        <div className="editorial-panel" style={{ padding: '32px 24px', textAlign: 'center', maxWidth: '520px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--accent)' }}>
              Focus Session
            </span>
            <button
              type="button"
              onClick={() => {
                setFocusRunning(false);
                setFocusTask(null);
              }}
              className="btn btn-secondary btn-sm"
              style={{ gap: '4px' }}
            >
              <X size={13} />
              <span>Exit</span>
            </button>
          </div>

          <h1 style={{ fontSize: '22px', fontWeight: 700, margin: 0, color: 'var(--text-primary)', lineHeight: 1.3 }}>
            {focusTask.title}
          </h1>

          <div style={{ fontSize: '52px', fontWeight: 800, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
            {mins}:{secs}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
            {[15, 25, 45].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusDurationMin(m);
                  setFocusSecondsLeft(m * 60);
                }}
                className={`btn btn-sm ${focusDurationMin === m ? 'btn-primary' : 'btn-secondary'}`}
              >
                {m}m
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setFocusRunning((r) => !r)}
              className="btn btn-primary"
              style={{ minWidth: '120px', gap: '6px' }}
            >
              {focusRunning ? <Pause size={15} /> : <Play size={15} />}
              <span>{focusRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await TaskRepository.complete(focusTask.id);
                setFocusRunning(false);
                setFocusTask(null);
                showToast('Task completed', { type: 'success' });
                refreshAttention();
              }}
              className="btn btn-secondary"
              style={{ gap: '6px' }}
            >
              <Check size={15} />
              <span>Mark Complete</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      {/* Editorial Header */}
      <header className="page-header">
        <div>
          <h1 className="page-title">{greeting}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
            <span className="page-subtitle" style={{ margin: 0 }}>
              {subtleDate || formatDisplayDate(todayStr)}
            </span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <button
              type="button"
              onClick={() => setIsLifeLoadModalOpen(true)}
              className="btn btn-secondary btn-sm"
              style={{ padding: '2px 9px', fontSize: '11.5px', minHeight: '24px' }}
            >
              Day Load: {attentionData.lifeLoad?.level || 'Balanced'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => onOpenQuickAdd('task')} className="btn btn-primary btn-sm" style={{ gap: '5px' }}>
            <Plus size={14} />
            <span>New Task</span>
          </button>
          <button type="button" onClick={() => setIsReviewModalOpen(true)} className="btn btn-secondary btn-sm">
            Check-in
          </button>
        </div>
      </header>

      {/* Alerts */}
      {missedReminders.length > 0 && (
        <div style={{ marginBottom: '14px' }}>
          <MissedRemindersBanner missedItems={missedReminders} onReview={() => onNavigateTo('reminders')} onClear={() => setMissedReminders([])} />
        </div>
      )}

      {readyFutureMessages.length > 0 && (
        <div className="editorial-panel" style={{ marginBottom: '14px', borderLeft: '3px solid var(--accent)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Mail size={15} color="var(--accent)" />
            <span style={{ fontSize: '13.5px', fontWeight: 600 }}>Note from past self: {readyFutureMessages[0].title}</span>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setFutureModalConfig({ isOpen: true, messageToRead: readyFutureMessages[0] })}>Open</button>
        </div>
      )}

      {/* Main Mobile-First Split Workspace */}
      <div className="home-workspace-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', minWidth: 0 }}>
          {/* Quick Capture */}
          <form onSubmit={handleQuickCaptureSubmit} className="editorial-panel" style={{ padding: '12px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                value={captureText}
                onChange={(e) => setCaptureText(e.target.value)}
                placeholder="Capture a task, reminder, expense, or idea..."
                disabled={isSubmittingCapture}
                style={{ flex: 1, minWidth: 0 }}
              />
              <button type="submit" disabled={isSubmittingCapture} className="btn btn-primary btn-sm" style={{ flexShrink: 0, minHeight: '38px', gap: '5px' }}>
                <Send size={13} />
                <span>Add</span>
              </button>
            </div>
            {parsedCapture && (
              <div style={{ marginTop: '6px', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Detected as <strong>{parsedCapture.detectedType}</strong>: {parsedCapture.title}
              </div>
            )}
          </form>

          {/* Visual Execution Pipeline Bar */}
          {(() => {
            const todoC = allTasks.filter((t) => t.status === 'todo' || t.status === 'inbox').length;
            const progC = allTasks.filter((t) => t.status === 'in_progress').length;
            const blockC = allTasks.filter((t) => t.status === 'blocked' || t.status === 'waiting').length;
            const doneC = allTasks.filter((t) => t.status === 'completed').length;
            const totalC = Math.max(1, todoC + progC + blockC + doneC);
            const segs = [
              { label: 'Next Up', count: todoC, color: '#D97706' },
              { label: 'In Progress', count: progC, color: '#3B82F6' },
              { label: 'Blocked', count: blockC, color: '#EF4444' },
              { label: 'Done', count: doneC, color: '#10B981' }
            ];
            return (
              <button
                type="button"
                onClick={() => onNavigateTo('tasks')}
                className="editorial-panel"
                style={{ padding: '12px 14px', textAlign: 'left', cursor: 'pointer', width: '100%' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 650, color: 'var(--text-primary)' }}>Execution Pipeline</span>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                    {todoC + progC + blockC + doneC} total tasks
                  </span>
                </div>
                <div style={{ display: 'flex', height: '8px', borderRadius: '9999px', overflow: 'hidden', background: 'var(--bg-subtle)', gap: '2px', marginBottom: '8px' }}>
                  {segs.map((s) =>
                    s.count > 0 ? (
                      <div key={s.label} style={{ width: `${(s.count / totalC) * 100}%`, background: s.color, height: '100%' }} />
                    ) : null
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  {segs.map((s) => (
                    <span key={s.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: s.color }} />
                      <span>{s.label}</span>
                      <strong style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{s.count}</strong>
                    </span>
                  ))}
                </div>
              </button>
            );
          })()}

          {/* Needs Attention */}
          {attentionData.attentionItems.length > 0 && (
            <section>
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                Needs Attention ({attentionData.attentionItems.length})
              </div>
              <div className="editorial-panel" style={{ padding: 0, overflow: 'hidden' }}>
                {attentionData.attentionItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.entityType && item.entityId) {
                        setContextModal({ isOpen: true, type: item.entityType, id: item.entityId });
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      padding: '11px 14px',
                      background: 'transparent',
                      border: 'none',
                      borderBottom: idx < attentionData.attentionItems.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                      gap: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <AlertTriangle size={15} color="var(--warning)" style={{ flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.reason}</div>
                      </div>
                    </div>
                    <ChevronRight size={15} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Today's Focus & Schedule */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Today ({todayTimelineItems.length})
              </span>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setIsPlanningDay((p) => !p)}
                  className={`btn btn-sm ${isPlanningDay ? 'btn-primary' : 'btn-secondary'}`}
                >
                  {isPlanningDay ? 'Done' : `Plan (${backlogTasks.length})`}
                </button>
                <button type="button" onClick={() => onNavigateTo('tasks')} className="btn btn-secondary btn-sm">
                  All Tasks
                </button>
              </div>
            </div>

            {isPlanningDay && (
              <div className="editorial-panel" style={{ marginBottom: '10px', background: 'var(--bg-subtle)' }}>
                <div style={{ fontSize: '12px', fontWeight: 650, marginBottom: '8px' }}>Pull from backlog into Today</div>
                {backlogTasks.length === 0 ? (
                  <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No backlog tasks available.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {backlogTasks.map((bt) => (
                      <div key={bt.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '8px 10px', background: 'var(--bg-surface)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                        <span style={{ fontSize: '13px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{bt.title}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await TaskRepository.update(bt.id, { dueDate: todayStr });
                            showToast(`Scheduled "${bt.title}" for Today`, { type: 'success' });
                            refreshAttention();
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ flexShrink: 0 }}
                        >
                          + Today
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="editorial-panel" style={{ padding: 0, overflow: 'hidden' }}>
              {todayTimelineItems.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  Nothing scheduled for today yet. Use the capture bar above to plan your day.
                </div>
              ) : (
                todayTimelineItems.map((item, idx) => {
                  const priorityRing =
                    item.rawItem?.priority === 'high' ? '#EF4444' : item.rawItem?.priority === 'low' ? '#3B82F6' : '#F59E0B';
                  return (
                    <div
                      key={`${item.type}_${item.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '11px 14px',
                        borderBottom: idx < todayTimelineItems.length - 1 ? '1px solid var(--border-subtle)' : 'none'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                        {item.type === 'task' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await TaskRepository.update(item.id, { status: item.isCompleted ? 'todo' : 'completed' });
                              refreshAttention();
                            }}
                            style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '50%',
                              border: item.isCompleted ? '2px solid var(--success)' : `2px solid ${priorityRing}`,
                              background: item.isCompleted ? 'var(--success)' : 'transparent',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              flexShrink: 0,
                              padding: 0
                            }}
                            aria-label={`Toggle ${item.title}`}
                          >
                            {item.isCompleted && <Check size={12} />}
                          </button>
                        ) : (
                          <Calendar size={16} color="var(--accent)" style={{ flexShrink: 0 }} />
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedDetail({ type: item.type, data: item.rawItem })}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            textAlign: 'left',
                            cursor: 'pointer',
                            minWidth: 0,
                            flex: 1,
                            fontSize: '14px',
                            fontWeight: 500,
                            color: item.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)',
                            textDecoration: item.isCompleted ? 'line-through' : 'none',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {item.title}
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        {item.type === 'task' && !item.isCompleted && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setFocusTask(item.rawItem);
                                setFocusSecondsLeft(focusDurationMin * 60);
                                setFocusRunning(true);
                              }}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '2px 8px', fontSize: '11px', minHeight: '24px' }}
                            >
                              Focus
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await TaskRepository.update(item.id, { isPinned: !item.rawItem?.isPinned });
                                showToast(item.rawItem?.isPinned ? 'Unpinned' : 'Pinned');
                              }}
                              className="btn-ghost"
                              style={{ padding: '4px', color: item.rawItem?.isPinned ? 'var(--accent)' : 'var(--text-tertiary)' }}
                              aria-label={`Pin ${item.title}`}
                            >
                              <Pin size={13} />
                            </button>
                          </>
                        )}
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.time}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Visual Project Progress Cards */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Active Projects ({activeProjects.length})
              </span>
              <button type="button" onClick={() => onNavigateTo('projects')} className="btn btn-secondary btn-sm">
                Projects
              </button>
            </div>
            {activeProjects.length === 0 ? (
              <div className="editorial-panel" style={{ padding: '16px', fontSize: '13px', color: 'var(--text-muted)' }}>
                No active projects yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                {activeProjects.map((p) => {
                  const pTasks = allTasks.filter((t) => t.projectId === p.id);
                  const pDone = pTasks.filter((t) => t.status === 'completed').length;
                  const pPct = pTasks.length > 0 ? Math.round((pDone / pTasks.length) * 100) : 0;
                  const pColor = p.color || 'var(--accent)';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onNavigateTo('projects')}
                      className="editorial-panel"
                      style={{
                        padding: '12px 14px',
                        borderLeft: `3px solid ${pColor}`,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '13.5px', fontWeight: 650, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.title}
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: pColor, fontVariantNumeric: 'tabular-nums' }}>
                          {pPct}%
                        </span>
                      </div>
                      <div style={{ height: '5px', borderRadius: '9999px', background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                        <div style={{ width: `${pPct}%`, height: '100%', background: pColor, borderRadius: '9999px' }} />
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>{pDone}/{pTasks.length} tasks</span>
                        {p.targetDate && <span>{formatDisplayDate(p.targetDate)}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Supporting Context Rail */}
        <aside className="home-rail">
          {/* 7-Day Visual Completion Chart */}
          <section className="editorial-panel" style={{ padding: '14px' }}>
            {(() => {
              const days = Array.from({ length: 7 }, (_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - (6 - i));
                const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                const count = allTasks.filter((t) => t.status === 'completed' && (t.completedAt || '').startsWith(iso)).length;
                return {
                  iso,
                  label: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
                  count,
                  isToday: i === 6
                };
              });
              const maxCount = Math.max(1, ...days.map((d) => d.count));
              const completedToday = allTasks.filter((t) => t.status === 'completed' && (t.completedAt || '').startsWith(todayStr)).length;
              const totalToday = completedToday + todayTasks.length;
              const pctToday = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 0;
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span style={{ fontSize: '12px', fontWeight: 650, color: 'var(--text-primary)' }}>7-Day Output</span>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums' }}>
                      {completedToday}/{totalToday} today
                    </span>
                  </div>
                  <div style={{ height: '5px', borderRadius: '9999px', background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                    <div style={{ width: `${pctToday}%`, height: '100%', background: 'var(--accent)', borderRadius: '9999px', transition: 'width 0.2s ease' }} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px', alignItems: 'end', height: '58px', paddingTop: '6px' }}>
                    {days.map((d) => {
                      const barPct = d.count === 0 ? 10 : Math.round((d.count / maxCount) * 100);
                      return (
                        <div key={d.iso} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
                          <div
                            title={`${d.count} completed`}
                            style={{
                              width: '100%',
                              maxWidth: '18px',
                              height: `${barPct}%`,
                              minHeight: '4px',
                              borderRadius: '4px',
                              background: d.isToday ? 'var(--accent)' : d.count > 0 ? 'var(--success)' : 'var(--border-light)'
                            }}
                          />
                          <span style={{ fontSize: '10px', fontWeight: d.isToday ? 700 : 500, color: d.isToday ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                            {d.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </section>

          <MomentumCard todayStr={todayStr} onNavigateTo={onNavigateTo} />

          {/* Open Loops */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <RefreshCw size={12} color="var(--warning)" /> Open Loops
              </span>
              <button type="button" onClick={() => onNavigateTo('loops')} className="btn btn-secondary btn-sm">
                View All
              </button>
            </div>
            <div className="editorial-panel" style={{ padding: '10px 12px' }}>
              {openLoopsList.length === 0 ? (
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No unresolved open loops.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {openLoopsList.map((loop) => (
                    <button
                      key={loop.id}
                      type="button"
                      onClick={() => setSelectedDetail({ type: 'loop', data: loop })}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 4px',
                        background: 'transparent',
                        border: 'none',
                        borderBottom: '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '13px',
                        color: 'var(--text-primary)'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{loop.title}</span>
                      <ChevronRight size={13} color="var(--text-tertiary)" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Recent Memory */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Brain size={12} color="var(--accent)" /> Recent Knowledge
              </span>
              <button type="button" onClick={() => onNavigateTo('memory')} className="btn btn-secondary btn-sm">
                Memory
              </button>
            </div>
            <div className="editorial-panel" style={{ padding: '10px 12px' }}>
              {recentMemories.length === 0 ? (
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No memories captured yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {recentMemories.map((mem) => (
                    <button
                      key={mem.id}
                      type="button"
                      onClick={() => onNavigateTo('memory')}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 4px',
                        background: 'transparent',
                        border: 'none',
                        borderBottom: '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '13px',
                        color: 'var(--text-primary)'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mem.title}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{mem.category}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Tomorrow & Spend */}
          <section className="editorial-panel" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 650 }}>Tomorrow</span>
              <button type="button" onClick={() => onNavigateTo('calendar')} className="btn btn-secondary btn-sm">
                Calendar
              </button>
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '10px' }}>
              {upNextItems.length > 0 ? `${upNextItems.length} scheduled for tomorrow` : 'Clear schedule tomorrow'}
            </div>
            <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Today / Month Spend</div>
                <div style={{ fontSize: '13.5px', fontWeight: 650 }}>
                  {formatMoney(todayTotalSpentMinor, currencySymbol)} / {formatMoney(monthlyTotalSpentMinor, currencySymbol)}
                </div>
              </div>
              <button type="button" onClick={() => onNavigateTo('money')} className="btn btn-secondary btn-sm">
                Money
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* Modals */}
      <LifeLoadExplanationModal isOpen={isLifeLoadModalOpen} onClose={() => setIsLifeLoadModalOpen(false)} lifeLoad={attentionData.lifeLoad} />
      <ContextModal isOpen={contextModal.isOpen} onClose={() => setContextModal({ isOpen: false, type: null, id: null })} entityType={contextModal.type} entityId={contextModal.id} />
      <LifeReviewModal isOpen={isReviewModalOpen} onClose={() => { setIsReviewModalOpen(false); refreshAttention(); }} />
      <FutureMessageModal isOpen={futureModalConfig.isOpen} onClose={() => setFutureModalConfig({ isOpen: false, messageToRead: null })} messageToRead={futureModalConfig.messageToRead} onSaved={refreshAttention} />
      <ItemDetailModal isOpen={!!selectedDetail.type} onClose={() => setSelectedDetail({ type: null, data: null })} itemType={selectedDetail.type} itemData={selectedDetail.data} onOpenContext={(type, id) => setContextModal({ isOpen: true, type, id })} />
    </div>
  );
};
