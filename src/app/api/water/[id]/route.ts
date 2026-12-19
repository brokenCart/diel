import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { waterLogs } from "@/db/schema";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { computeEffectiveMl } from "@/lib/health/hydration";
import { requireApiSession } from "@/lib/session";
import { updateWaterLogSchema } from "@/lib/validators/water";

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

  const parsed = updateWaterLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const [existing] = await db
    .select()
    .from(waterLogs)
    .where(
      and(
        eq(waterLogs.id, id),
        eq(waterLogs.userId, session.user.id),
        isNull(waterLogs.deletedAt)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Water log not found" }, { status: 404 });
  }

  const nextAmount = parsed.data.amountMl ?? existing.amountMl;
  const nextBeverage = parsed.data.beverageType ?? existing.beverageType;
  const { hydrationFactor, effectiveMl } = computeEffectiveMl(
    nextAmount,
    nextBeverage
  );

  const [updated] = await db
    .update(waterLogs)
    .set({
      amountMl: nextAmount,
      beverageType: nextBeverage,
      hydrationFactor,
      effectiveMl,
      loggedAt: parsed.data.loggedAt
        ? new Date(parsed.data.loggedAt)
        : existing.loggedAt,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(waterLogs.id, id),
        eq(waterLogs.userId, session.user.id),
        isNull(waterLogs.deletedAt)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Water log not found" }, { status: 404 });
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
    .update(waterLogs)
    .set({ deletedAt: now, updatedAt: now })
    .where(
      and(
        eq(waterLogs.id, id),
        eq(waterLogs.userId, session.user.id),
        isNull(waterLogs.deletedAt)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Water log not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
