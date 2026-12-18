import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { exerciseLogs, workoutSets } from "@/db/schema";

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
