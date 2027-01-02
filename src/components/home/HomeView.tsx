import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckSquare,
  Square,
  Calendar,
  Wallet,
  Clock,
  ChevronRight,
  Plus,
  RotateCcw,
  Mail,
  CheckCircle2,
  ArrowRight,
  Send,
  Bell,
  HelpCircle,
  ShieldCheck,
  AlertTriangle,
  Flame,
  Sun,
  PiggyBank,
  GraduationCap,
  FolderSearch,
  Key,
  Headphones,
  Glasses,
  BarChart3,
  Target,
  Brain,
  FolderKanban,
  Pin
} from 'lucide-react';
import { db, generateId, logAudit } from '../../db/db';
import { getTodayDateString, getTomorrowDateString, getCurrentMonthString, formatDisplayDate } from '../../utils/dates';
import { formatMoney } from '../../utils/currency';
import { useTimeAwareGreeting } from '../../utils/greeting';
import { useToast } from '../common/ToastContext';
import { AttentionService } from '../../services/attentionService';
import { selectMorningTopThree, lockMorningPriorities } from '../../services/morningRitualService';
import { scanExpiringItems } from '../../services/expiryRadarService';
import { getNewYearMotivation, applyNewYearStarterPack } from '../../services/newYearService';
import { TaskRepository, CommitmentRepository, OpenLoopRepository, ExpenseRepository, ReminderRepository } from '../../repositories';
import { parseNaturalQuickInput } from '../../utils/naturalParser';
import { ContextModal } from '../common/ContextModal';
import { ItemDetailModal } from '../common/ItemDetailModal';
import { LifeReviewModal } from '../loops/LifeReviewModal';
import { FutureMessageModal } from '../loops/FutureMessageModal';
import { LifeLoadExplanationModal } from './LifeLoadExplanationModal';
import { MomentumCard } from './MomentumCard';
import { MissedRemindersBanner } from '../reminders/MissedRemindersBanner';
import { ActivityBars } from '../common/LoadingSpinner';
import { checkMissedReminders, checkUpcomingTasksAndNotify } from '../../services/notificationService';
import { eventBus } from '../../services/eventBus';
import type { AttentionItem, LifeLoadAssessment, TaskItem, EntityType, FutureMessageItem, ReminderItem } from '../../types';

