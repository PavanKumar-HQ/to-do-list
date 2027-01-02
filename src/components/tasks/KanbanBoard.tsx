import React, { useState } from 'react';
import {
  Plus,
  Calendar,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Clock,
  FolderKanban
} from 'lucide-react';
import { TaskRepository } from '../../repositories/TaskRepository';
import { formatDisplayDate, getTodayDateString } from '../../utils/dates';
import type { TaskItem, TaskStatus, ProjectItem } from '../../types';

interface KanbanColumnDef {
  id: TaskStatus;
  label: string;
  accent: string;
}

export const KANBAN_COLUMNS: KanbanColumnDef[] = [
  { id: 'inbox', label: 'Inbox', accent: 'var(--text-muted)' },
  { id: 'todo', label: 'Next Up', accent: 'var(--info)' },
  { id: 'in_progress', label: 'In Progress', accent: 'var(--accent)' },
  { id: 'blocked', label: 'Blocked', accent: 'var(--danger)' },
  { id: 'waiting', label: 'Waiting', accent: 'var(--warning)' },
  { id: 'completed', label: 'Done', accent: 'var(--success)' }
];

interface KanbanBoardProps {
  tasks: TaskItem[];
  projectMap: Map<string, ProjectItem>;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onInspectTask: (task: TaskItem) => void;
  onMoveStatus: (task: TaskItem, nextStatus: TaskStatus) => Promise<void>;
  showCancelled?: boolean;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  tasks,
  projectMap,
  selectedIds,
  onToggleSelect,
  onInspectTask,
  onMoveStatus,
  showCancelled = false
}) => {
  const todayStr = getTodayDateString();
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);
  const [inlineInputs, setInlineInputs] = useState<Record<string, string>>({});
  const [addingInCol, setAddingInCol] = useState<TaskStatus | null>(null);

  const columns = showCancelled
    ? [...KANBAN_COLUMNS, { id: 'cancelled' as TaskStatus, label: 'Cancelled', accent: 'var(--text-tertiary)' }]
    : KANBAN_COLUMNS;

  const handleDropOnColumn = async (targetStatus: TaskStatus, targetIndex?: number) => {
    setDragOverCol(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task) return;

    const colTasks = tasks
      .filter((t) => t.status === targetStatus && t.id !== task.id)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    let newOrder = Date.now();
    if (typeof targetIndex === 'number' && colTasks.length > 0) {
      if (targetIndex <= 0) {
        newOrder = (colTasks[0].sortOrder ?? Date.now()) - 1000;
      } else if (targetIndex >= colTasks.length) {
        newOrder = (colTasks[colTasks.length - 1].sortOrder ?? Date.now()) + 1000;
      } else {
        const prev = colTasks[targetIndex - 1].sortOrder ?? 0;
        const next = colTasks[targetIndex].sortOrder ?? prev + 2000;
        newOrder = Math.floor((prev + next) / 2);
      }
    }

    if (task.status !== targetStatus) {
      await onMoveStatus(task, targetStatus);
    }
    await TaskRepository.update(task.id, { sortOrder: newOrder });
  };

  const handleInlineCreate = async (colId: TaskStatus, e: React.FormEvent) => {
    e.preventDefault();
    const text = (inlineInputs[colId] || '').trim();
    if (!text) return;
    await TaskRepository.create({
      title: text,
      status: colId,
      priority: 'medium',
      sortOrder: Date.now()
    });
    setInlineInputs((prev) => ({ ...prev, [colId]: '' }));
    setAddingInCol(null);
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${columns.length}, minmax(255px, 1fr))`,
        gap: '12px',
        overflowX: 'auto',
        paddingBottom: '12px',
        alignItems: 'start'
      }}
    >
      {columns.map((col, colIdx) => {
        const colTasks = tasks
          .filter((t) => t.status === col.id)
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        const isOver = dragOverCol === col.id;

        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCol(col.id);
            }}
            onDragLeave={() => {
              if (dragOverCol === col.id) setDragOverCol(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              handleDropOnColumn(col.id);
            }}
            style={{
              background: isOver ? 'var(--accent-light)' : 'var(--bg-subtle)',
              border: isOver ? '1px dashed var(--accent)' : '1px solid var(--border-subtle)',
              borderRadius: '12px',
              padding: '10px',
              minHeight: '320px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              transition: 'background 0.14s ease, border-color 0.14s ease'
            }}
          >
            {/* Column Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px 6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: col.accent }} />
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{col.label}</span>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)', background: 'var(--bg-surface)', padding: '1px 7px', borderRadius: '9999px' }}>
                  {colTasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAddingInCol(addingInCol === col.id ? null : col.id)}
                className="btn-ghost"
                style={{ padding: '4px', borderRadius: '6px' }}
                title={`Add task in ${col.label}`}
                aria-label={`Add task in ${col.label}`}
              >
                <Plus size={15} />
              </button>
            </div>

            {/* Inline Create Form */}
            {addingInCol === col.id && (
              <form onSubmit={(e) => handleInlineCreate(col.id, e)} style={{ display: 'flex', flexDirection: 'column', gap: '6px', background: 'var(--bg-surface)', padding: '8px', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder={`Task in ${col.label}...`}
                  value={inlineInputs[col.id] || ''}
                  onChange={(e) => setInlineInputs((prev) => ({ ...prev, [col.id]: e.target.value }))}
                  style={{ fontSize: '13px' }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                  <button type="button" onClick={() => setAddingInCol(null)} className="btn btn-secondary btn-sm">Cancel</button>
                  <button type="submit" className="btn btn-primary btn-sm">Add</button>
                </div>
              </form>
            )}

            {/* Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {colTasks.map((task, idx) => {
                const isOverdue = Boolean(task.dueDate && task.dueDate < todayStr && task.status !== 'completed' && task.status !== 'cancelled');
                const project = task.projectId ? projectMap.get(task.projectId) : undefined;
                const blockerCount = task.blockedByTaskIds?.length || 0;
                const doneSubtasks = task.subtasks.filter((s) => s.completed).length;

                const priorityColor =
                  task.priority === 'high' ? '#EF4444' : task.priority === 'low' ? '#10B981' : '#7865D7';
                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={() => setDraggedTaskId(task.id)}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverCol(null);
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      handleDropOnColumn(col.id, idx);
                    }}
                    style={{
                      background: `color-mix(in srgb, ${priorityColor} 6%, var(--bg-surface))`,
                      border: selectedIds.has(task.id) ? '1.5px solid var(--accent)' : '1px solid var(--border-light)',
                      borderLeft: `3.5px solid ${priorityColor}`,
                      borderRadius: '10px',
                      padding: '10px 11px',
                      cursor: 'grab',
                      boxShadow: 'var(--shadow-sm)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '7px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(task.id)}
                        onChange={() => onToggleSelect(task.id)}
                        aria-label={`Select ${task.title}`}
                        style={{ marginTop: '3px', accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                      <button
                        type="button"
                        onClick={() => onInspectTask(task)}
                        style={{
                          flex: 1,
                          textAlign: 'left',
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          color: task.status === 'completed' ? 'var(--text-muted)' : 'var(--text-primary)',
                          textDecoration: task.status === 'completed' ? 'line-through' : 'none',
                          fontWeight: 600,
                          fontSize: '13.5px',
                          lineHeight: 1.35
                        }}
                      >
                        {task.title}
                      </button>
                    </div>

                    {task.description && (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {task.description}
                      </div>
                    )}

                    {/* Metadata badges */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '1px 7px',
                          borderRadius: '9999px',
                          background: task.priority === 'high' ? 'var(--danger-light)' : task.priority === 'low' ? 'var(--success-light)' : 'var(--accent-light)',
                          color: task.priority === 'high' ? 'var(--danger)' : task.priority === 'low' ? 'var(--success)' : 'var(--accent)'
                        }}
                      >
                        {task.priority === 'high' ? 'High' : task.priority === 'low' ? 'Low' : 'Medium'}
                      </span>
                      {project && (
                        <span style={{ fontSize: '10.5px', fontWeight: 600, padding: '1px 6px', borderRadius: '6px', background: 'var(--info-light)', color: 'var(--info)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <FolderKanban size={10} /> {project.title}
                        </span>
                      )}
                      {task.dueDate && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 500,
                            padding: '1px 6px',
                            borderRadius: '6px',
                            background: isOverdue ? 'var(--danger-light)' : 'var(--bg-subtle)',
                            color: isOverdue ? 'var(--danger)' : 'var(--text-secondary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px'
                          }}
                        >
                          {isOverdue ? <AlertCircle size={10} /> : <Calendar size={10} />}
                          {formatDisplayDate(task.dueDate)}
                        </span>
                      )}
                      {blockerCount > 0 && (
                        <span style={{ fontSize: '10.5px', fontWeight: 600, padding: '1px 6px', borderRadius: '6px', background: 'var(--warning-light)', color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Lock size={10} /> {blockerCount} blocker{blockerCount > 1 ? 's' : ''}
                        </span>
                      )}
                      {task.estimatedMinutes && (
                        <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Clock size={10} /> {task.estimatedMinutes}m
                        </span>
                      )}
                      {task.subtasks.length > 0 && (
                        <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <CheckCircle2 size={10} /> {doneSubtasks}/{task.subtasks.length}
                        </span>
                      )}
                    </div>

                    {/* Quick Complete / Reopen Button + Keyboard column move controls */}
                    <button
                      type="button"
                      onClick={() => onMoveStatus(task, col.id === 'completed' ? 'todo' : 'completed')}
                      style={{
                        width: '100%',
                        padding: '6px 10px',
                        borderRadius: '7px',
                        border: '1px solid color-mix(in srgb, var(--accent) 22%, transparent)',
                        background: col.id === 'completed' ? 'var(--bg-subtle)' : 'var(--accent-light)',
                        color: col.id === 'completed' ? 'var(--text-secondary)' : 'var(--accent)',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        textAlign: 'center'
                      }}
                    >
                      {col.id === 'completed' ? 'Reopen' : 'Mark as done'}
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
                      <button
                        type="button"
                        disabled={colIdx === 0}
                        onClick={() => colIdx > 0 && onMoveStatus(task, columns[colIdx - 1].id)}
                        className="btn-ghost"
                        style={{ padding: '2px 5px', fontSize: '11px', opacity: colIdx === 0 ? 0.35 : 1 }}
                        title={colIdx > 0 ? `Move to ${columns[colIdx - 1].label}` : undefined}
                        aria-label={`Move ${task.title} left`}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectTask(task)}
                        style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'transparent', border: 'none', cursor: 'pointer' }}
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        disabled={colIdx === columns.length - 1}
                        onClick={() => colIdx < columns.length - 1 && onMoveStatus(task, columns[colIdx + 1].id)}
                        className="btn-ghost"
                        style={{ padding: '2px 5px', fontSize: '11px', opacity: colIdx === columns.length - 1 ? 0.35 : 1 }}
                        title={colIdx < columns.length - 1 ? `Move to ${columns[colIdx + 1].label}` : undefined}
                        aria-label={`Move ${task.title} right`}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
