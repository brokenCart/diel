import { and, asc, desc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { exerciseLogs, workoutSets, workoutTemplates } from "@/db/schema";
import {
  isUniqueViolation,
  parseDateQuery,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/api-utils";
import { recomputeExercisePrs, selectWorkingSets } from "@/lib/exercise-service";
import { detectPersonalRecords } from "@/lib/health/workouts";
import { requireApiSession } from "@/lib/session";
import { createExerciseLogSchema } from "@/lib/validators/exercise";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const { dateStr, start, end } = parseDateQuery(searchParams);

  const logs = await db
    .select()
    .from(exerciseLogs)
    .where(
      and(
        eq(exerciseLogs.userId, session.user.id),
        isNull(exerciseLogs.deletedAt),
        gte(exerciseLogs.startedAt, start),
        lt(exerciseLogs.startedAt, end)
      )
    )
    .orderBy(desc(exerciseLogs.startedAt));

  const logIds = logs.map((l) => l.id);
  const setsByLog = new Map<string, (typeof workoutSets.$inferSelect)[]>();

  if (logIds.length > 0) {
    const sets = await db
      .select()
      .from(workoutSets)
      .where(
        and(
          eq(workoutSets.userId, session.user.id),
          inArray(workoutSets.exerciseLogId, logIds),
          isNull(workoutSets.deletedAt)
        )
      )
      .orderBy(asc(workoutSets.setNumber));

    for (const s of sets) {
      const list = setsByLog.get(s.exerciseLogId) ?? [];
      list.push(s);
      setsByLog.set(s.exerciseLogId, list);
    }
  }

  const enriched = logs.map((log) => ({
    ...log,
    sets: setsByLog.get(log.id) ?? [],
  }));

  return NextResponse.json({ date: dateStr, logs: enriched });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createExerciseLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const { sets, startedAt, endedAt, id, templateId, ...rest } = parsed.data;
  const startDate = startedAt ? new Date(startedAt) : new Date();
  const endDate = endedAt
    ? new Date(endedAt)
    : new Date(startDate.getTime() + rest.durationMinutes * 60000);

  if (templateId) {
    const [tpl] = await db
      .select({ id: workoutTemplates.id })
      .from(workoutTemplates)
      .where(
        and(
          eq(workoutTemplates.id, templateId),
          eq(workoutTemplates.userId, session.user.id),
          isNull(workoutTemplates.deletedAt)
        )
      )
      .limit(1);
    if (!tpl) {
      return NextResponse.json(
        { error: "Workout template not found" },
        { status: 404 }
      );
    }
  }

  let result: typeof exerciseLogs.$inferSelect & {
    sets: (typeof workoutSets.$inferSelect)[];
  };
  let prCount = 0;

  try {
    const txOut = await db.transaction(async (tx) => {
      const now = new Date();
      let prFlags: boolean[] = [];
      let detectedCount = 0;

      if (sets && sets.length > 0) {
        const historicalSets = await selectWorkingSets(session.user.id, {
          executor: tx,
        });
        const detected = detectPersonalRecords(sets, historicalSets);
        prFlags = detected.flags;
        detectedCount = detected.prCount;
      }

      const [createdLog] = await tx
        .insert(exerciseLogs)
        .values({
          ...(id ? { id } : {}),
          userId: session.user.id,
          title: rest.title,
          category: rest.category,
          activityType: rest.activityType,
          durationMinutes: rest.durationMinutes,
          intensity: rest.intensity,
          caloriesBurned: rest.caloriesBurned ?? null,
          distanceMeters: rest.distanceMeters ?? null,
          startedAt: startDate,
          endedAt: endDate,
          templateId: templateId ?? null,
          notes: rest.notes ?? null,
          source: "manual",
        })
        .returning();

      let createdSets: (typeof workoutSets.$inferSelect)[] = [];
      if (sets && sets.length > 0) {
        await tx
          .insert(workoutSets)
          .values(
            sets.map((s, index) => ({
              exerciseLogId: createdLog.id,
              userId: session.user.id,
              exerciseName: s.exerciseName,
              setNumber: s.setNumber,
              reps: s.reps,
              weightKg: s.weightKg,
              rpe: s.rpe ?? null,
              isWarmup: s.isWarmup,
              isPr: prFlags[index] ?? false,
              restSeconds: s.restSeconds ?? null,
            }))
          );

        await recomputeExercisePrs(
          tx,
          session.user.id,
          sets.map((s) => s.exerciseName),
          now
        );

        createdSets = await tx
          .select()
          .from(workoutSets)
          .where(
            and(
              eq(workoutSets.exerciseLogId, createdLog.id),
              eq(workoutSets.userId, session.user.id),
              isNull(workoutSets.deletedAt)
            )
          )
          .orderBy(asc(workoutSets.setNumber));
        detectedCount = createdSets.filter((s) => s.isPr).length;
      }

      return { log: { ...createdLog, sets: createdSets }, prCount: detectedCount };
    });
    result = txOut.log;
    prCount = txOut.prCount;
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "Entry ID already exists" }, { status: 409 });
    }
    throw err;
  }

  return NextResponse.json({ log: result, prCount }, { status: 201 });
}
