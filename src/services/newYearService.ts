import { db, generateId, logAudit } from '../db/db';
import { getTodayDateString, parseLocalDate } from '../utils/dates';

export interface NewYearMotivation {
  targetYear: number;
  daysUntilNewYear: number;
  headline: string;
  subtext: string;
}

export interface NewYearStarterInput {
  goalTitle: string;
  habitTitle: string;
  todayStr?: string;
}

/**
 * Computes New Year countdown & motivational copy for late December and January.
 */
export function getNewYearMotivation(todayStr = getTodayDateString()): NewYearMotivation {
  const today = parseLocalDate(todayStr);
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-11

  if (month === 11 && today.getDate() >= 20) {
    const nextYear = year + 1;
    const jan1 = new Date(nextYear, 0, 1);
    const daysUntilNewYear = Math.max(1, Math.round((jan1.getTime() - today.getTime()) / 86400000));
    return {
      targetYear: nextYear,
      daysUntilNewYear,
      headline: `${daysUntilNewYear} ${daysUntilNewYear === 1 ? 'day' : 'days'} to ${nextYear} — Start your streak early`,
      subtext: 'Lock 1 meaningful goal and 1 daily habit today so you enter the New Year already in motion.'
    };
  }

  return {
    targetYear: year,
    daysUntilNewYear: 0,
    headline: `Make ${year} your calmest, most consistent year`,
    subtext: 'Pick 1 focus goal and 1 daily habit to build unstoppable daily momentum.'
  };
}

/**
 * Creates a paired Goal and daily Habit in IndexedDB for a 1-tap New Year Kickstart.
 */
export async function applyNewYearStarterPack(
  input: NewYearStarterInput
): Promise<{ goalId: string; habitId: string }> {
  const nowIso = new Date().toISOString();
  const todayStr = input.todayStr || getTodayDateString();
  const year = parseLocalDate(todayStr).getFullYear() + (parseLocalDate(todayStr).getMonth() === 11 ? 1 : 0);

  const goalId = generateId();
  const habitId = generateId();

  await db.goals.add({
    id: goalId,
    title: input.goalTitle,
    description: `${year} Kickstart Goal`,
    targetAmount: 100,
    currentAmount: 0,
    unit: '%',
    deadline: `${year}-12-31`,
    status: 'active',
    milestones: [],
    lastActivityAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso
  });

  await db.habits.add({
    id: habitId,
    name: input.habitTitle,
    category: 'routine',
    targetDaysPerWeek: 7,
    streak: 0,
    bestStreak: 0,
    completedDates: [],
    createdAt: nowIso,
    updatedAt: nowIso
  });

  await logAudit('create', 'goal', goalId, `Started ${year} Kickstart: ${input.goalTitle} + habit: ${input.habitTitle}`);

  return { goalId, habitId };
}
