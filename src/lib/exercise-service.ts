import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { exerciseLogs, workoutSets } from "@/db/schema";
import {
  detectPersonalRecords,
  normalizeExerciseName,
} from "@/lib/health/workouts";

type DbExecutor = Pick<typeof db, "select" | "update">;

/** Every active working set, the baseline for personal records. */
export function selectWorkingSets(
  userId: string,
  { exceptLogId, executor = db }: {
    exceptLogId?: string;
    executor?: Pick<typeof db, "select">;
  } = {}
) {
  return executor
    .select({
      exerciseName: workoutSets.exerciseName,
      reps: workoutSets.reps,
      weightKg: workoutSets.weightKg,
      isWarmup: workoutSets.isWarmup,
    })
    .from(workoutSets)
    .innerJoin(exerciseLogs, eq(workoutSets.exerciseLogId, exerciseLogs.id))
    .where(
      and(
        eq(workoutSets.userId, userId),
        exceptLogId ? ne(workoutSets.exerciseLogId, exceptLogId) : undefined,
        isNull(workoutSets.deletedAt),
        isNull(exerciseLogs.deletedAt),
        eq(workoutSets.isWarmup, false)
      )
    );
}

/**
 * Replays PR flags chronologically across affected exercise names so creates,
 * edits, warmup toggles, back-logging, and deletes stay consistent everywhere.
 */
export async function recomputeExercisePrs(
  executor: DbExecutor,
  userId: string,
  exerciseNames: readonly string[],
  now: Date
): Promise<void> {
  const affected = new Set(
    exerciseNames.map(normalizeExerciseName).filter(Boolean)
  );
  if (affected.size === 0) return;

  const rows = await executor
    .select({
      id: workoutSets.id,
      exerciseLogId: workoutSets.exerciseLogId,
      exerciseName: workoutSets.exerciseName,
      reps: workoutSets.reps,
      weightKg: workoutSets.weightKg,
      isWarmup: workoutSets.isWarmup,
      isPr: workoutSets.isPr,
    })
    .from(workoutSets)
    .innerJoin(exerciseLogs, eq(workoutSets.exerciseLogId, exerciseLogs.id))
    .where(
      and(
        eq(workoutSets.userId, userId),
        isNull(workoutSets.deletedAt),
        isNull(exerciseLogs.deletedAt)
      )
    )
    .orderBy(
      asc(exerciseLogs.startedAt),
      asc(exerciseLogs.id),
      asc(workoutSets.setNumber)
    );

  const matching = rows.filter((row) =>
    affected.has(normalizeExerciseName(row.exerciseName))
  );
  if (matching.length === 0) return;

  // Replay by workout so the first session establishes a baseline without PR flags.
  const byLog: { logId: string; sets: typeof matching }[] = [];
  for (const row of matching) {
    const prev = byLog[byLog.length - 1];
    if (prev && prev.logId === row.exerciseLogId) prev.sets.push(row);
    else byLog.push({ logId: row.exerciseLogId, sets: [row] });
  }

  const history: {
    exerciseName: string;
    reps: number;
    weightKg: number;
    isWarmup: boolean;
  }[] = [];
  const toTrue: string[] = [];
  const toFalse: string[] = [];
  const touchedLogs = new Set<string>();

  for (const group of byLog) {
    const { flags } = detectPersonalRecords(group.sets, history);
    group.sets.forEach((row, index) => {
      const nextPr = Boolean(flags[index]);
      if (row.isPr !== nextPr) {
        if (nextPr) toTrue.push(row.id);
        else toFalse.push(row.id);
        touchedLogs.add(row.exerciseLogId);
      }
      history.push(row);
    });
  }

  if (toTrue.length > 0) {
    await executor
      .update(workoutSets)
      .set({ isPr: true, updatedAt: now })
      .where(and(eq(workoutSets.userId, userId), inArray(workoutSets.id, toTrue)));
  }
  if (toFalse.length > 0) {
    await executor
      .update(workoutSets)
      .set({ isPr: false, updatedAt: now })
      .where(and(eq(workoutSets.userId, userId), inArray(workoutSets.id, toFalse)));
  }
  if (touchedLogs.size > 0) {
    await executor
      .update(exerciseLogs)
      .set({ updatedAt: now })
      .where(
        and(
          eq(exerciseLogs.userId, userId),
          inArray(exerciseLogs.id, [...touchedLogs])
        )
      );
  }
}
