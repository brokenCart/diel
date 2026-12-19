import { and, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { favoriteMeals } from "@/db/schema";
import {
  isUniqueViolation,
  isUuid,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { createFavoriteMealSchema } from "@/lib/validators/food";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const favorites = await db
    .select()
    .from(favoriteMeals)
    .where(
      and(eq(favoriteMeals.userId, session.user.id), isNull(favoriteMeals.deletedAt))
    )
    .orderBy(desc(favoriteMeals.createdAt));

  return NextResponse.json({ favorites });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createFavoriteMealSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const [created] = await db
      .insert(favoriteMeals)
      .values({
        userId: session.user.id,
        ...parsed.data,
        servingSize: parsed.data.servingSize ?? null,
        servingUnit: parsed.data.servingUnit ?? null,
      })
      .returning();

    return NextResponse.json({ favorite: created }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "Entry ID already exists" }, { status: 409 });
    }
    throw err;
  }
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id || !isUuid(id)) {
    return NextResponse.json({ error: "Valid favorite id is required" }, { status: 400 });
  }

  const now = new Date();
  const [deleted] = await db
    .update(favoriteMeals)
    .set({ deletedAt: now, updatedAt: now })
    .where(
      and(
        eq(favoriteMeals.id, id),
        eq(favoriteMeals.userId, session.user.id),
        isNull(favoriteMeals.deletedAt)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Favorite meal not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
