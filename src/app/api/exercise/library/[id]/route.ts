import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { exerciseLibrary } from "@/db/schema";
import { isUuid } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";

export const dynamic = "force-dynamic";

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
    .update(exerciseLibrary)
    .set({ deletedAt: now, updatedAt: now })
    .where(
      and(
        eq(exerciseLibrary.id, id),
        eq(exerciseLibrary.userId, session.user.id),
        eq(exerciseLibrary.isCustom, true),
        isNull(exerciseLibrary.deletedAt)
      )
    )
    .returning({ id: exerciseLibrary.id });

  if (!deleted) {
    return NextResponse.json({ error: "Exercise not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