interface HomeViewProps {
  onNavigateTo: (screen: string) => void;
  onOpenQuickAdd: (type?: any) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onNavigateTo, onOpenQuickAdd }) => {
  const { showToast } = useToast();
  const todayStr = getTodayDateString();
  const currentMonth = getCurrentMonthString();

  // Settings & Personalized Greeting
  const settings = useLiveQuery(() => db.settings.get('current_settings'), []);
  const currencySymbol = settings?.currencySymbol || '₹';
  const currencyCode = settings?.currencyCode || 'INR';
  const { greeting, subtleDate } = useTimeAwareGreeting(settings?.displayName);

  // Detail Modal state (for real persistent data view)
  const [selectedDetail, setSelectedDetail] = useState<{
    type: 'task' | 'event' | 'reminder' | 'loop' | 'expense' | null;
    data: any | null;
  }>({
    type: null,
    data: null
  });

  // Life Load explanation modal state
  const [isLifeLoadModalOpen, setIsLifeLoadModalOpen] = useState(false);

  // Context Modal state
  const [contextModal, setContextModal] = useState<{ isOpen: boolean; type: EntityType | null; id: string | null }>({
    isOpen: false,
    type: null,
    id: null
  });

  // Attention Engine state
  const [attentionData, setAttentionData] = useState<{
    attentionItems: AttentionItem[];
    lifeLoad: LifeLoadAssessment | null;
    minimumDayTasks: TaskItem[];
  }>({
    attentionItems: [],
    lifeLoad: null,
    minimumDayTasks: []
  });

  const [loadingAttention, setLoadingAttention] = useState(true);

  // Refresh Attention Engine
  const refreshAttention = async () => {
    try {
      const res = await AttentionService.evaluateAttention();
      setAttentionData(res);
    } catch (err) {
      console.error('Failed to evaluate attention:', err);
    } finally {
      setLoadingAttention(false);
    }
  };

  // Guided Life Review modal state
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Future Message read/open modal state
  const [futureModalConfig, setFutureModalConfig] = useState<{ isOpen: boolean; messageToRead: FutureMessageItem | null }>({
    isOpen: false,
    messageToRead: null
  });

  // Missed Reminders recovery state
  const [missedReminders, setMissedReminders] = useState<ReminderItem[]>([]);

  // Quick Capture inline input state
  const [captureText, setCaptureText] = useState('');
  const [isSubmittingCapture, setIsSubmittingCapture] = useState(false);
  const [isPlanningDay, setIsPlanningDay] = useState(false);

  const parsedCapture = useMemo(() => {
    if (!captureText.trim()) return null;
    return parseNaturalQuickInput(captureText);
  }, [captureText]);

  useEffect(() => {
    refreshAttention();
    checkMissedReminders().then(setMissedReminders);

    const unsubMissed = eventBus.subscribe('MISSED_REMINDERS', (e) => {
      if (e.data?.items) {
        setMissedReminders(e.data.items);
      }
    });

    const unsubMutated = eventBus.subscribe('REMINDER_MUTATED', () => {
      checkMissedReminders().then(setMissedReminders);
      refreshAttention();
    });

    const unsubTask = eventBus.subscribe('TASK_MUTATED', () => refreshAttention());
    const unsubEvent = eventBus.subscribe('EVENT_MUTATED', () => refreshAttention());
    const unsubLoop = eventBus.subscribe('OPEN_LOOP_MUTATED', () => refreshAttention());
    const unsubExpense = eventBus.subscribe('EXPENSE_MUTATED', () => refreshAttention());

    return () => {
      unsubMissed();
      unsubMutated();
      unsubTask();
      unsubEvent();
      unsubLoop();
      unsubExpense();
    };
  }, []);

  // Future messages arriving today
  const readyFutureMessages = useLiveQuery(() => {
    return db.futureMessages.filter(m => !m.deletedAt && !m.isOpened && m.openDate <= todayStr).toArray();
  }, [todayStr]) || [];

  const lastReviewSession = useLiveQuery(() => {
    return db.reviewSessions.orderBy('completedAt').reverse().first();
  }, []);

  // Today's tasks (due today OR unscheduled tasks created today, not completed)
  const todayTasks = useLiveQuery(() => {
    return db.tasks
      .filter((t) => !t.deletedAt && t.status !== 'completed' && (!t.dueDate || t.dueDate === todayStr))
      .toArray();
  }, [todayStr]) || [];

  // Today's events (IndexedDB date index)
  const todayEvents = useLiveQuery(() => {
    return db.events.where('date').equals(todayStr).filter((e) => !e.deletedAt).toArray();
  }, [todayStr]) || [];

  // Today's reminders (IndexedDB date index)
  const todayReminders = useLiveQuery(() => {
    return db.reminders
      .where('date')
      .equals(todayStr)
      .filter((r) => !r.deletedAt && (r.status === 'active' || r.status === 'snoozed'))
      .toArray();
  }, [todayStr]) || [];

  // Open loops (waiting on others / active loops)
  const openLoopsList = useLiveQuery(() => {
    return db.openLoops.filter((l) => !l.deletedAt && l.status === 'open').limit(5).toArray();
  }, []) || [];

  // Active projects
  const activeProjects = useLiveQuery(() => {
    return db.projects.filter((p) => !p.deletedAt && p.status === 'active').limit(4).toArray();
  }, []) || [];

  // Recent memories
  const recentMemories = useLiveQuery(() => {
    return db.memories.filter((m) => !m.deletedAt && !m.archivedAt).reverse().limit(4).toArray();
  }, []) || [];

  // Backlog tasks available to pull into Today
  const backlogTasks = useLiveQuery(() => {
    return db.tasks
      .filter((t) => !t.deletedAt && t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived' && t.dueDate !== todayStr)
      .limit(8)
      .toArray();
  }, [todayStr]) || [];

  const inProgressCount = useLiveQuery(() => {
    return db.tasks.filter((t) => !t.deletedAt && t.status === 'in_progress').count();
  }, []) || 0;

  const inboxCount = useLiveQuery(() => {
    return db.inbox.filter((i) => !i.deletedAt && !i.isProcessed).count();
  }, []) || 0;

  // Tomorrow's items for Up Next section
  const tomorrowStr = getTomorrowDateString();

  const upNextItems = useLiveQuery(async () => {
    const [tasks, events, reminders] = await Promise.all([
      db.tasks.where('dueDate').equals(tomorrowStr).filter(t => !t.deletedAt && t.status !== 'completed').toArray(),
      db.events.where('date').equals(tomorrowStr).filter(e => !e.deletedAt).toArray(),
      db.reminders.where('date').equals(tomorrowStr).filter(r => !r.deletedAt && (r.status === 'active' || r.status === 'snoozed')).toArray()
    ]);
    return [
      ...tasks.map(t => ({ id: t.id, title: t.title, type: 'Task' })),
      ...events.map(e => ({ id: e.id, title: e.title, type: 'Event' })),
      ...reminders.map(r => ({ id: r.id, title: r.title, type: 'Reminder' }))
    ];
  }, [tomorrowStr]) || [];

  // Financial metrics (IndexedDB date index)
  const todayExpenses = useLiveQuery(() => {
    return db.expenses.where('date').equals(todayStr).filter((e) => !e.deletedAt).toArray();
  }, [todayStr]) || [];

  const monthlyExpenses = useLiveQuery(() => {
    return db.expenses.filter((e) => !e.deletedAt && e.date.startsWith(currentMonth)).toArray();
  }, [currentMonth]) || [];

  const todayTotalSpentMinor = todayExpenses.reduce((sum, e) => sum + e.amountMinor, 0);
  const monthlyTotalSpentMinor = monthlyExpenses.reduce((sum, e) => sum + e.amountMinor, 0);

  // Grouped monthly expenses by category (only categories with real data)
  const activeExpenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    monthlyExpenses.forEach((e) => {
      const current = map.get(e.category) || 0;
      map.set(e.category, current + e.amountMinor);
    });
    return Array.from(map.entries())
      .map(([category, amountMinor]) => ({ category, amountMinor }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [monthlyExpenses]);

  // Real status indicators for "Worth your attention"
  const counts = useLiveQuery(async () => {
    const commitments = await db.commitments.filter(c => !c.deletedAt && c.status === 'pending').count();
    const waitingLoops = await db.openLoops.filter(l => !l.deletedAt && l.status === 'open').count();
    const waitingFollowups = await db.followups.filter(f => !f.deletedAt && f.status === 'waiting').count();
    const deadlines = await db.events.filter(e => !e.deletedAt && e.category === 'deadline' && e.date >= todayStr).count();
    return {
      commitments,
      waiting: waitingLoops + waitingFollowups,
      deadlines
    };
  }, [todayStr]) || { commitments: 0, waiting: 0, deadlines: 0 };

  // Growth & Vault queries for quick launch hub
  const habitsList = useLiveQuery(() => db.habits.filter(h => !h.deletedAt).toArray(), []) || [];
  const savingsList = useLiveQuery(() => db.savingsGoals.filter(s => !s.deletedAt).toArray(), []) || [];
  const studyList = useLiveQuery(() => db.studySubjects.filter(s => !s.deletedAt).toArray(), []) || [];
  const vaultList = useLiveQuery(() => db.vaultResources.filter(v => !v.deletedAt).toArray(), []) || [];
  const allActiveTasks = useLiveQuery(
    () => db.tasks.filter(t => !t.deletedAt && t.status !== 'completed' && t.status !== 'archived').toArray(),
    []
  ) || [];
  const warrantiesList = useLiveQuery(() => db.warranties.filter(w => !w.deletedAt).toArray(), []) || [];
  const documentsList = useLiveQuery(() => db.documents.filter(d => !d.deletedAt).toArray(), []) || [];

  const morningTopThree = useMemo(() => selectMorningTopThree(allActiveTasks, todayStr), [allActiveTasks, todayStr]);
  const allTopThreeLocked = morningTopThree.length > 0 && morningTopThree.every(t => t.isPinned && t.dueDate === todayStr);
  const expiryAlerts = useMemo(
    () => scanExpiringItems({ warranties: warrantiesList, documents: documentsList, todayStr }),
    [warrantiesList, documentsList, todayStr]
  );

  const handleLockMorningTopThree = async () => {
    if (morningTopThree.length === 0) return;
    await lockMorningPriorities(morningTopThree.map(t => t.id), todayStr);
    showToast(`Locked ${morningTopThree.length} top priorities for today`, { type: 'success' });
    refreshAttention();
  };

  const newYearMotivation = useMemo(() => getNewYearMotivation(todayStr), [todayStr]);
  const [starterApplying, setStarterApplying] = useState<string | null>(null);

  const handleApplyStarterPack = async (packId: string, goalTitle: string, habitTitle: string) => {
    setStarterApplying(packId);
    try {
      await applyNewYearStarterPack({ goalTitle, habitTitle, todayStr });
      showToast(`${newYearMotivation.targetYear} Kickstart added to Goals & Habits`, { type: 'success' });
    } finally {
      setStarterApplying(null);
    }
  };

  // Recent activity stream (only items that actually exist in the database)
  const recentActivities = useLiveQuery(async () => {
    const [tasks, expenses, notes, reminders] = await Promise.all([
      db.tasks.filter(t => !t.deletedAt).reverse().limit(3).toArray(),
      db.expenses.filter(e => !e.deletedAt).reverse().limit(3).toArray(),
      db.notes.filter(n => !n.deletedAt && !n.archivedAt).reverse().limit(3).toArray(),
      db.reminders.filter(r => !r.deletedAt).reverse().limit(3).toArray()
    ]);

    const combined: Array<{
      id: string;
      type: string;
      title: string;
      detail: string;
      timestamp: string;
    }> = [
        ...tasks.map(t => ({
          id: t.id,
          type: 'Task',
          title: t.title,
          detail: t.dueDate ? `Due ${t.dueDate}` : 'Open task',
          timestamp: t.createdAt
        })),
        ...expenses.map(e => ({
          id: e.id,
          type: 'Expense',
          title: formatMoney(e.amountMinor, currencySymbol),
          detail: e.category,
          timestamp: e.createdAt
        })),
        ...notes.map(n => ({
          id: n.id,
          type: 'Note',
          title: n.title,
          detail: (n.content || '').slice(0, 40),
          timestamp: n.createdAt
        })),
        ...reminders.map(r => ({
          id: r.id,
          type: 'Reminder',
          title: r.title,
          detail: r.time ? `${r.date} · ${r.time}` : r.date,
          timestamp: r.createdAt
        }))
      ];

    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return combined.slice(0, 3);
  }, []) || [];

  // Helper for human-readable relative time
  const formatRelativeTime = (isoString?: string) => {
    if (!isoString) return '';
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.max(0, Math.floor(diffMs / 60000));
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  // Submit Quick Capture directly from Home
  const handleQuickCaptureSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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
          date: parsed.dueDate || getTodayDateString(),
          category: parsed.category || 'Other',
          notes: parsed.title
        });
        eventBus.emit('EXPENSE_MUTATED', { type: 'EXPENSE_MUTATED', entityId: exp.id });
        showToast(`Expense logged: ${formatMoney(parsed.amountMinor || 0, currencySymbol)}`, { type: 'success' });
      } else if (parsed.detectedType === 'reminder') {
        const rem = await ReminderRepository.create({
          title: parsed.title,
          date: parsed.dueDate || getTodayDateString(),
          time: parsed.dueTime || undefined,
          status: 'active'
        });
        eventBus.emit('REMINDER_MUTATED', { type: 'REMINDER_MUTATED', entityId: rem.id });
        showToast(`Reminder set for ${rem.date}`, { type: 'success' });
      } else if (parsed.detectedType === 'idea') {
        const ideaId = generateId();
        const nowIso = new Date().toISOString();
        await db.ideas.add({
          id: ideaId,
          title: parsed.title,
          description: '',
          category: 'General',
          tags: [],
          isPinned: false,
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso
        });
        showToast(`Idea captured: ${parsed.title}`, { type: 'success' });
      } else if (parsed.detectedType === 'event') {
        const eventId = generateId();
        const nowIso = new Date().toISOString();
        await db.events.add({
          id: eventId,
          title: parsed.title,
          date: parsed.dueDate || getTodayDateString(),
          startTime: parsed.dueTime || '10:00',
          category: 'meeting',
          color: '#3b82f6',
          recurrence: 'none',
          reminderSchedule: { enabled: true, oneDayBefore: true },
          createdAt: nowIso,
          updatedAt: nowIso
        });
        eventBus.emit('EVENT_MUTATED', { type: 'EVENT_MUTATED', entityId: eventId });
        showToast(`Event added: ${parsed.title}`, { type: 'success' });
      } else {
        // Default to Task
        const task = await TaskRepository.create({
          title: parsed.title,
          dueDate: parsed.dueDate || undefined,
          dueTime: parsed.dueTime || undefined,
          status: 'todo'
        });
        eventBus.emit('TASK_MUTATED', { type: 'TASK_MUTATED', entityId: task.id });
        showToast(`Task added: ${parsed.title}`, { type: 'success' });
      }

      setCaptureText('');
      refreshAttention();
    } catch (err: any) {
      showToast(err.message || 'Failed to save', { type: 'error' });
    } finally {
      setIsSubmittingCapture(false);
    }
  };

  // Attention actions
  const handleAttentionAction = async (item: AttentionItem, action: string) => {
    try {
      if (action === 'open_context' && item.entityType && item.entityId) {
        setContextModal({ isOpen: true, type: item.entityType, id: item.entityId });
        return;
      }

      if (action === 'complete') {
        if (item.entityType === 'task' && item.entityId) {
          await TaskRepository.complete(item.entityId);
          showToast('Task marked complete', { type: 'success' });
        } else if (item.entityType === 'commitment' && item.entityId) {
          await CommitmentRepository.fulfill(item.entityId);
          showToast('Commitment fulfilled', { type: 'success' });
        } else if (item.entityType === 'followup' && item.entityId) {
          await db.followups.update(item.entityId, { status: 'resolved' });
          showToast('Follow-up marked resolved', { type: 'success' });
        } else if (item.entityType === 'decision' && item.entityId) {
          await db.decisions.update(item.entityId, { status: 'reviewed' });
          showToast('Decision reviewed', { type: 'success' });
        }
      } else if (action === 'archive') {
        if (item.entityType === 'task' && item.entityId) {
          await TaskRepository.softDelete(item.entityId);
          showToast('Task moved to trash', { type: 'info' });
        } else if (item.entityType === 'goal' && item.entityId) {
          await db.goals.update(item.entityId, { status: 'archived' });
          showToast('Goal archived', { type: 'info' });
        } else if (item.entityType === 'note' && item.entityId) {
          await db.notes.update(item.entityId, { archivedAt: new Date().toISOString() });
          showToast('Note archived', { type: 'info' });
        }
      } else if (action === 'snooze' || action === 'reschedule') {
        if (item.entityType === 'task' && item.entityId) {
          const task = await db.tasks.get(item.entityId);
          if (task) {
            const tomorrow = getTomorrowDateString();
            await TaskRepository.update(item.entityId, {
              dueDate: tomorrow,
              postponeCount: (task.postponeCount || 0) + 1,
              lastPostponedAt: new Date().toISOString()
            });
            showToast('Postponed to tomorrow', { type: 'info' });
          }
        }
      }
      refreshAttention();
    } catch (err: any) {
      showToast(err.message || 'Action failed', { type: 'error' });
    }
  };

  // Intelligent schedule-aware contextual status commentary
  const getScheduleInsight = () => {
    const activeTasksCount = todayTasks.filter((t) => t.status !== 'completed').length;
    const completedTasksCount = todayTasks.filter((t) => t.status === 'completed').length;
    const eventsCount = todayEvents.length;
    const remindersCount = todayReminders.length;
    const attentionCount = attentionData.attentionItems.length;

    // Check next upcoming event time today
    const currentHM = new Date().toTimeString().slice(0, 5);
    const nextEvent = todayEvents
      .filter((e) => !e.startTime || e.startTime >= currentHM)
      .sort((a, b) => (a.startTime || '23:59').localeCompare(b.startTime || '23:59'))[0];

    if (attentionCount > 0) {
      return {
        label: attentionCount === 1 ? '1 urgent item today' : `${attentionCount} items need attention`,
        color: 'var(--danger)',
        dotColor: 'var(--danger)'
      };
    }

    if (nextEvent && nextEvent.startTime) {
      return {
        label: `Next: ${nextEvent.title} (${nextEvent.startTime})`,
        color: 'var(--accent)',
        dotColor: 'var(--accent)'
      };
    }

    if (eventsCount > 0 && activeTasksCount > 0) {
      return {
        label: `${eventsCount} ${eventsCount === 1 ? 'event' : 'events'} • ${activeTasksCount} ${activeTasksCount === 1 ? 'task' : 'tasks'}`,
        color: 'var(--accent)',
        dotColor: 'var(--accent)'
      };
    }

    if (eventsCount > 0) {
      return {
        label: `${eventsCount} ${eventsCount === 1 ? 'event' : 'events'} scheduled`,
        color: 'var(--accent)',
        dotColor: 'var(--accent)'
      };
    }

    if (activeTasksCount > 0) {
      return {
        label: `${activeTasksCount} ${activeTasksCount === 1 ? 'task' : 'tasks'} planned`,
        color: 'var(--text-secondary)',
        dotColor: '#10b981'
      };
    }

    if (remindersCount > 0) {
      return {
        label: `${remindersCount} ${remindersCount === 1 ? 'reminder' : 'reminders'} set`,
        color: 'var(--accent)',
        dotColor: 'var(--accent)'
      };
    }

    if (completedTasksCount > 0 && activeTasksCount === 0) {
      return {
        label: 'All tasks completed today',
        color: 'var(--success)',
        dotColor: 'var(--success)'
      };
    }

    return {
      label: 'Clear schedule today',
      color: 'var(--text-secondary)',
      dotColor: 'var(--success)'
    };
  };

  const loadStatus = getScheduleInsight();
  const isOverloadedOrEssential =
    attentionData.lifeLoad?.level === 'overloaded' ||
    attentionData.lifeLoad?.level === 'heavy' ||
    attentionData.minimumDayTasks.length > 0;

  // Unified items scheduled for today in chronological order
  const todayTimelineItems = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'event' | 'task' | 'reminder';
      time: string;
      title: string;
      subtitle?: string;
      isCompleted?: boolean;
      rawItem: any;
    }> = [];

    todayEvents.forEach((ev) => {
      items.push({
        id: ev.id,
        type: 'event',
        time: ev.startTime || 'All day',
        title: ev.title,
        subtitle: ev.location,
        rawItem: ev
      });
    });

    todayTasks.forEach((t) => {
      items.push({
        id: t.id,
        type: 'task',
        time: t.dueTime || 'Today',
        title: t.title,
        isCompleted: t.status === 'completed',
        rawItem: t
      });
    });

    todayReminders.forEach((r) => {
      items.push({
        id: r.id,
        type: 'reminder',
        time: r.time || 'Today',
        title: r.title,
        subtitle: 'Reminder',
        rawItem: r
      });
    });

    // Sort items by time string
    items.sort((a, b) => {
      if (a.time === 'All day' || a.time === 'Today') return 1;
      if (b.time === 'All day' || b.time === 'Today') return -1;
      return a.time.localeCompare(b.time);
    });

    return items;
  }, [todayEvents, todayTasks, todayReminders]);

  const primaryProject = activeProjects[0] || null;
  const primaryTask = todayTasks.find((t) => t.priority === 'high') || todayTasks[0] || null;
  const hasAnyWorkspaceData =
    activeProjects.length > 0 ||
    todayTasks.length > 0 ||
    todayEvents.length > 0 ||
    recentMemories.length > 0 ||
    openLoopsList.length > 0;

  return (
    <div className="page-shell" style={{ maxWidth: '1320px' }}>
      {/* Editorial Top Strip: Date + Context + Inline Command Capture */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '20px',
          flexWrap: 'wrap',
          paddingBottom: '18px',
          marginBottom: '22px',
          borderBottom: '1px solid var(--border-subtle)'
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
            {subtleDate || formatDisplayDate(todayStr)} · {settings?.displayName?.trim() || 'Workspace'}
          </div>
          <h1 className="page-title" style={{ fontSize: '24px' }}>
            Command Center
          </h1>
        </div>

        {/* Inline Command-Style Capture (no card wrapper) */}
        <form
          onSubmit={handleQuickCaptureSubmit}
          style={{
            flex: '1 1 380px',
            maxWidth: '540px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            borderBottom: '1.5px solid var(--border-light)',
            paddingBottom: '6px'
          }}
        >
          <input
            type="text"
            value={captureText}
            onChange={(e) => setCaptureText(e.target.value)}
            placeholder="Capture a task, note, reminder, or expense..."
            disabled={isSubmittingCapture}
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 'none',
              boxShadow: 'none',
              padding: '4px 0',
              fontSize: '14px',
              color: 'var(--text-primary)'
            }}
          />
          {parsedCapture && (
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', flexShrink: 0 }}>
              {parsedCapture.detectedType}
            </span>
          )}
          <button
            type="submit"
            disabled={isSubmittingCapture}
            className="btn btn-primary btn-sm"
            style={{ flexShrink: 0, gap: '5px', borderRadius: '7px' }}
          >
            <Plus size={13} />
            <span>{captureText.trim() ? 'Capture' : 'New'}</span>
          </button>
        </form>
      </div>

      {/* Recovery & Arrived Future Messages */}
      {missedReminders.length > 0 && (
        <div style={{ marginBottom: '18px' }}>
          <MissedRemindersBanner
            missedItems={missedReminders}
            onReview={() => onNavigateTo('reminders')}
            onClear={() => setMissedReminders([])}
          />
        </div>
      )}

      {readyFutureMessages.length > 0 && (
        <div
          style={{
            marginBottom: '18px',
            padding: '10px 14px',
            borderLeft: '3px solid var(--accent)',
            background: 'var(--bg-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Mail size={15} color="var(--accent)" />
            <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Note from past self: {readyFutureMessages[0].title}
            </span>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setFutureModalConfig({ isOpen: true, messageToRead: readyFutureMessages[0] })}
          >
            Open
          </button>
        </div>
      )}

      {/* Interactive Day Pulse Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '10px',
          marginBottom: '22px'
        }}
      >
        <button type="button" className="pulse-chip" onClick={() => setIsPlanningDay((p) => !p)}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Today&apos;s Plan</div>
            <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {todayTimelineItems.length} items
            </div>
          </div>
        </button>

        <button type="button" className="pulse-chip" onClick={() => onNavigateTo('tasks')}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--info)', flexShrink: 0 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>In Progress</div>
            <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {inProgressCount} tasks
            </div>
          </div>
        </button>

        <button type="button" className="pulse-chip" onClick={() => onNavigateTo('inbox')}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: inboxCount > 0 ? 'var(--warning)' : 'var(--success)', flexShrink: 0 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Inbox Triage</div>
            <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {inboxCount} waiting
            </div>
          </div>
        </button>

        <button type="button" className="pulse-chip" onClick={() => onNavigateTo('loops')}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: openLoopsList.length > 0 ? 'var(--warning)' : 'var(--success)', flexShrink: 0 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Open Loops</div>
            <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {openLoopsList.length} active
            </div>
          </div>
        </button>
      </div>

      {/* Asymmetric Spatial Workspace: Primary Execution + Supporting Knowledge Rail */}
      <div className="home-command-grid" style={{ gap: '32px' }}>
        {/* LEFT PRIMARY REGION */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', minWidth: 0 }}>
          {/* 1. CURRENT FOCUS */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                Current Focus
              </span>
              <button
                type="button"
                onClick={() => setIsLifeLoadModalOpen(true)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  fontSize: '12px',
                  fontWeight: 500,
                  color: loadStatus.color,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: loadStatus.dotColor }} />
                <span>{loadStatus.label}</span>
              </button>
            </div>

            {primaryProject ? (
              <div
                style={{
                  padding: '18px 20px',
                  background: 'var(--bg-surface)',
                  borderLeft: `3px solid ${primaryProject.color || 'var(--accent)'}`,
                  borderTop: '1px solid var(--border-subtle)',
                  borderRight: '1px solid var(--border-subtle)',
                  borderBottom: '1px solid var(--border-subtle)',
                  borderRadius: '0 10px 10px 0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '16px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Active Project
                  </div>
                  <h2 style={{ margin: '3px 0 4px', fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {primaryProject.title}
                  </h2>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                    {primaryProject.nextAction
                      ? `Next step: ${primaryProject.nextAction}`
                      : primaryProject.description || 'Open project workspace to review milestones and linked tasks.'}
                  </p>
                </div>
                <button type="button" onClick={() => onNavigateTo('projects')} className="btn btn-primary btn-sm" style={{ gap: '5px' }}>
                  <span>Continue</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            ) : primaryTask ? (
              <div
                style={{
                  padding: '18px 20px',
                  background: 'var(--bg-surface)',
                  borderLeft: '3px solid var(--accent)',
                  borderTop: '1px solid var(--border-subtle)',
                  borderRight: '1px solid var(--border-subtle)',
                  borderBottom: '1px solid var(--border-subtle)',
                  borderRadius: '0 10px 10px 0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '16px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Priority Task {primaryTask.dueDate ? `· Due ${formatDisplayDate(primaryTask.dueDate)}` : ''}
                  </div>
                  <h2 style={{ margin: '3px 0 4px', fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {primaryTask.title}
                  </h2>
                  {primaryTask.description && (
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>{primaryTask.description}</p>
                  )}
                </div>
                <button type="button" onClick={() => onNavigateTo('tasks')} className="btn btn-primary btn-sm" style={{ gap: '5px' }}>
                  <span>Open Tasks</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            ) : (
              <div
                style={{
                  padding: '22px 20px',
                  background: 'var(--bg-subtle)',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <h2 style={{ margin: '0 0 6px', fontSize: '17px', fontWeight: 650, color: 'var(--text-primary)' }}>
                  Your workspace is ready.
                </h2>
                <p style={{ margin: '0 0 14px', fontSize: '13.5px', color: 'var(--text-muted)', maxWidth: '520px', lineHeight: 1.5 }}>
                  Start by creating a project, capturing a priority task, or writing your first memory. Everything you connect appears across Tasks, Knowledge, and the Graph.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => onNavigateTo('projects')} className="btn btn-primary btn-sm" style={{ gap: '5px' }}>
                    <FolderKanban size={13} /> New Project
                  </button>
                  <button type="button" onClick={() => onOpenQuickAdd('task')} className="btn btn-secondary btn-sm" style={{ gap: '5px' }}>
                    <Plus size={13} /> New Task
                  </button>
                  <button type="button" onClick={() => onNavigateTo('memory')} className="btn btn-secondary btn-sm" style={{ gap: '5px' }}>
                    <Brain size={13} /> Open Knowledge
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2. NEEDS ATTENTION (only rendered when real attention items exist) */}
          {attentionData.attentionItems.length > 0 && (
            <section>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  Needs Attention ({attentionData.attentionItems.length})
                </span>
              </div>
              <div style={{ borderTop: '1px solid var(--border-subtle)' }}>
                {attentionData.attentionItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAttentionAction(item, 'open_context')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 4px',
                      background: 'transparent',
                      border: 'none',
                      borderBottom: '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      gap: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                      <AlertTriangle size={14} color="var(--warning)" style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--text-primary)' }}>{item.title}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>— {item.reason}</span>
                    </div>
                    <ChevronRight size={14} color="var(--text-tertiary)" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3. TODAY'S EXECUTION & SCHEDULE (interactive rows + Plan My Day backlog picker) */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                Today ({todayTimelineItems.length})
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsPlanningDay((p) => !p)}
                  className={`btn btn-sm ${isPlanningDay ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '11.5px', padding: '3px 9px' }}
                >
                  {isPlanningDay ? 'Done Planning' : `Plan from Backlog (${backlogTasks.length})`}
                </button>
                <button type="button" onClick={() => onOpenQuickAdd('event')} className="btn-ghost" style={{ fontSize: '12px', padding: '2px 6px' }}>
                  + Event
                </button>
              </div>
            </div>

            {isPlanningDay && (
              <div className="editorial-panel" style={{ padding: '12px', marginBottom: '12px', background: 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 650, color: 'var(--text-primary)' }}>
                    Pull tasks into Today
                  </span>
                  <button type="button" onClick={() => onOpenQuickAdd('task')} className="btn-ghost" style={{ fontSize: '11.5px', padding: '2px 6px' }}>
                    + New Task
                  </button>
                </div>
                {backlogTasks.length === 0 ? (
                  <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    No backlog tasks available. Create a task or capture one above.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {backlogTasks.map((bt) => (
                      <div key={bt.id} className="interactive-row" style={{ background: 'var(--bg-surface)', padding: '7px 10px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {bt.title}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await TaskRepository.update(bt.id, { dueDate: todayStr });
                            showToast(`Scheduled "${bt.title}" for Today`, { type: 'success' });
                            refreshAttention();
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '11.5px', flexShrink: 0 }}
                        >
                          + Today
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {todayTimelineItems.length === 0 ? (
              <div style={{ padding: '14px 0', borderTop: '1px solid var(--border-subtle)', borderBottom: '1px solid var(--border-subtle)', fontSize: '13px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>No tasks or events scheduled for today.</span>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  {backlogTasks.length > 0 && (
                    <button type="button" onClick={() => setIsPlanningDay(true)} style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 600, cursor: 'pointer', fontSize: '12.5px' }}>
                      Pick from backlog
                    </button>
                  )}
                  <button type="button" onClick={() => onOpenQuickAdd('task')} style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 600, cursor: 'pointer', fontSize: '12.5px' }}>
                    + Schedule task
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ borderTop: '1px solid var(--border-subtle)' }}>
                {todayTimelineItems.map((item) => (
                  <div
                    key={`${item.type}_${item.id}`}
                    className="interactive-row"
                    style={{
                      borderRadius: 0,
                      borderBottom: '1px solid var(--border-subtle)',
                      padding: '9px 4px'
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
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: item.isCompleted ? 'var(--success)' : 'var(--text-muted)', display: 'flex' }}
                          aria-label={`Toggle ${item.title}`}
                        >
                          {item.isCompleted ? <CheckSquare size={15} /> : <Square size={15} />}
                        </button>
                      ) : (
                        <Calendar size={14} color="var(--accent)" style={{ flexShrink: 0 }} />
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
                          fontSize: '13.5px',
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

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      {item.type === 'task' && !item.isCompleted && (
                        <div className="row-actions">
                          <button
                            type="button"
                            onClick={async () => {
                              await TaskRepository.update(item.id, { isPinned: !item.rawItem?.isPinned });
                              showToast(item.rawItem?.isPinned ? 'Unpinned from Focus' : 'Pinned to Focus');
                            }}
                            className="btn-ghost"
                            style={{ padding: '3px 6px', fontSize: '11px', color: item.rawItem?.isPinned ? 'var(--accent)' : 'var(--text-muted)' }}
                            title="Pin to Focus"
                            aria-label={`Pin ${item.title}`}
                          >
                            <Pin size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await TaskRepository.update(item.id, { dueDate: tomorrowStr });
                              showToast(`Moved "${item.title}" to Tomorrow`);
                              refreshAttention();
                            }}
                            className="btn-ghost"
                            style={{ padding: '3px 6px', fontSize: '11px', color: 'var(--text-muted)' }}
                            title="Defer to Tomorrow"
                          >
                            Tomorrow →
                          </button>
                        </div>
                      )}
                      <span className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {item.time}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT SUPPORTING REGION: Knowledge, Projects & Pulse */}
        <aside
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            minWidth: 0,
            paddingLeft: '24px',
            borderLeft: '1px solid var(--border-subtle)'
          }}
        >
          {/* Recent Thinking */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                Recent Thinking
              </span>
              <button type="button" onClick={() => onNavigateTo('memory')} className="btn-ghost" style={{ fontSize: '12px', padding: '2px 6px' }}>
                Knowledge →
              </button>
            </div>
            {recentMemories.length === 0 ? (
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                No memories or notes yet. Capture decisions, research, or reflections in{' '}
                <button type="button" onClick={() => onNavigateTo('memory')} style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                  Knowledge
                </button>.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {recentMemories.map((mem) => (
                  <button
                    key={mem.id}
                    type="button"
                    onClick={() => onNavigateTo('memory')}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      width: '100%',
                      padding: '8px 0',
                      background: 'transparent',
                      border: 'none',
                      borderBottom: '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      gap: '2px'
                    }}
                  >
                    <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {mem.title}
                    </span>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      {mem.category} · {formatDisplayDate(mem.updatedAt)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Open Loops & Commitments */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                Open Loops &amp; Commitments
              </span>
              <button type="button" onClick={() => onNavigateTo('loops')} className="btn-ghost" style={{ fontSize: '12px', padding: '2px 6px' }}>
                View →
              </button>
            </div>
            <div style={{ display: 'flex', gap: '16px', fontSize: '12.5px', color: 'var(--text-secondary)', marginBottom: openLoopsList.length > 0 ? '8px' : 0 }}>
              <span><strong>{counts.commitments}</strong> commitments</span>
              <span><strong>{counts.waiting}</strong> waiting</span>
              <span><strong>{counts.deadlines}</strong> deadlines</span>
            </div>
            {openLoopsList.slice(0, 3).map((loop) => (
              <button
                key={loop.id}
                type="button"
                onClick={() => setSelectedDetail({ type: 'loop', data: loop })}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '6px 0',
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
          </section>

          {/* Tomorrow & Financial Pulse */}
          <section style={{ paddingTop: '14px', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Tomorrow: {upNextItems.length > 0 ? `${upNextItems.length} scheduled` : 'Clear'}
              </span>
              <button type="button" onClick={() => onNavigateTo('calendar')} className="btn-ghost" style={{ fontSize: '12px', padding: '2px 6px' }}>
                Calendar
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Spend: {formatMoney(todayTotalSpentMinor, currencySymbol)} today · {formatMoney(monthlyTotalSpentMinor, currencySymbol)} month
              </span>
              <button type="button" onClick={() => onNavigateTo('money')} className="btn-ghost" style={{ fontSize: '12px', padding: '2px 6px' }}>
                Money
              </button>
            </div>
          </section>

          {/* Quick Review Action (only when data exists) */}
          {hasAnyWorkspaceData && (
            <div style={{ paddingTop: '8px' }}>
              <button type="button" onClick={() => setIsReviewModalOpen(true)} className="btn btn-secondary btn-sm" style={{ width: '100%' }}>
                Daily Check-in &amp; Review
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Modals */}
      <LifeLoadExplanationModal
        isOpen={isLifeLoadModalOpen}
        onClose={() => setIsLifeLoadModalOpen(false)}
        lifeLoad={attentionData.lifeLoad}
      />

      <ContextModal
        isOpen={contextModal.isOpen}
        onClose={() => setContextModal({ isOpen: false, type: null, id: null })}
        entityType={contextModal.type}
        entityId={contextModal.id}
      />

      <LifeReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => {
          setIsReviewModalOpen(false);
          refreshAttention();
        }}
      />

      <FutureMessageModal
        isOpen={futureModalConfig.isOpen}
        onClose={() => setFutureModalConfig({ isOpen: false, messageToRead: null })}
        messageToRead={futureModalConfig.messageToRead}
        onSaved={refreshAttention}
      />

      {/* Universal Real-Data Detail Modal */}
      <ItemDetailModal
        isOpen={!!selectedDetail.type}
        onClose={() => setSelectedDetail({ type: null, data: null })}
        itemType={selectedDetail.type}
        itemData={selectedDetail.data}
        onOpenContext={(type, id) => setContextModal({ isOpen: true, type, id })}
      />
    </div>
  );
};
