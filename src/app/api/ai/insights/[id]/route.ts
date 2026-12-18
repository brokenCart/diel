import { NextResponse } from "next/server";
import { deleteAiInsight } from "@/lib/ai/coach-service";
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

  const deleted = await deleteAiInsight(session.user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Insight not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: id });
}
