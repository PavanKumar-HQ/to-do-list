import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  FolderKanban,
  Plus,
  Target,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Edit2,
  Trash2,
  Archive,
  RotateCcw,
  Pin,
  ArrowRight
} from 'lucide-react';
import { db } from '../../db/db';
import { ProjectRepository } from '../../repositories/ProjectRepository';
import { TaskRepository } from '../../repositories/TaskRepository';
import { getTodayDateString, formatDisplayDate } from '../../utils/dates';
import { useToast } from '../common/ToastContext';
import type { ProjectItem, TaskItem } from '../../types';

interface ProjectsViewProps {
  onNavigateTo?: (screen: string) => void;
}

const PROJECT_COLORS = ['#7865D7', '#245B49', '#355A8B', '#80591D', '#913D3B', '#0d9488'];

export const ProjectsView: React.FC<ProjectsViewProps> = ({ onNavigateTo }) => {
  const { showToast, confirmAction } = useToast();
  const todayStr = getTodayDateString();

  const [statusFilter, setStatusFilter] = useState<'active' | 'on_hold' | 'completed' | 'archived'>('active');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [description, setDescription] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [goalId, setGoalId] = useState('');
  const [color, setColor] = useState('#7865D7');
  const [status, setStatus] = useState<ProjectItem['status']>('active');

  // Inline task creation inside project workspace
  const [quickTaskTitle, setQuickTaskTitle] = useState('');

  const projects = useLiveQuery(() => db.projects.filter((p) => !p.deletedAt).toArray(), []) || [];
  const tasks = useLiveQuery(() => db.tasks.filter((t) => !t.deletedAt).toArray(), []) || [];
  const goals = useLiveQuery(() => db.goals.filter((g) => !g.deletedAt).toArray(), []) || [];

  const tasksByProject = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const t of tasks) {
      if (!t.projectId) continue;
      const list = map.get(t.projectId) || [];
      list.push(t);
      map.set(t.projectId, list);
    }
    return map;
  }, [tasks]);

  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const filteredProjects = useMemo(() => {
    return projects
      .filter((p) => p.status === statusFilter)
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) || b.updatedAt.localeCompare(a.updatedAt));
  }, [projects, statusFilter]);

  const portfolioSignals = useMemo(() => {
    const active = projects.filter((p) => p.status === 'active');
    const atRisk = active.filter((p) => ProjectRepository.computeHealth(p, tasksByProject.get(p.id) || [], todayStr).health === 'at_risk');
    const missingNextAction = active.filter((p) => !p.nextAction?.trim());
    const reviewDue = active.filter((p) => p.nextReviewDate && p.nextReviewDate <= todayStr);
    return { activeCount: active.length, atRisk, missingNextAction, reviewDue };
  }, [projects, tasksByProject, todayStr]);

  const openCreateModal = () => {
    setEditingProject(null);
    setTitle('');
    setObjective('');
    setDescription('');
    setNextAction('');
    setTargetDate('');
    setNextReviewDate('');
    setGoalId('');
    setColor('#7865D7');
    setStatus('active');
    setIsEditorOpen(true);
  };

  const openEditModal = (project: ProjectItem) => {
    setEditingProject(project);
    setTitle(project.title);
    setObjective(project.objective || '');
    setDescription(project.description || '');
    setNextAction(project.nextAction || '');
    setTargetDate(project.targetDate || '');
    setNextReviewDate(project.nextReviewDate || '');
    setGoalId(project.goalId || '');
    setColor(project.color || '#7865D7');
    setStatus(project.status);
    setIsEditorOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      if (editingProject) {
        await ProjectRepository.update(editingProject.id, {
          title: title.trim(),
          objective: objective.trim() || undefined,
          description: description.trim() || undefined,
          nextAction: nextAction.trim() || undefined,
          targetDate: targetDate || undefined,
          nextReviewDate: nextReviewDate || undefined,
          goalId: goalId || undefined,
          color,
          status
        });
        showToast('Project updated', { type: 'success' });
      } else {
        const created = await ProjectRepository.create({
          title: title.trim(),
          objective: objective.trim() || undefined,
          description: description.trim() || undefined,
          nextAction: nextAction.trim() || undefined,
          targetDate: targetDate || undefined,
          nextReviewDate: nextReviewDate || undefined,
          goalId: goalId || undefined,
          color,
          status
        });
        setSelectedProjectId(created.id);
        showToast('Project created', { type: 'success' });
      }
      setIsEditorOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save project', { type: 'error' });
    }
  };

  const handleDeleteProject = async (project: ProjectItem) => {
    const ok = await confirmAction(
      `Project "${project.title}" will be moved to Trash. Linked tasks remain preserved.`,
      { title: 'Move project to Trash?', confirmLabel: 'Move to Trash', danger: true }
    );
    if (!ok) return;
    await ProjectRepository.softDelete(project.id);
    if (selectedProjectId === project.id) setSelectedProjectId(null);
    showToast('Project moved to trash');
  };

  const handleAddProjectTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !quickTaskTitle.trim()) return;
    await TaskRepository.create({
      title: quickTaskTitle.trim(),
      projectId: selectedProject.id,
      goalId: selectedProject.goalId,
      status: 'todo',
      priority: 'medium'
    });
    setQuickTaskTitle('');
    showToast('Task added to project', { type: 'success' });
  };

  const renderHealthBadge = (health: 'healthy' | 'attention' | 'at_risk') => {
    const map = {
      healthy: { label: 'Healthy', bg: 'var(--success-light)', fg: 'var(--success)', border: 'var(--success-border)' },
      attention: { label: 'Attention', bg: 'var(--warning-light)', fg: 'var(--warning)', border: 'var(--warning-border)' },
      at_risk: { label: 'At Risk', bg: 'var(--danger-light)', fg: 'var(--danger)', border: 'var(--danger-border)' }
    }[health];
    return (
      <span
        style={{
          fontSize: '11px',
          fontWeight: 600,
          padding: '2px 8px',
          borderRadius: '9999px',
          background: map.bg,
          color: map.fg,
          border: `1px solid ${map.border}`
        }}
      >
        {map.label}
      </span>
    );
  };

  return (
    <div className="page-wrapper" style={{ maxWidth: '1120px', margin: '0 auto', padding: '20px 18px 80px' }}>
      {!selectedProject ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Projects & Portfolio
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Evidence-based project health, next actions, and linked execution.
              </p>
            </div>
            <button type="button" onClick={openCreateModal} className="btn btn-primary" style={{ gap: '6px' }}>
              <Plus size={16} />
              <span>New Project</span>
            </button>
          </div>

          {/* Portfolio Signals (only shown when real projects exist) */}
          {projects.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '18px' }}>
              <div className="card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>Active Projects</div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>{portfolioSignals.activeCount}</div>
              </div>
              <div className="card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>At Risk</div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: portfolioSignals.atRisk.length > 0 ? 'var(--danger)' : 'var(--text-primary)', marginTop: '2px' }}>
                  {portfolioSignals.atRisk.length}
                </div>
              </div>
              <div className="card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>Missing Next Action</div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: portfolioSignals.missingNextAction.length > 0 ? 'var(--warning)' : 'var(--text-primary)', marginTop: '2px' }}>
                  {portfolioSignals.missingNextAction.length}
                </div>
              </div>
              <div className="card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>Reviews Due</div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--info)', marginTop: '2px' }}>
                  {portfolioSignals.reviewDue.length}
                </div>
              </div>
            </div>
          )}

          {/* Status Filter Tabs */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
            {(['active', 'on_hold', 'completed', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: '9999px', textTransform: 'capitalize' }}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          {filteredProjects.length === 0 ? (
            <div className="card empty-state" style={{ padding: '40px 20px', textAlign: 'center' }}>
              <FolderKanban size={32} style={{ color: 'var(--accent)', margin: '0 auto 10px' }} />
              <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
                No {statusFilter.replace('_', ' ')} projects
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px', marginBottom: '14px' }}>
                Create a project to group tasks, track next actions, and monitor delivery health.
              </div>
              <button type="button" onClick={openCreateModal} className="btn btn-primary">
                Create Project
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '12px' }}>
              {filteredProjects.map((project) => {
                const pTasks = tasksByProject.get(project.id) || [];
                const report = ProjectRepository.computeHealth(project, pTasks, todayStr);
                const linkedGoal = project.goalId ? goalMap.get(project.goalId) : undefined;
                return (
                  <div
                    key={project.id}
                    className="card"
                    style={{
                      padding: '16px',
                      borderLeft: `4px solid ${project.color || 'var(--accent)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      cursor: 'pointer'
                    }}
                    onClick={() => setSelectedProjectId(project.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}>
                        {project.title}
                      </div>
                      {renderHealthBadge(report.health)}
                    </div>

                    {project.objective && (
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {project.objective}
                      </div>
                    )}

                    {project.nextAction && (
                      <div style={{ fontSize: '12.5px', color: 'var(--text-primary)', background: 'var(--bg-subtle)', padding: '6px 10px', borderRadius: '8px' }}>
                        <strong>Next:</strong> {project.nextAction}
                      </div>
                    )}

                    {report.reasons.length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--warning)' }}>
                        <AlertTriangle size={13} />
                        <span>{report.reasons.join(' · ')}</span>
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginTop: 'auto', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                      <span>{report.completedTasks}/{report.totalTasks} tasks done</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {linkedGoal && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--accent)' }}>
                            <Target size={12} /> {linkedGoal.title}
                          </span>
                        )}
                        {project.targetDate && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Clock size={12} /> {formatDisplayDate(project.targetDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Dedicated Project Workspace */
        (() => {
          const pTasks = tasksByProject.get(selectedProject.id) || [];
          const report = ProjectRepository.computeHealth(selectedProject, pTasks, todayStr);
          const openTasks = pTasks.filter((t) => t.status !== 'completed' && t.status !== 'archived' && t.status !== 'cancelled');
          const doneTasks = pTasks.filter((t) => t.status === 'completed');

          return (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  className="btn btn-secondary btn-sm"
                  style={{ gap: '6px' }}
                >
                  <ArrowLeft size={15} />
                  <span>All Projects</span>
                </button>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => ProjectRepository.update(selectedProject.id, { isPinned: !selectedProject.isPinned })}
                    className="btn btn-secondary btn-sm"
                    title="Pin project"
                  >
                    <Pin size={14} />
                    <span>{selectedProject.isPinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                  <button type="button" onClick={() => openEditModal(selectedProject)} className="btn btn-secondary btn-sm">
                    <Edit2 size={14} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      ProjectRepository.update(selectedProject.id, {
                        status: selectedProject.status === 'archived' ? 'active' : 'archived',
                        archivedAt: selectedProject.status === 'archived' ? undefined : new Date().toISOString()
                      })
                    }
                    className="btn btn-secondary btn-sm"
                  >
                    {selectedProject.status === 'archived' ? <RotateCcw size={14} /> : <Archive size={14} />}
                    <span>{selectedProject.status === 'archived' ? 'Restore' : 'Archive'}</span>
                  </button>
                  <button type="button" onClick={() => handleDeleteProject(selectedProject)} className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="card" style={{ padding: '20px', borderLeft: `5px solid ${selectedProject.color || 'var(--accent)'}`, marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <h2 style={{ fontSize: '22px', fontWeight: 700, margin: 0 }}>{selectedProject.title}</h2>
                  {renderHealthBadge(report.health)}
                </div>
                {selectedProject.objective && (
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '8px' }}>{selectedProject.objective}</p>
                )}
                {selectedProject.description && (
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>{selectedProject.description}</p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '14px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  <span><strong>Status:</strong> {selectedProject.status.replace('_', ' ')}</span>
                  {selectedProject.nextAction && <span><strong>Next Action:</strong> {selectedProject.nextAction}</span>}
                  {selectedProject.targetDate && <span><strong>Target:</strong> {formatDisplayDate(selectedProject.targetDate)}</span>}
                  {selectedProject.nextReviewDate && <span><strong>Next Review:</strong> {formatDisplayDate(selectedProject.nextReviewDate)}</span>}
                </div>
                {report.reasons.length > 0 && (
                  <div style={{ marginTop: '10px', padding: '8px 12px', borderRadius: '8px', background: 'var(--warning-light)', color: 'var(--warning)', fontSize: '12.5px' }}>
                    <strong>Health Signals:</strong> {report.reasons.join(' · ')}
                  </div>
                )}
              </div>

              {/* Project Tasks */}
              <div className="card" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>
                    Project Tasks ({openTasks.length} open · {doneTasks.length} done)
                  </h3>
                  {onNavigateTo && (
                    <button type="button" onClick={() => onNavigateTo('tasks')} className="btn btn-secondary btn-sm" style={{ gap: '4px' }}>
                      <span>Open Tasks Board</span>
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>

                <form onSubmit={handleAddProjectTask} style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                  <input
                    type="text"
                    placeholder="Add a task to this project..."
                    value={quickTaskTitle}
                    onChange={(e) => setQuickTaskTitle(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">Add</button>
                </form>

                {pTasks.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', padding: '16px 0', textAlign: 'center' }}>
                    No tasks linked to this project yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {pTasks.map((t) => (
                      <div
                        key={t.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: 'var(--bg-subtle)',
                          border: '1px solid var(--border-subtle)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <button
                            type="button"
                            onClick={() =>
                              t.status === 'completed'
                                ? TaskRepository.update(t.id, { status: 'todo', completedAt: undefined })
                                : TaskRepository.complete(t.id)
                            }
                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: t.status === 'completed' ? 'var(--success)' : 'var(--text-muted)' }}
                            aria-label={`Toggle ${t.title}`}
                          >
                            <CheckCircle2 size={18} />
                          </button>
                          <span style={{ textDecoration: t.status === 'completed' ? 'line-through' : 'none', color: t.status === 'completed' ? 'var(--text-muted)' : 'var(--text-primary)', fontWeight: 500 }}>
                            {t.title}
                          </span>
                        </div>
                        <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                          {t.status.replace('_', ' ')} {t.dueDate ? `· ${formatDisplayDate(t.dueDate)}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()
      )}

      {/* Create / Edit Project Modal */}
      {isEditorOpen && (
        <div className="modal-overlay" onClick={() => setIsEditorOpen(false)} role="dialog" aria-modal="true">
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '560px', margin: '0 auto' }}>
            <div className="sheet-handle" />
            <h3 style={{ fontSize: '17px', fontWeight: 700, marginBottom: '14px' }}>
              {editingProject ? 'Edit Project' : 'New Project'}
            </h3>
            <form onSubmit={handleSaveProject} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Project Title *</label>
                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Cadence Life OS Launch" />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Objective</label>
                <input type="text" value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="What outcome defines success?" />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Next Action</label>
                <input type="text" value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Immediate concrete next step" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Target Date</label>
                  <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Next Review</label>
                  <input type="date" value={nextReviewDate} onChange={(e) => setNextReviewDate(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value as ProjectItem['status'])}>
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Linked Goal</label>
                  <select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                    <option value="">None</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>{g.title}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>Color</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {PROJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: c,
                        border: color === c ? '3px solid var(--text-primary)' : '2px solid transparent',
                        cursor: 'pointer'
                      }}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Description</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Notes, scope, constraints..." />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" onClick={() => setIsEditorOpen(false)} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary">{editingProject ? 'Save Changes' : 'Create Project'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
