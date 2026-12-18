import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { workoutTemplateExercises, workoutTemplates } from "@/db/schema";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { updateWorkoutTemplateSchema } from "@/lib/validators/exercise";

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

  const parsed = updateWorkoutTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const { exercises, ...rest } = parsed.data;
  const now = new Date();

  const updated = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: workoutTemplates.id })
      .from(workoutTemplates)
      .where(
        and(
          eq(workoutTemplates.id, id),
          eq(workoutTemplates.userId, session.user.id),
          isNull(workoutTemplates.deletedAt)
        )
      )
      .limit(1);

    if (!existing) return null;

    const [template] = await tx
      .update(workoutTemplates)
      .set({
        ...rest,
        updatedAt: now,
      })
      .where(
        and(
          eq(workoutTemplates.id, id),
          eq(workoutTemplates.userId, session.user.id)
        )
      )
      .returning({
        id: workoutTemplates.id,
        name: workoutTemplates.name,
        description: workoutTemplates.description,
        category: workoutTemplates.category,
      });

    let nextExercises;
    if (exercises !== undefined) {
      await tx
        .update(workoutTemplateExercises)
        .set({ deletedAt: now, updatedAt: now })
        .where(
          and(
            eq(workoutTemplateExercises.templateId, id),
            eq(workoutTemplateExercises.userId, session.user.id),
            isNull(workoutTemplateExercises.deletedAt)
          )
        );

      nextExercises = await tx
        .insert(workoutTemplateExercises)
        .values(
          exercises.map((ex, index) => ({
            templateId: id,
            userId: session.user.id,
            exerciseName: ex.exerciseName,
            targetSets: ex.targetSets,
            targetReps: ex.targetReps,
            targetWeightKg: ex.targetWeightKg ?? null,
            restSeconds: ex.restSeconds ?? 90,
            sortOrder: ex.sortOrder ?? index,
          }))
        )
        .returning({
          id: workoutTemplateExercises.id,
          templateId: workoutTemplateExercises.templateId,
          exerciseName: workoutTemplateExercises.exerciseName,
          targetSets: workoutTemplateExercises.targetSets,
          targetReps: workoutTemplateExercises.targetReps,
          targetWeightKg: workoutTemplateExercises.targetWeightKg,
          restSeconds: workoutTemplateExercises.restSeconds,
          sortOrder: workoutTemplateExercises.sortOrder,
        });
    } else {
      nextExercises = await tx
        .select({
          id: workoutTemplateExercises.id,
          templateId: workoutTemplateExercises.templateId,
          exerciseName: workoutTemplateExercises.exerciseName,
          targetSets: workoutTemplateExercises.targetSets,
          targetReps: workoutTemplateExercises.targetReps,
          targetWeightKg: workoutTemplateExercises.targetWeightKg,
          restSeconds: workoutTemplateExercises.restSeconds,
          sortOrder: workoutTemplateExercises.sortOrder,
        })
        .from(workoutTemplateExercises)
        .where(
          and(
            eq(workoutTemplateExercises.templateId, id),
            eq(workoutTemplateExercises.userId, session.user.id),
            isNull(workoutTemplateExercises.deletedAt)
          )
        )
        .orderBy(asc(workoutTemplateExercises.sortOrder));
    }

    return { ...template, exercises: nextExercises };
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Workout template not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ template: updated });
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
      .update(workoutTemplates)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(workoutTemplates.id, id),
          eq(workoutTemplates.userId, session.user.id),
          isNull(workoutTemplates.deletedAt)
        )
      )
      .returning({ id: workoutTemplates.id });

    if (!row) return null;

    await tx
      .update(workoutTemplateExercises)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(workoutTemplateExercises.templateId, id),
          eq(workoutTemplateExercises.userId, session.user.id),
          isNull(workoutTemplateExercises.deletedAt)
        )
      );

    return row;
  });

  if (!deleted) {
    return NextResponse.json(
      { error: "Workout template not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ deletedId: deleted.id });
}
