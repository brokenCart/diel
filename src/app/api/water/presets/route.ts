import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { waterPresets } from "@/db/schema";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { ensureWaterPresets } from "@/lib/user-defaults";
import { createWaterPresetSchema } from "@/lib/validators/water";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const presets = await ensureWaterPresets(session.user.id);
  return NextResponse.json({ presets });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createWaterPresetSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const existing = await db
    .select()
    .from(waterPresets)
    .where(and(eq(waterPresets.userId, session.user.id), isNull(waterPresets.deletedAt)))
    .orderBy(asc(waterPresets.sortOrder));

  const [created] = await db
    .insert(waterPresets)
    .values({
      userId: session.user.id,
      label: parsed.data.label,
      amountMl: parsed.data.amountMl,
      beverageType: parsed.data.beverageType,
      sortOrder: parsed.data.sortOrder ?? existing.length,
    })
    .returning();

  return NextResponse.json({ preset: created }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id || !isUuid(id)) {
    return NextResponse.json({ error: "Valid preset id is required" }, { status: 400 });
  }

  const now = new Date();
  const [deleted] = await db
    .update(waterPresets)
    .set({ deletedAt: now, updatedAt: now })
    .where(
      and(
        eq(waterPresets.id, id),
        eq(waterPresets.userId, session.user.id),
        isNull(waterPresets.deletedAt)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Preset not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
