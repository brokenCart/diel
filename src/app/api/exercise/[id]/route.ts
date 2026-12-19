import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { exerciseLogs, workoutSets, workoutTemplates } from "@/db/schema";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { recomputeExercisePrs } from "@/lib/exercise-service";
import { requireApiSession } from "@/lib/session";
import { updateExerciseLogSchema } from "@/lib/validators/exercise";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateExerciseLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const { sets, startedAt, endedAt, templateId, ...rest } = parsed.data;

  let resolvedTemplateId: string | null | undefined = templateId;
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
      resolvedTemplateId = null;
    }
  }

  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(exerciseLogs)
      .where(
        and(
          eq(exerciseLogs.id, id),
          eq(exerciseLogs.userId, session.user.id),
          isNull(exerciseLogs.deletedAt)
        )
      )
      .limit(1);

    if (!existing) return { kind: "not_found" as const };

    const nextStartedAt = startedAt ? new Date(startedAt) : existing.startedAt;
    const nextDuration = rest.durationMinutes ?? existing.durationMinutes;
    const nextEndedAt =
      endedAt !== undefined
        ? endedAt
          ? new Date(endedAt)
          : null
        : startedAt !== undefined || rest.durationMinutes !== undefined
          ? new Date(nextStartedAt.getTime() + nextDuration * 60000)
          : existing.endedAt;

    if (nextEndedAt && nextEndedAt < nextStartedAt) {
      return { kind: "invalid_range" as const };
    }

    const now = new Date();
    const [log] = await tx
      .update(exerciseLogs)
      .set({
        ...rest,
        ...(resolvedTemplateId !== undefined
          ? { templateId: resolvedTemplateId }
          : {}),
        startedAt: nextStartedAt,
        endedAt: nextEndedAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(exerciseLogs.id, id),
          eq(exerciseLogs.userId, session.user.id),
          isNull(exerciseLogs.deletedAt)
        )
      )
      .returning();

    if (!log) return { kind: "not_found" as const };

    const previousSets = await tx
      .select({ exerciseName: workoutSets.exerciseName })
      .from(workoutSets)
      .where(
        and(
          eq(workoutSets.exerciseLogId, id),
          eq(workoutSets.userId, session.user.id),
          isNull(workoutSets.deletedAt)
        )
      );

    if (sets !== undefined) {
      await tx
        .update(workoutSets)
        .set({ deletedAt: now, updatedAt: now })
        .where(
          and(
            eq(workoutSets.exerciseLogId, id),
            eq(workoutSets.userId, session.user.id),
            isNull(workoutSets.deletedAt)
          )
        );

      if (sets.length > 0) {
        await tx.insert(workoutSets).values(
          sets.map((s) => ({
            exerciseLogId: id,
            userId: session.user.id,
            exerciseName: s.exerciseName,
            setNumber: s.setNumber,
            reps: s.reps,
            weightKg: s.weightKg,
            rpe: s.rpe ?? null,
            isWarmup: s.isWarmup,
            isPr: false,
            restSeconds: s.restSeconds ?? null,
          }))
        );
      }

      const affectedNames = [
        ...previousSets.map((s) => s.exerciseName),
        ...sets.map((s) => s.exerciseName),
      ];
      await recomputeExercisePrs(tx, session.user.id, affectedNames, now);
    } else if (startedAt !== undefined && previousSets.length > 0) {
      await recomputeExercisePrs(
        tx,
        session.user.id,
        previousSets.map((s) => s.exerciseName),
        now
      );
    }

    const nextSets = await tx
      .select()
      .from(workoutSets)
      .where(
        and(
          eq(workoutSets.exerciseLogId, id),
          eq(workoutSets.userId, session.user.id),
          isNull(workoutSets.deletedAt)
        )
      )
      .orderBy(asc(workoutSets.setNumber));

    return {
      kind: "ok" as const,
      log: { ...log, sets: nextSets },
      prCount: nextSets.filter((s) => s.isPr).length,
    };
  });

  if (outcome.kind === "not_found") {
    return NextResponse.json({ error: "Exercise log not found" }, { status: 404 });
  }
  if (outcome.kind === "invalid_range") {
    return NextResponse.json(
      { error: "End time must be after start time" },
      { status: 400 }
    );
  }

  return NextResponse.json({ log: outcome.log, prCount: outcome.prCount });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const now = new Date();
  const deleted = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(exerciseLogs)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(exerciseLogs.id, id),
          eq(exerciseLogs.userId, session.user.id),
          isNull(exerciseLogs.deletedAt)
        )
      )
      .returning();

    if (!row) return null;

    const affectedSets = await tx
      .select({ exerciseName: workoutSets.exerciseName })
      .from(workoutSets)
      .where(
        and(
          eq(workoutSets.exerciseLogId, id),
          eq(workoutSets.userId, session.user.id),
          isNull(workoutSets.deletedAt)
        )
      );

    await tx
      .update(workoutSets)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(workoutSets.exerciseLogId, id),
          eq(workoutSets.userId, session.user.id),
          isNull(workoutSets.deletedAt)
        )
      );

    if (affectedSets.length > 0) {
      await recomputeExercisePrs(
        tx,
        session.user.id,
        affectedSets.map((s) => s.exerciseName),
        now
      );
    }

    return row;
  });

  if (!deleted) {
    return NextResponse.json({ error: "Exercise log not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
