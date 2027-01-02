import React, { useState, useEffect } from 'react';
import { X, Trash2, Network, Lock, Plus, CheckCircle2 } from 'lucide-react';
import { TaskRepository } from '../../repositories/TaskRepository';
import { generateId } from '../../db/db';
import { useToast } from '../common/ToastContext';
import type { TaskItem, TaskStatus, Priority, ProjectItem, GoalItem, Subtask } from '../../types';

interface TaskInspectorDrawerProps {
  task: TaskItem | null;
  allTasks: TaskItem[];
  projects: ProjectItem[];
  goals: GoalItem[];
  onClose: () => void;
  onOpenContext: (taskId: string) => void;
  onDelete: (task: TaskItem) => void;
}

export const TaskInspectorDrawer: React.FC<TaskInspectorDrawerProps> = ({
  task,
  allTasks,
  projects,
  goals,
  onClose,
  onOpenContext,
  onDelete
}) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<Priority>('medium');
  const [projectId, setProjectId] = useState('');
  const [goalId, setGoalId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('');
  const [actualMinutes, setActualMinutes] = useState('');
  const [blockedByIds, setBlockedByIds] = useState<string[]>([]);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [blockerChoice, setBlockerChoice] = useState('');

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description || '');
    setStatus(task.status);
    setPriority(task.priority);
    setProjectId(task.projectId || '');
    setGoalId(task.goalId || '');
    setStartDate(task.startDate || '');
    setDueDate(task.dueDate || '');
    setScheduledDate(task.scheduledDate || '');
    setEstimatedMinutes(task.estimatedMinutes ? String(task.estimatedMinutes) : '');
    setActualMinutes(task.actualMinutes ? String(task.actualMinutes) : '');
    setBlockedByIds(task.blockedByTaskIds || []);
    setSubtasks(task.subtasks || []);
  }, [task]);

  if (!task) return null;

  const candidateBlockers = allTasks.filter(
    (t) => t.id !== task.id && !t.deletedAt && t.status !== 'completed' && !blockedByIds.includes(t.id)
  );

  const handleAddBlocker = () => {
    if (!blockerChoice) return;
    // Prevent direct circular dependency
    const target = allTasks.find((t) => t.id === blockerChoice);
    if (target?.blockedByTaskIds?.includes(task.id)) {
      showToast('Circular dependency prevented: that task already depends on this task.', { type: 'error' });
      return;
    }
    setBlockedByIds((prev) => [...prev, blockerChoice]);
    setBlockerChoice('');
  };

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks((prev) => [...prev, { id: generateId(), title: newSubtask.trim(), completed: false }]);
    setNewSubtask('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await TaskRepository.update(task.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        priority,
        projectId: projectId || undefined,
        goalId: goalId || undefined,
        startDate: startDate || undefined,
        dueDate: dueDate || undefined,
        scheduledDate: scheduledDate || undefined,
        estimatedMinutes: estimatedMinutes ? Number(estimatedMinutes) : undefined,
        actualMinutes: actualMinutes ? Number(actualMinutes) : undefined,
        blockedByTaskIds: blockedByIds,
        subtasks,
        completedAt: status === 'completed' ? (task.completedAt || new Date().toISOString()) : undefined
      });
      showToast('Task saved', { type: 'success' });
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save task', { type: 'error' });
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Task Inspector">
      <div
        className="bottom-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '580px', margin: '0 auto', maxHeight: '88vh', overflowY: 'auto' }}
      >
        <div className="sheet-handle" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>Task Inspector</h3>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button type="button" onClick={() => onOpenContext(task.id)} className="btn btn-secondary btn-sm" title="View 360 Context">
              <Network size={14} />
              <span>Context</span>
            </button>
            <button type="button" onClick={() => onDelete(task)} className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} title="Move to Trash">
              <Trash2 size={14} />
            </button>
            <button type="button" onClick={onClose} className="btn-ghost btn-icon" aria-label="Close inspector">
              <X size={18} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Title</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                <option value="inbox">Inbox</option>
                <option value="todo">Next Up</option>
                <option value="in_progress">In Progress</option>
                <option value="blocked">Blocked</option>
                <option value="waiting">Waiting</option>
                <option value="completed">Done</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Project</label>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Goal</label>
              <select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                <option value="">No goal</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Scheduled</label>
              <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Estimate (minutes)</label>
              <input type="number" min={0} value={estimatedMinutes} onChange={(e) => setEstimatedMinutes(e.target.value)} placeholder="e.g. 45" />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Actual Time (minutes)</label>
              <input type="number" min={0} value={actualMinutes} onChange={(e) => setActualMinutes(e.target.value)} placeholder="e.g. 60" />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Description</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Context, acceptance criteria, notes..." />
          </div>

          {/* Dependencies */}
          <div style={{ padding: '10px', borderRadius: '10px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Lock size={12} /> Blocked By (Dependencies)
            </div>
            {blockedByIds.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                {blockedByIds.map((bid) => {
                  const bTask = allTasks.find((t) => t.id === bid);
                  return (
                    <span key={bid} style={{ fontSize: '12px', padding: '3px 8px', borderRadius: '9999px', background: 'var(--warning-light)', color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      {bTask?.title || bid}
                      <button type="button" onClick={() => setBlockedByIds((prev) => prev.filter((id) => id !== bid))} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0 }}>
                        <X size={12} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            <div style={{ display: 'flex', gap: '6px' }}>
              <select value={blockerChoice} onChange={(e) => setBlockerChoice(e.target.value)} style={{ flex: 1 }}>
                <option value="">Select blocking task...</option>
                {candidateBlockers.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
              <button type="button" onClick={handleAddBlocker} className="btn btn-secondary btn-sm">Add</button>
            </div>
          </div>

          {/* Subtasks */}
          <div style={{ padding: '10px', borderRadius: '10px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Subtasks ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
              {subtasks.map((st) => (
                <div key={st.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setSubtasks((prev) => prev.map((s) => (s.id === st.id ? { ...s, completed: !s.completed } : s)))}
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: st.completed ? 'var(--success)' : 'var(--text-muted)' }}
                  >
                    <CheckCircle2 size={16} />
                  </button>
                  <span style={{ flex: 1, fontSize: '13px', textDecoration: st.completed ? 'line-through' : 'none' }}>{st.title}</span>
                  <button type="button" onClick={() => setSubtasks((prev) => prev.filter((s) => s.id !== st.id))} className="btn-ghost" style={{ padding: '2px' }}>
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add subtask..."
                style={{ flex: 1 }}
              />
              <button type="button" onClick={handleAddSubtask} className="btn btn-secondary btn-sm">
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save Task</button>
          </div>
        </form>
      </div>
    </div>
  );
};
