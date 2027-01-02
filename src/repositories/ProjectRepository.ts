import { db, generateId, logAudit } from '../db/db';
import { sanitizeObject, LIMITS } from '../services/securityService';
import { multiTabSync } from '../services/multiTabService';
import { eventBus } from '../services/eventBus';
import type { ProjectItem, TaskItem } from '../types';

export interface ProjectHealthReport {
  health: 'healthy' | 'attention' | 'at_risk';
  reasons: string[];
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  blockedTasks: number;
}

export class ProjectRepository {
  private static validate(data: Partial<ProjectItem>): void {
    if (!data.title || typeof data.title !== 'string' || data.title.trim().length === 0) {
      throw new Error('Project title cannot be empty.');
    }
    if (data.title.length > LIMITS.MAX_TITLE_LENGTH) {
      throw new Error(`Project title exceeds limit of ${LIMITS.MAX_TITLE_LENGTH} characters.`);
    }
    if (data.status && !['active', 'on_hold', 'completed', 'archived'].includes(data.status)) {
      throw new Error(`Invalid project status: ${data.status}`);
    }
  }

  public static async create(input: Partial<ProjectItem>): Promise<ProjectItem> {
    this.validate(input);
    const now = new Date().toISOString();
    const id = input.id || generateId();

    const project: ProjectItem = sanitizeObject({
      id,
      title: input.title!.trim(),
      description: input.description?.trim(),
      objective: input.objective?.trim(),
      status: input.status || 'active',
      color: input.color || '#7865D7',
      goalId: input.goalId,
      nextAction: input.nextAction?.trim(),
      nextReviewDate: input.nextReviewDate,
      targetDate: input.targetDate,
      tags: (input.tags || []).map((t) => t.trim()).filter(Boolean),
      isPinned: Boolean(input.isPinned),
      createdAt: input.createdAt || now,
      updatedAt: now
    });

    await db.projects.add(project);
    await logAudit('create', 'project', id, `Created project: ${project.title}`);
    multiTabSync.broadcastMutation('project', id, 'create', now);
    eventBus.emit('TASK_MUTATED', { type: 'TASK_MUTATED', action: 'create', entityId: id, data: project });
    return project;
  }

  public static async update(id: string, updates: Partial<ProjectItem>): Promise<ProjectItem> {
    const existing = await db.projects.get(id);
    if (!existing) throw new Error(`Project ${id} not found.`);
    const merged = { ...existing, ...updates };
    this.validate(merged);

    const now = new Date().toISOString();
    const clean = sanitizeObject({ ...updates, updatedAt: now });
    await db.projects.update(id, clean);
    await logAudit('update', 'project', id, `Updated project: ${merged.title}`);
    multiTabSync.broadcastMutation('project', id, 'update', now);
    return (await db.projects.get(id))!;
  }

  public static async softDelete(id: string): Promise<void> {
    const existing = await db.projects.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.projects.update(id, { deletedAt: now, updatedAt: now });
    await logAudit('delete', 'project', id, `Moved project to trash: ${existing.title}`);
  }

  public static computeHealth(project: ProjectItem, projectTasks: TaskItem[], todayStr: string): ProjectHealthReport {
    const active = projectTasks.filter((t) => !t.deletedAt && t.status !== 'archived' && t.status !== 'cancelled');
    const completed = active.filter((t) => t.status === 'completed');
    const open = active.filter((t) => t.status !== 'completed');
    const overdue = open.filter((t) => Boolean(t.dueDate && t.dueDate < todayStr));
    const blocked = open.filter((t) => t.status === 'blocked' || (t.blockedByTaskIds && t.blockedByTaskIds.length > 0));

    const reasons: string[] = [];
    if (overdue.length > 0) reasons.push(`${overdue.length} overdue task${overdue.length > 1 ? 's' : ''}`);
    if (blocked.length > 0) reasons.push(`${blocked.length} blocked task${blocked.length > 1 ? 's' : ''}`);
    if (project.status === 'active' && !project.nextAction && open.length === 0) {
      reasons.push('No next action or open tasks');
    }
    if (project.nextReviewDate && project.nextReviewDate < todayStr) {
      reasons.push('Review overdue');
    }

    let health: ProjectHealthReport['health'] = 'healthy';
    if (overdue.length >= 2 || blocked.length >= 2 || (project.targetDate && project.targetDate < todayStr && project.status === 'active')) {
      health = 'at_risk';
    } else if (reasons.length > 0) {
      health = 'attention';
    }

    return {
      health,
      reasons,
      totalTasks: active.length,
      completedTasks: completed.length,
      overdueTasks: overdue.length,
      blockedTasks: blocked.length
    };
  }
}
