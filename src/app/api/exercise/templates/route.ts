import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { workoutTemplateExercises, workoutTemplates } from "@/db/schema";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { createWorkoutTemplateSchema } from "@/lib/validators/exercise";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const templates = await db
    .select({
      id: workoutTemplates.id,
      name: workoutTemplates.name,
      description: workoutTemplates.description,
      category: workoutTemplates.category,
    })
    .from(workoutTemplates)
    .where(
      and(
        eq(workoutTemplates.userId, session.user.id),
        isNull(workoutTemplates.deletedAt)
      )
    )
    .orderBy(desc(workoutTemplates.updatedAt));

  const templateIds = templates.map((t) => t.id);
  const exercisesByTemplate = new Map<
    string,
    {
      id: string;
      templateId: string;
      exerciseName: string;
      targetSets: number;
      targetReps: number;
      targetWeightKg: number | null;
      restSeconds: number | null;
      sortOrder: number;
    }[]
  >();

  if (templateIds.length > 0) {
    const rows = await db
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
          eq(workoutTemplateExercises.userId, session.user.id),
          inArray(workoutTemplateExercises.templateId, templateIds),
          isNull(workoutTemplateExercises.deletedAt)
        )
      )
      .orderBy(asc(workoutTemplateExercises.sortOrder));

    for (const row of rows) {
      const list = exercisesByTemplate.get(row.templateId) ?? [];
      list.push(row);
      exercisesByTemplate.set(row.templateId, list);
    }
  }

  return NextResponse.json({
    templates: templates.map((t) => ({
      ...t,
      exercises: exercisesByTemplate.get(t.id) ?? [],
    })),
  });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createWorkoutTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const { name, description, category, exercises } = parsed.data;

  const created = await db.transaction(async (tx) => {
    const [template] = await tx
      .insert(workoutTemplates)
      .values({
        userId: session.user.id,
        name,
        description: description ?? null,
        category,
      })
      .returning({
        id: workoutTemplates.id,
        name: workoutTemplates.name,
        description: workoutTemplates.description,
        category: workoutTemplates.category,
      });

    const createdExercises = await tx
      .insert(workoutTemplateExercises)
      .values(
        exercises.map((ex, index) => ({
          templateId: template.id,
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

    return { ...template, exercises: createdExercises };
  });

  return NextResponse.json({ template: created }, { status: 201 });
}
