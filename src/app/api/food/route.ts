import { and, desc, eq, gte, isNull, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { favoriteMeals, foodLogs } from "@/db/schema";
import {
  isUniqueViolation,
  parseDateQuery,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { createFoodLogSchema } from "@/lib/validators/food";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const { dateStr, start, end } = parseDateQuery(searchParams);

  const logs = await db
    .select()
    .from(foodLogs)
    .where(
      and(
        eq(foodLogs.userId, session.user.id),
        isNull(foodLogs.deletedAt),
        gte(foodLogs.loggedAt, start),
        lt(foodLogs.loggedAt, end)
      )
    )
    .orderBy(desc(foodLogs.loggedAt));

  return NextResponse.json({ date: dateStr, logs });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createFoodLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const { saveAsFavorite, loggedAt, id, ...rest } = parsed.data;

  try {
    const [created] = await db
      .insert(foodLogs)
      .values({
        ...(id ? { id } : {}),
        userId: session.user.id,
        mealType: rest.mealType,
        name: rest.name,
        description: rest.description ?? null,
        calories: rest.calories,
        proteinG: rest.proteinG,
        carbsG: rest.carbsG,
        fatG: rest.fatG,
        fiberG: rest.fiberG,
        servingSize: rest.servingSize ?? null,
        servingUnit: rest.servingUnit ?? null,
        servings: rest.servings,
        loggedAt: loggedAt ? new Date(loggedAt) : new Date(),
        fdcId: rest.fdcId ?? null,
        barcode: rest.barcode ?? null,
        aiEstimated: rest.aiEstimated ?? false,
        photoUrl: rest.photoUrl ?? null,
        notes: rest.notes ?? null,
        source: rest.source ?? (rest.aiEstimated ? "ai" : "manual"),
      })
      .returning();

    let favorite = null;
    if (saveAsFavorite) {
      const [fav] = await db
        .insert(favoriteMeals)
        .values({
          userId: session.user.id,
          name: rest.name,
          mealType: rest.mealType,
          calories: rest.calories,
          proteinG: rest.proteinG,
          carbsG: rest.carbsG,
          fatG: rest.fatG,
          fiberG: rest.fiberG,
          servingSize: rest.servingSize ?? null,
          servingUnit: rest.servingUnit ?? null,
        })
        .returning();
      favorite = fav;
    }

    return NextResponse.json({ log: created, favorite }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "Entry ID already exists" }, { status: 409 });
    }
    throw err;
  }
}
