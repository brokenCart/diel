import {
  buildAnalytics,
  buildDateRange,
  rangeToDays,
  type AnalyticsRange,
} from "@/lib/health/analytics";
import { getUtcDayBounds } from "@/lib/health/dates";
import { summarizePersonalRecords } from "@/lib/health/workouts";
import type { AnalyticsResponseDto, PersonalRecordDto } from "@/lib/types";
import type { DielDatabase } from "./db";

/** Reads trends and correlations from this device. Null until the first sync finishes. */
export async function readAnalytics(
  db: DielDatabase,
  range: AnalyticsRange,
  endDateStr: string,
  tzOffsetMinutes: number
): Promise<AnalyticsResponseDto | null> {
  const meta = await db.meta.get("sync");
  if (!meta?.ready) return null;

  const dates = buildDateRange(endDateStr, rangeToDays(range));
  const startDate = dates[0];
  const start = getUtcDayBounds(startDate, tzOffsetMinutes).start.toISOString();
  const end = getUtcDayBounds(endDateStr, tzOffsetMinutes).end.toISOString();

  const [water, food, exercise, sleep] = await Promise.all([
    db.water.where("loggedAt").between(start, end, true, false).toArray(),
    db.food.where("loggedAt").between(start, end, true, false).toArray(),
    db.exercise.where("startedAt").between(start, end, true, false).toArray(),
    db.sleep.where("sleepDate").between(startDate, endDateStr, true, true).toArray(),
  ]);

  return buildAnalytics({
    range,
    endDateStr,
    tzOffsetMinutes,
    preferences: meta.preferences,
    water,
    food,
    exercise,
    sleep,
  });
}

/** Computes personal records from workouts stored on this device. */
export async function readPersonalRecords(
  db: DielDatabase
): Promise<PersonalRecordDto[] | null> {
  const meta = await db.meta.get("sync");
  if (!meta?.ready) return null;

  const workouts = await db.exercise.toArray();
  const sets = workouts.flatMap((log) =>
    log.sets
      .filter((set) => !set.isWarmup)
      .map((set) => ({
        exerciseName: set.exerciseName,
        reps: set.reps,
        weightKg: set.weightKg,
        isWarmup: set.isWarmup,
        achievedAt: log.startedAt,
      }))
  );

  return summarizePersonalRecords(sets);
}
