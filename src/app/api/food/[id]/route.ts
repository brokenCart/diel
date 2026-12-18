import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { foodLogs } from "@/db/schema";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { updateFoodLogSchema } from "@/lib/validators/food";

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

  const parsed = updateFoodLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const { loggedAt, ...rest } = parsed.data;

  const [updated] = await db
    .update(foodLogs)
    .set({
      ...rest,
      ...(loggedAt ? { loggedAt: new Date(loggedAt) } : {}),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(foodLogs.id, id),
        eq(foodLogs.userId, session.user.id),
        isNull(foodLogs.deletedAt)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Food log not found" }, { status: 404 });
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
  const [deleted] = await db
    .update(foodLogs)
    .set({ deletedAt: now, updatedAt: now })
    .where(
      and(
        eq(foodLogs.id, id),
        eq(foodLogs.userId, session.user.id),
        isNull(foodLogs.deletedAt)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Food log not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
