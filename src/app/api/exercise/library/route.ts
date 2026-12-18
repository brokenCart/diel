import { and, asc, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { exerciseLibrary } from "@/db/schema";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { ensureSeededExerciseLibrary } from "@/lib/user-defaults";
import {
  createExerciseLibrarySchema,
  EXERCISE_CATEGORIES,
} from "@/lib/validators/exercise";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  await ensureSeededExerciseLibrary();

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim();
  const muscleGroup = searchParams.get("muscleGroup")?.trim();
  const q = searchParams.get("q")?.trim();

  const conditions = [
    isNull(exerciseLibrary.deletedAt),
    or(isNull(exerciseLibrary.userId), eq(exerciseLibrary.userId, session.user.id)),
  ];

  if (
    category &&
    (EXERCISE_CATEGORIES as readonly string[]).includes(category)
  ) {
    conditions.push(eq(exerciseLibrary.category, category));
  }

  if (muscleGroup && muscleGroup !== "all") {
    conditions.push(eq(exerciseLibrary.muscleGroup, muscleGroup));
  }

  if (q && q.length > 0) {
    const escaped = q.replace(/[\\%_]/g, "\\$&");
    const pattern = `%${escaped}%`;
    conditions.push(
      or(
        ilike(exerciseLibrary.name, pattern),
        ilike(exerciseLibrary.muscleGroup, pattern),
        ilike(exerciseLibrary.equipment, pattern)
      )
    );
  }

  const exercises = await db
    .select({
      id: exerciseLibrary.id,
      userId: exerciseLibrary.userId,
      name: exerciseLibrary.name,
      category: exerciseLibrary.category,
      muscleGroup: exerciseLibrary.muscleGroup,
      equipment: exerciseLibrary.equipment,
      isCustom: exerciseLibrary.isCustom,
    })
    .from(exerciseLibrary)
    .where(and(...conditions))
    .orderBy(desc(exerciseLibrary.isCustom), asc(exerciseLibrary.name));

  return NextResponse.json({ exercises });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createExerciseLibrarySchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const [created] = await db
    .insert(exerciseLibrary)
    .values({
      userId: session.user.id,
      name: parsed.data.name,
      category: parsed.data.category,
      muscleGroup: parsed.data.muscleGroup ?? null,
      equipment: parsed.data.equipment ?? null,
      isCustom: true,
    })
    .returning({
      id: exerciseLibrary.id,
      userId: exerciseLibrary.userId,
      name: exerciseLibrary.name,
      category: exerciseLibrary.category,
      muscleGroup: exerciseLibrary.muscleGroup,
      equipment: exerciseLibrary.equipment,
      isCustom: exerciseLibrary.isCustom,
    });

  return NextResponse.json({ exercise: created }, { status: 201 });
}
