import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { exerciseLogs, workoutSets } from "@/db/schema";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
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

  const { sets, startedAt, endedAt, ...rest } = parsed.data;

  const updated = await db.transaction(async (tx) => {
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

    if (!existing) return null;

    const [log] = await tx
      .update(exerciseLogs)
      .set({
        ...rest,
        ...(startedAt ? { startedAt: new Date(startedAt) } : {}),
        ...(endedAt !== undefined
          ? { endedAt: endedAt ? new Date(endedAt) : null }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(exerciseLogs.id, id), eq(exerciseLogs.userId, session.user.id)))
      .returning();

    let nextSets: (typeof workoutSets.$inferSelect)[] = [];
    if (sets !== undefined) {
      const now = new Date();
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
        nextSets = await tx
          .insert(workoutSets)
          .values(
            sets.map((s) => ({
              exerciseLogId: id,
              userId: session.user.id,
              exerciseName: s.exerciseName,
              setNumber: s.setNumber,
              reps: s.reps,
              weightKg: s.weightKg,
              rpe: s.rpe ?? null,
              isWarmup: s.isWarmup,
              restSeconds: s.restSeconds ?? null,
            }))
          )
          .returning();
      }
    } else {
      nextSets = await tx
        .select()
        .from(workoutSets)
        .where(
          and(
            eq(workoutSets.exerciseLogId, id),
            eq(workoutSets.userId, session.user.id),
            isNull(workoutSets.deletedAt)
          )
        );
    }

    return { ...log, sets: nextSets };
  });

  if (!updated) {
    return NextResponse.json({ error: "Exercise log not found" }, { status: 404 });
  }

  return NextResponse.json({ log: updated });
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

    return row;
  });

  if (!deleted) {
    return NextResponse.json({ error: "Exercise log not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
