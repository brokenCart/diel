import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { exerciseLogs, workoutSets } from "@/db/schema";
import { summarizePersonalRecords } from "@/lib/health/workouts";
import { requireApiSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const rows = await db
    .select({
      exerciseName: workoutSets.exerciseName,
      reps: workoutSets.reps,
      weightKg: workoutSets.weightKg,
      isWarmup: workoutSets.isWarmup,
      startedAt: exerciseLogs.startedAt,
    })
    .from(workoutSets)
    .innerJoin(exerciseLogs, eq(workoutSets.exerciseLogId, exerciseLogs.id))
    .where(
      and(
        eq(workoutSets.userId, session.user.id),
        isNull(workoutSets.deletedAt),
        isNull(exerciseLogs.deletedAt),
        eq(workoutSets.isWarmup, false)
      )
    )
    .orderBy(
      asc(exerciseLogs.startedAt),
      asc(exerciseLogs.id),
      asc(workoutSets.setNumber)
    );

  const records = summarizePersonalRecords(
    rows.map((row) => ({
      exerciseName: row.exerciseName,
      reps: row.reps,
      weightKg: row.weightKg,
      isWarmup: row.isWarmup,
      achievedAt: row.startedAt.toISOString(),
    }))
  );

  return NextResponse.json({ records });
}
