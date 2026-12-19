import { and, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { sleepLogs } from "@/db/schema";
import {
  isUniqueViolation,
  parseDateQuery,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/api-utils";
import {
  computeSleepDurationMinutes,
  getSleepAttributionDate,
} from "@/lib/health/sleep";
import { requireApiSession } from "@/lib/session";
import { ensureUserPreferences } from "@/lib/user-defaults";
import { createSleepLogSchema } from "@/lib/validators/sleep";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const { dateStr } = parseDateQuery(searchParams);

  const logs = await db
    .select()
    .from(sleepLogs)
    .where(
      and(
        eq(sleepLogs.userId, session.user.id),
        eq(sleepLogs.sleepDate, dateStr),
        isNull(sleepLogs.deletedAt)
      )
    )
    .orderBy(desc(sleepLogs.wakeTime));

  return NextResponse.json({ date: dateStr, logs });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createSleepLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const prefs = await ensureUserPreferences(session.user.id);
  const bedtime = new Date(parsed.data.bedtime);
  const wakeTime = new Date(parsed.data.wakeTime);
  const durationMinutes = computeSleepDurationMinutes(bedtime, wakeTime);
  const timezone = parsed.data.timezone ?? prefs?.timezone ?? "UTC";
  const sleepDate = getSleepAttributionDate(wakeTime, timezone);

  try {
    const [created] = await db
      .insert(sleepLogs)
      .values({
        ...(parsed.data.id ? { id: parsed.data.id } : {}),
        userId: session.user.id,
        bedtime,
        wakeTime,
        sleepDate,
        durationMinutes,
        isNap: parsed.data.isNap,
        qualityRating: parsed.data.qualityRating,
        latencyMinutes: parsed.data.latencyMinutes ?? null,
        wakeUpsCount: parsed.data.wakeUpsCount ?? null,
        deepMinutes: parsed.data.deepMinutes ?? null,
        remMinutes: parsed.data.remMinutes ?? null,
        lightMinutes: parsed.data.lightMinutes ?? null,
        awakeMinutes: parsed.data.awakeMinutes ?? null,
        tags: parsed.data.tags,
        notes: parsed.data.notes ?? null,
        source: "manual",
      })
      .returning();

    return NextResponse.json({ log: created }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "Entry ID already exists" }, { status: 409 });
    }
    throw err;
  }
}
