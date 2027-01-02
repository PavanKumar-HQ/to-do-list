import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckSquare,
  Plus,
  Calendar,
  AlertCircle,
  Inbox,
  Clock,
  Trash2,
  Edit2,
  Repeat,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Network,
  Target,
  Bell,
  LayoutGrid,
  List,
  Table2,
  GanttChart,
  Bookmark,
  X,
  Lock,
  FolderKanban
} from 'lucide-react';
import { db, generateId, logAudit } from '../../db/db';
import { getTodayDateString, getRelativeDateLabel } from '../../utils/dates';
import { useToast } from '../common/ToastContext';
import { ContextModal } from '../common/ContextModal';
import { checkUpcomingTasksAndNotify } from '../../services/notificationService';
import { TaskRepository } from '../../repositories';
import { KanbanBoard } from './KanbanBoard';
import { TaskInspectorDrawer } from './TaskInspectorDrawer';
import type { TaskItem, TaskStatus, Priority, TaskViewMode, SavedViewItem, EntityType } from '../../types';

export const TasksView: React.FC<{ onOpenQuickAdd: (type: any) => void }> = ({ onOpenQuickAdd }) => {
  const { showToast, confirmAction } = useToast();
  const todayStr = getTodayDateString();

  const [viewMode, setViewMode] = useState<TaskViewMode>('board');
  const [activeTab, setActiveTab] = useState<'today' | 'upcoming' | 'overdue' | 'inbox' | 'all' | 'completed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'sortOrder' | 'dueDate' | 'priority' | 'updatedAt'>('sortOrder');
  const [showCancelled, setShowCancelled] = useState(false);

  const [inspectedTaskId, setInspectedTaskId] = useState<string | null>(null);
  const [expandedSubtasks, setExpandedSubtasks] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');
  const [isCheckingUpcoming, setIsCheckingUpcoming] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [isSavingView, setIsSavingView] = useState(false);

  // Context Modal state
  const [contextModal, setContextModal] = useState<{ isOpen: boolean; type: EntityType | null; id: string | null }>({
    isOpen: false,
    type: null,
    id: null
  });

  const allTasks = useLiveQuery(async () => db.tasks.filter((t) => !t.deletedAt).toArray(), []) || [];
  const goals = useLiveQuery(() => db.goals.filter((g) => !g.deletedAt).toArray(), []) || [];
  const projects = useLiveQuery(() => db.projects.filter((p) => !p.deletedAt).toArray(), []) || [];
  const savedViews = useLiveQuery(() => db.savedViews.where('scope').equals('tasks').toArray(), []) || [];

  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const inspectedTask = useMemo(
    () => allTasks.find((t) => t.id === inspectedTaskId) || null,
    [allTasks, inspectedTaskId]
  );

  // Filter + sort tasks uniformly across all views
  const filteredTasks = useMemo(() => {
    const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

    return allTasks
      .filter((t) => {
        if (t.status === 'archived') return false;
        if (!showCancelled && t.status === 'cancelled') return false;

        if (viewMode !== 'board') {
          if (activeTab === 'completed') {
            if (t.status !== 'completed') return false;
          } else {
            if (t.status === 'completed') return false;
            if (activeTab === 'inbox' && t.status !== 'inbox' && t.dueDate) return false;
            if (activeTab === 'today' && t.dueDate !== todayStr) return false;
            if (activeTab === 'upcoming' && (!t.dueDate || t.dueDate <= todayStr)) return false;
            if (activeTab === 'overdue' && (!t.dueDate || t.dueDate >= todayStr)) return false;
          }
        }

        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          if (!t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
        if (sortBy === 'dueDate') {
          if (!a.dueDate && !b.dueDate) return 0;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (sortBy === 'updatedAt') return b.updatedAt.localeCompare(a.updatedAt);
        return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      });
  }, [allTasks, viewMode, activeTab, priorityFilter, projectFilter, searchQuery, sortBy, showCancelled, todayStr]);

  const handleToggleComplete = async (task: TaskItem) => {
    const isNowCompleted = task.status !== 'completed';
    if (isNowCompleted) {
      const { nextTask } = await TaskRepository.complete(task.id);
      if (nextTask?.dueDate) {
        showToast(`Recurring task completed. Next scheduled for ${nextTask.dueDate}`);
      } else {
        showToast('Task marked as completed', {
          actionLabel: 'Undo',
          onAction: async () => {
            await TaskRepository.update(task.id, { status: 'todo', completedAt: undefined });
          }
        });
      }
      return;
    }
    await TaskRepository.update(task.id, { status: 'todo', completedAt: undefined });
  };

  const handleMoveStatus = async (task: TaskItem, nextStatus: TaskStatus) => {
    if (nextStatus === 'completed') {
      await TaskRepository.complete(task.id);
      showToast(`Completed: ${task.title}`);
    } else {
      await TaskRepository.update(task.id, {
        status: nextStatus,
        completedAt: undefined
      });
    }
  };

  const handleDeleteTask = async (id: string, title: string) => {
    await db.tasks.update(id, { deletedAt: new Date().toISOString() });
    await logAudit('delete', 'task', id, `Moved task to trash: ${title}`);
    if (inspectedTaskId === id) setInspectedTaskId(null);
    showToast('Task moved to trash', {
      actionLabel: 'Undo',
      onAction: async () => {
        await db.tasks.update(id, { deletedAt: undefined });
        await logAudit('restore', 'task', id, `Restored task from trash: ${title}`);
      }
    });
  };

  const handleToggleSubtask = async (taskId: string, subtaskId: string) => {
    const task = allTasks.find((t) => t.id === taskId);
    if (!task) return;
    const updatedSubtasks = task.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    await TaskRepository.update(taskId, { subtasks: updatedSubtasks });
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkStatus = async (status: TaskStatus) => {
    const ids = Array.from(selectedIds);
    for (const id of ids) {
      if (status === 'completed') await TaskRepository.complete(id);
      else await TaskRepository.update(id, { status, completedAt: undefined });
    }
    setSelectedIds(new Set());
    showToast(`Updated ${ids.length} task${ids.length > 1 ? 's' : ''}`, { type: 'success' });
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    const ok = await confirmAction(
      'You can restore deleted tasks from Trash later.',
      { title: `Move ${ids.length} task${ids.length > 1 ? 's' : ''} to Trash?`, confirmLabel: 'Move to Trash', danger: true }
    );
    if (!ok) return;
    const now = new Date().toISOString();
    for (const id of ids) {
      await db.tasks.update(id, { deletedAt: now });
    }
    setSelectedIds(new Set());
    showToast(`Moved ${ids.length} tasks to trash`);
  };

  const handleSaveCurrentView = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newViewName.trim()) return;
    const now = new Date().toISOString();
    const view: SavedViewItem = {
      id: generateId(),
      name: newViewName.trim(),
      scope: 'tasks',
      viewMode,
      filterStatus: activeTab,
      filterPriority: priorityFilter,
      filterProjectId: projectFilter,
      sortBy,
      createdAt: now,
      updatedAt: now
    };
    await db.savedViews.add(view);
    setNewViewName('');
    setIsSavingView(false);
    showToast(`Saved view "${view.name}"`, { type: 'success' });
  };

  const applySavedView = (view: SavedViewItem) => {
    setViewMode(view.viewMode);
    if (view.filterStatus) setActiveTab(view.filterStatus as any);
    if (view.filterPriority) setPriorityFilter(view.filterPriority as any);
    if (view.filterProjectId) setProjectFilter(view.filterProjectId);
    if (view.sortBy) setSortBy(view.sortBy);
  };

  const handleCheckUpcoming = async () => {
    setIsCheckingUpcoming(true);
    try {
      const res = await checkUpcomingTasksAndNotify(true);
      if (res.tasks.length === 0) {
        showToast('All caught up! No upcoming tasks.', { type: 'info' });
      } else {
        showToast(`Checked upcoming tasks: ${res.count} tasks found.`, { type: 'success' });
      }
    } catch {
      showToast('Failed to check upcoming tasks', { type: 'error' });
    } finally {
      setIsCheckingUpcoming(false);
    }
  };

  const handleInlineCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = inlineTaskTitle.trim();
    if (!cleanTitle) return;
    try {
      await TaskRepository.create({
        title: cleanTitle,
        dueDate: activeTab === 'today' ? todayStr : undefined,
        priority: priorityFilter === 'all' ? 'medium' : priorityFilter,
        projectId: projectFilter === 'all' ? undefined : projectFilter,
        status: activeTab === 'inbox' ? 'inbox' : 'todo'
      });
      setInlineTaskTitle('');
      showToast(`Task created: ${cleanTitle}`, { type: 'success' });
    } catch (err: any) {
      showToast(err.message || 'Failed to create task', { type: 'error' });
    }
  };

  const tabs = [
    { id: 'all', label: 'All Active' },
    { id: 'today', label: 'Today' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'overdue', label: 'Overdue' },
    { id: 'inbox', label: 'Inbox' },
    { id: 'completed', label: 'Done' }
  ] as const;

  const timelineGroups = useMemo(() => {
    const overdue: TaskItem[] = [];
    const today: TaskItem[] = [];
    const upcoming: TaskItem[] = [];
    const unscheduled: TaskItem[] = [];
    for (const t of filteredTasks) {
      if (t.status === 'completed') continue;
      if (!t.dueDate && !t.scheduledDate) unscheduled.push(t);
      else {
        const d = t.scheduledDate || t.dueDate!;
        if (d < todayStr) overdue.push(t);
        else if (d === todayStr) today.push(t);
        else upcoming.push(t);
      }
    }
    return [
      { key: 'overdue', label: 'Overdue', items: overdue, color: 'var(--danger)' },
      { key: 'today', label: 'Today', items: today, color: 'var(--accent)' },
      { key: 'upcoming', label: 'Upcoming', items: upcoming, color: 'var(--info)' },
      { key: 'unscheduled', label: 'Unscheduled', items: unscheduled, color: 'var(--text-muted)' }
    ];
  }, [filteredTasks, todayStr]);

  return (
    <div className="page-shell" style={{ maxWidth: viewMode === 'board' ? '1440px' : '1160px' }}>
      {/* Header & View Switcher */}
      <header className="page-header">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">
            {allTasks.filter((t) => t.status !== 'completed' && t.status !== 'archived' && t.status !== 'cancelled').length} active tasks across execution views
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* View Mode Switcher */}
          <div className="segmented-control" role="tablist" aria-label="Task view mode">
            {([
              { id: 'board', label: 'Board', icon: LayoutGrid },
              { id: 'list', label: 'List', icon: List },
              { id: 'table', label: 'Table', icon: Table2 },
              { id: 'timeline', label: 'Timeline', icon: GanttChart }
            ] as const).map((v) => {
              const Icon = v.icon;
              const active = viewMode === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(v.id)}
                  className={`segmented-btn ${active ? 'is-active' : ''}`}
                >
                  <Icon size={14} />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCheckUpcoming}
            disabled={isCheckingUpcoming}
            className="btn btn-secondary btn-sm"
            title="Check due tasks & send reminder notification"
          >
            <Bell size={14} />
            <span className="desktop-only-label">{isCheckingUpcoming ? 'Checking...' : 'Notify'}</span>
          </button>

          <button type="button" onClick={() => setIsSavingView((p) => !p)} className="btn btn-secondary btn-sm" title="Save current view">
            <Bookmark size={14} />
            <span className="desktop-only-label">Save View</span>
          </button>

          <button onClick={() => onOpenQuickAdd('task')} className="btn btn-primary btn-sm" style={{ gap: '5px' }}>
            <Plus size={14} />
            <span>New Task</span>
          </button>
        </div>
      </header>

      {/* Save View Inline Prompt */}
      {isSavingView && (
        <form onSubmit={handleSaveCurrentView} className="card" style={{ padding: '10px 12px', marginBottom: '12px', display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="text"
            autoFocus
            placeholder="Name this view (e.g. High Priority Board)..."
            value={newViewName}
            onChange={(e) => setNewViewName(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary btn-sm">Save</button>
          <button type="button" onClick={() => setIsSavingView(false)} className="btn btn-secondary btn-sm">Cancel</button>
        </form>
      )}

      {/* Saved Views Chips */}
      {savedViews.length > 0 && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)' }}>Saved Views:</span>
          {savedViews.map((sv) => (
            <span
              key={sv.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 9px',
                borderRadius: '9999px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-light)',
                fontSize: '12px'
              }}
            >
              <button
                type="button"
                onClick={() => applySavedView(sv)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)', fontWeight: 500, padding: 0 }}
              >
                {sv.name}
              </button>
              <button
                type="button"
                onClick={() => db.savedViews.delete(sv.id)}
                aria-label={`Delete view ${sv.name}`}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0, display: 'flex' }}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Filters & Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
        {viewMode !== 'board' ? (
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`btn btn-sm ${activeTab === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: '9999px', whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
            Show Cancelled Column
          </label>
        )}

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter tasks..."
            aria-label="Filter tasks by keyword"
            style={{ width: '165px', fontSize: '12.5px', padding: '5px 10px' }}
          />
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as any)} aria-label="Filter by priority" style={{ width: 'auto', fontSize: '12.5px' }}>
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} aria-label="Filter by project" style={{ width: 'auto', fontSize: '12.5px' }}>
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} aria-label="Sort tasks" style={{ width: 'auto', fontSize: '12.5px' }}>
            <option value="sortOrder">Manual Order</option>
            <option value="dueDate">Due Date</option>
            <option value="priority">Priority</option>
            <option value="updatedAt">Recently Updated</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div
          className="card"
          style={{
            padding: '10px 14px',
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            background: 'var(--accent-light)',
            borderColor: 'var(--accent)'
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
            {selectedIds.size} selected
          </span>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => handleBulkStatus('todo')} className="btn btn-secondary btn-sm">Next Up</button>
            <button type="button" onClick={() => handleBulkStatus('in_progress')} className="btn btn-secondary btn-sm">In Progress</button>
            <button type="button" onClick={() => handleBulkStatus('blocked')} className="btn btn-secondary btn-sm">Blocked</button>
            <button type="button" onClick={() => handleBulkStatus('completed')} className="btn btn-primary btn-sm">Mark Done</button>
            <button type="button" onClick={handleBulkDelete} className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }}>Delete</button>
            <button type="button" onClick={() => setSelectedIds(new Set())} className="btn-ghost btn-sm">Clear</button>
          </div>
        </div>
      )}

      {/* VIEW 1: KANBAN BOARD */}
      {viewMode === 'board' && (
        <KanbanBoard
          tasks={filteredTasks}
          projectMap={projectMap}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onInspectTask={(t) => setInspectedTaskId(t.id)}
          onMoveStatus={handleMoveStatus}
          showCancelled={showCancelled}
        />
      )}

      {/* VIEW 2: LIST */}
      {viewMode === 'list' && (
        <>
          <form onSubmit={handleInlineCreateTask} style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
            <input
              type="text"
              placeholder={activeTab === 'inbox' ? 'Quick add to Inbox...' : 'Quick add task...'}
              value={inlineTaskTitle}
              onChange={(e) => setInlineTaskTitle(e.target.value)}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-primary btn-sm">Add</button>
          </form>

          {filteredTasks.length === 0 ? (
            <div className="card empty-state" style={{ padding: '36px 20px', textAlign: 'center' }}>
              <CheckSquare size={28} style={{ color: 'var(--accent)', margin: '0 auto 8px' }} />
              <div style={{ fontWeight: 600 }}>No tasks in this view</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Add a task above or switch filters to view other items.
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {filteredTasks.map((task) => {
                const isOverdue = Boolean(task.dueDate && task.dueDate < todayStr && task.status !== 'completed');
                const project = task.projectId ? projectMap.get(task.projectId) : undefined;
                const goal = task.goalId ? goalMap.get(task.goalId) : undefined;
                const isSubExpanded = expandedSubtasks[task.id];
                return (
                  <div key={task.id} className="card" style={{ padding: '12px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(task.id)}
                        onChange={() => handleToggleSelect(task.id)}
                        aria-label={`Select ${task.title}`}
                        style={{ accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(task)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: task.status === 'completed' ? 'var(--success)' : 'var(--text-muted)', display: 'flex' }}
                        aria-label={`Complete ${task.title}`}
                      >
                        <CheckCircle size={19} />
                      </button>

                      <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => setInspectedTaskId(task.id)}>
                        <div style={{ fontWeight: 600, fontSize: '14px', textDecoration: task.status === 'completed' ? 'line-through' : 'none', color: task.status === 'completed' ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                          {task.title}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          <span style={{ textTransform: 'capitalize' }}>{task.status.replace('_', ' ')}</span>
                          {task.dueDate && (
                            <span style={{ color: isOverdue ? 'var(--danger)' : 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              {isOverdue ? <AlertCircle size={11} /> : <Calendar size={11} />}
                              {getRelativeDateLabel(task.dueDate).label}
                            </span>
                          )}
                          {project && (
                            <span style={{ color: 'var(--info)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <FolderKanban size={11} /> {project.title}
                            </span>
                          )}
                          {goal && (
                            <span style={{ color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Target size={11} /> {goal.title}
                            </span>
                          )}
                          {task.recurrence !== 'none' && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Repeat size={11} /> {task.recurrence}
                            </span>
                          )}
                          {(task.blockedByTaskIds?.length || 0) > 0 && (
                            <span style={{ color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Lock size={11} /> Blocked
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '4px' }}>
                        {task.subtasks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedSubtasks((p) => ({ ...p, [task.id]: !p[task.id] }))}
                            className="btn-ghost btn-sm"
                            aria-label="Toggle subtasks"
                          >
                            {isSubExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                          </button>
                        )}
                        <button type="button" onClick={() => setContextModal({ isOpen: true, type: 'task', id: task.id })} className="btn-ghost btn-sm" title="360 Context">
                          <Network size={15} />
                        </button>
                        <button type="button" onClick={() => setInspectedTaskId(task.id)} className="btn-ghost btn-sm" title="Inspect & Edit">
                          <Edit2 size={15} />
                        </button>
                        <button type="button" onClick={() => handleDeleteTask(task.id, task.title)} className="btn-ghost btn-sm" style={{ color: 'var(--danger)' }} title="Delete">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {isSubExpanded && task.subtasks.length > 0 && (
                      <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)', paddingLeft: '36px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        {task.subtasks.map((st) => (
                          <label key={st.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                            <input type="checkbox" checked={st.completed} onChange={() => handleToggleSubtask(task.id, st.id)} style={{ accentColor: 'var(--accent)' }} />
                            <span style={{ textDecoration: st.completed ? 'line-through' : 'none', color: st.completed ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                              {st.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* VIEW 3: TABLE */}
      {viewMode === 'table' && (
        filteredTasks.length === 0 ? (
          <div className="editorial-panel" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text-muted)', fontSize: '13.5px' }}>
            {allTasks.length === 0
              ? 'No tasks yet — click New Task to create your first task.'
              : 'No tasks match the current filters.'}
          </div>
        ) : (
        <div className="data-table-wrap">
          <table style={{ width: '100%', minWidth: '680px', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'var(--bg-subtle)', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px', width: '38px' }} aria-label="Select task" />
                <th style={{ padding: '10px 12px' }}>Task</th>
                <th style={{ padding: '10px 12px' }}>Status</th>
                <th style={{ padding: '10px 12px' }}>Priority</th>
                <th style={{ padding: '10px 12px' }}>Project</th>
                <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Due Date</th>
                <th style={{ padding: '10px 12px', width: '76px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map((task) => (
                <tr key={task.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '8px 12px' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(task.id)}
                      onChange={() => handleToggleSelect(task.id)}
                      aria-label={`Select ${task.title}`}
                      style={{ accentColor: 'var(--accent)' }}
                    />
                  </td>
                  <td style={{ padding: '8px 12px', fontWeight: 600 }}>
                    <button
                      type="button"
                      onClick={() => setInspectedTaskId(task.id)}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)', textAlign: 'left', fontWeight: 600, padding: 0 }}
                    >
                      {task.title}
                    </button>
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <select
                      value={task.status}
                      onChange={(e) => handleMoveStatus(task, e.target.value as TaskStatus)}
                      style={{ fontSize: '12px', padding: '4px 6px', minWidth: '118px', whiteSpace: 'nowrap' }}
                    >
                      <option value="inbox">Inbox</option>
                      <option value="todo">Next Up</option>
                      <option value="in_progress">In Progress</option>
                      <option value="blocked">Blocked</option>
                      <option value="waiting">Waiting</option>
                      <option value="completed">Done</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <select
                      value={task.priority}
                      onChange={(e) => TaskRepository.update(task.id, { priority: e.target.value as Priority })}
                      style={{ fontSize: '12px', padding: '4px 6px' }}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </td>
                  <td style={{ padding: '8px 12px', color: 'var(--text-secondary)' }}>
                    {task.projectId ? projectMap.get(task.projectId)?.title || '—' : '—'}
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <input
                      type="date"
                      value={task.dueDate || ''}
                      onChange={(e) => TaskRepository.update(task.id, { dueDate: e.target.value || undefined })}
                      style={{ fontSize: '12px', padding: '4px 6px' }}
                    />
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <button type="button" onClick={() => handleDeleteTask(task.id, task.title)} className="btn-ghost btn-sm" style={{ color: 'var(--danger)' }} aria-label={`Delete ${task.title}`}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )
      )}

      {/* VIEW 4: TIMELINE */}
      {viewMode === 'timeline' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {timelineGroups.map((grp) => (
            <div key={grp.key} className="card" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: grp.color }} />
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>{grp.label}</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>({grp.items.length})</span>
              </div>
              {grp.items.length === 0 ? (
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No tasks in this window.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {grp.items.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => setInspectedTaskId(task.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        background: 'var(--bg-subtle)',
                        borderLeft: `3px solid ${grp.color}`,
                        cursor: 'pointer'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{task.title}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {task.status.replace('_', ' ')}
                          {task.estimatedMinutes ? ` · Est ${task.estimatedMinutes}m` : ''}
                          {(task.blockedByTaskIds?.length || 0) > 0 ? ` · ${task.blockedByTaskIds!.length} blocker(s)` : ''}
                        </div>
                      </div>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {task.scheduledDate || task.dueDate ? getRelativeDateLabel(task.scheduledDate || task.dueDate!).label : 'Unscheduled'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Side / Bottom Task Inspector */}
      <TaskInspectorDrawer
        task={inspectedTask}
        allTasks={allTasks}
        projects={projects}
        goals={goals}
        onClose={() => setInspectedTaskId(null)}
        onOpenContext={(id) => {
          setInspectedTaskId(null);
          setContextModal({ isOpen: true, type: 'task', id });
        }}
        onDelete={(t) => handleDeleteTask(t.id, t.title)}
      />

      <ContextModal
        isOpen={contextModal.isOpen}
        onClose={() => setContextModal({ isOpen: false, type: null, id: null })}
        entityType={contextModal.type}
        entityId={contextModal.id}
      />
    </div>
  );
};
