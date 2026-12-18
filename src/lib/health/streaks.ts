import { addDays } from "./dates";

/**
 * Computes consecutive daily streak ending on `todayStr` (or `yesterdayStr` if today
 * has not been completed yet). `completedDates` can be unsorted and contain duplicates.
 */
export function computeDailyStreak(
  completedDates: Iterable<string>,
  todayStr: string
): number {
  const dateSet = new Set(completedDates);
  if (dateSet.size === 0) return 0;

  let cursor = todayStr;
  if (!dateSet.has(cursor)) {
    const yesterday = addDays(todayStr, -1);
    if (!dateSet.has(yesterday)) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
