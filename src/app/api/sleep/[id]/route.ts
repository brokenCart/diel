import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { sleepLogs } from "@/db/schema";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import {
  computeSleepDurationMinutes,
  getSleepAttributionDate,
} from "@/lib/health/sleep";
import { requireApiSession } from "@/lib/session";
import { ensureUserPreferences } from "@/lib/user-defaults";
import { updateSleepLogSchema } from "@/lib/validators/sleep";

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

  const parsed = updateSleepLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const [existing] = await db
    .select()
    .from(sleepLogs)
    .where(
      and(
        eq(sleepLogs.id, id),
        eq(sleepLogs.userId, session.user.id),
        isNull(sleepLogs.deletedAt)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Sleep log not found" }, { status: 404 });
  }

  const nextBedtime = parsed.data.bedtime
    ? new Date(parsed.data.bedtime)
    : existing.bedtime;
  const nextWakeTime = parsed.data.wakeTime
    ? new Date(parsed.data.wakeTime)
    : existing.wakeTime;

  if (nextWakeTime <= nextBedtime) {
    return NextResponse.json(
      { error: "Wake time must be after bedtime" },
      { status: 400 }
    );
  }

  const prefs = await ensureUserPreferences(session.user.id);
  const timezone = parsed.data.timezone ?? prefs?.timezone ?? "UTC";
  const durationMinutes = computeSleepDurationMinutes(nextBedtime, nextWakeTime);
  const sleepDate = getSleepAttributionDate(nextWakeTime, timezone);

  const { timezone: _tz, bedtime: _b, wakeTime: _w, ...rest } = parsed.data;
  void _tz;
  void _b;
  void _w;

  const [updated] = await db
    .update(sleepLogs)
    .set({
      ...rest,
      bedtime: nextBedtime,
      wakeTime: nextWakeTime,
      durationMinutes,
      sleepDate,
      updatedAt: new Date(),
    })
    .where(and(eq(sleepLogs.id, id), eq(sleepLogs.userId, session.user.id)))
    .returning();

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
    .update(sleepLogs)
    .set({ deletedAt: now, updatedAt: now })
    .where(
      and(
        eq(sleepLogs.id, id),
        eq(sleepLogs.userId, session.user.id),
        isNull(sleepLogs.deletedAt)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Sleep log not found" }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
