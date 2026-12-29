import { db } from '../db/db';
import { TaskRepository } from '../repositories/TaskRepository';
import type { TaskItem } from '../types';
import { getTodayDateString } from '../utils/dates';

const PRIORITY_SCORE: Record<string, number> = {
  high: 3,
  medium: 2,
  low: 1
};

function scoreTaskForMorning(task: TaskItem, todayStr: string): number {
  let score = 0;
  if (task.isPinned) score += 100;
  if (task.consequence === 'critical') score += 50;
  else if (task.consequence === 'significant') score += 30;
  score += (PRIORITY_SCORE[task.priority] || 1) * 10;
  if (task.dueDate && task.dueDate < todayStr) score += 25;
  else if (task.dueDate === todayStr) score += 15;
  return score;
}

/**
 * Selects up to 3 active tasks for the user's 60-Second Morning Ritual,
 * prioritizing pinned items, high consequence, priority, and due/overdue dates.
 */
export function selectMorningTopThree(tasks: TaskItem[], todayStr = getTodayDateString()): TaskItem[] {
  return tasks
    .filter((t) => !t.deletedAt && t.status !== 'completed' && t.status !== 'archived')
    .sort((a, b) => scoreTaskForMorning(b, todayStr) - scoreTaskForMorning(a, todayStr))
    .slice(0, 3);
}

/**
 * Pins and schedules the selected Morning Ritual tasks for today.
 */
export async function lockMorningPriorities(
  taskIds: string[],
  todayStr = getTodayDateString()
): Promise<void> {
  const uniqueIds = Array.from(new Set(taskIds)).slice(0, 3);
  for (const id of uniqueIds) {
    const existing = await db.tasks.get(id);
    if (!existing || existing.deletedAt) continue;
    await TaskRepository.update(id, {
      isPinned: true,
      dueDate: todayStr
    });
  }
}
