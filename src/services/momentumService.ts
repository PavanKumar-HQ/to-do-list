import { db, generateId } from '../db/db';
import type { JournalEntry } from '../types';
import { getOffsetDateString, getTodayDateString, parseLocalDate } from '../utils/dates';

export interface DailyMomentumInput {
  tasksCompletedToday: number;
  tasksTotalToday: number;
  habitsCompletedToday: number;
  habitsTotal: number;
  hasJournalToday: boolean;
}

export interface DailyMomentumResult {
  percent: number;
  completedPoints: number;
  totalPoints: number;
  label: string;
}

/**
 * Calculates a 0-100% Daily Momentum score from today's tasks, habits, and reflection.
 */
export function calculateDailyMomentum(input: DailyMomentumInput): DailyMomentumResult {
  const taskTotal = Math.max(0, input.tasksTotalToday);
  const taskDone = Math.min(taskTotal, Math.max(0, input.tasksCompletedToday));
  const habitTotal = Math.max(0, input.habitsTotal);
  const habitDone = Math.min(habitTotal, Math.max(0, input.habitsCompletedToday));

  const completedPoints = taskDone + habitDone + (input.hasJournalToday ? 1 : 0);
  const totalPoints = taskTotal + habitTotal + (taskTotal + habitTotal > 0 || input.hasJournalToday ? 1 : 0);

  if (totalPoints === 0) {
    return { percent: 0, completedPoints: 0, totalPoints: 0, label: 'Ready to start' };
  }

  const percent = Math.round((completedPoints / totalPoints) * 100);
  let label = 'Building momentum';
  if (percent === 100) label = 'Full momentum';
  else if (percent >= 70) label = 'Strong pace';
  else if (percent === 0) label = 'Ready to start';

  return { percent, completedPoints, totalPoints, label };
}

function computeStreakEndingOn(completedDates: string[], anchorDateStr: string): number {
  const set = new Set(completedDates);
  let streak = 0;
  let cursor = parseLocalDate(anchorDateStr);

  while (set.has(getOffsetDateString(0, cursor))) {
    streak++;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  return streak;
}

/**
 * Toggles a habit's completion for a specific YYYY-MM-DD date and recalculates streak.
 */
export async function toggleHabitForDate(
  habitId: string,
  dateStr = getTodayDateString()
): Promise<{ completedToday: boolean; streak: number }> {
  const habit = await db.habits.get(habitId);
  if (!habit) {
    throw new Error(`Habit ${habitId} not found.`);
  }

  const existing = habit.completedDates || [];
  const hasDate = existing.includes(dateStr);
  const nextDates = hasDate
    ? existing.filter((d) => d !== dateStr)
    : Array.from(new Set([...existing, dateStr])).sort();

  const completedToday = !hasDate;
  const streakAnchor = completedToday ? dateStr : getOffsetDateString(-1, parseLocalDate(dateStr));
  const streak = computeStreakEndingOn(nextDates, streakAnchor);
  const bestStreak = Math.max(habit.bestStreak || 0, streak);

  await db.habits.update(habitId, {
    completedDates: nextDates,
    streak,
    bestStreak,
    updatedAt: new Date().toISOString()
  });

  return { completedToday, streak };
}

/**
 * Saves or updates today's mood check-in on the user's journal entry.
 */
export async function saveTodayMood(
  mood: NonNullable<JournalEntry['mood']>,
  dateStr = getTodayDateString()
): Promise<void> {
  const nowIso = new Date().toISOString();
  const existing = await db.journalEntries
    .filter((j) => !j.deletedAt && j.date === dateStr)
    .first();

  if (existing) {
    await db.journalEntries.update(existing.id, {
      mood,
      updatedAt: nowIso
    });
    return;
  }

  await db.journalEntries.add({
    id: generateId(),
    date: dateStr,
    content: '',
    mood,
    tags: [],
    attachmentIds: [],
    voiceNoteIds: [],
    createdAt: nowIso,
    updatedAt: nowIso
  });
}
