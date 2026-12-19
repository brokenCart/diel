import { and, desc, eq, gte, isNull, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { waterLogs } from "@/db/schema";
import {
  isUniqueViolation,
  parseDateQuery,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/api-utils";
import { computeEffectiveMl } from "@/lib/health/hydration";
import { requireApiSession } from "@/lib/session";
import { createWaterLogSchema } from "@/lib/validators/water";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const { dateStr, start, end } = parseDateQuery(searchParams);

  const logs = await db
    .select()
    .from(waterLogs)
    .where(
      and(
        eq(waterLogs.userId, session.user.id),
        isNull(waterLogs.deletedAt),
        gte(waterLogs.loggedAt, start),
        lt(waterLogs.loggedAt, end)
      )
    )
    .orderBy(desc(waterLogs.loggedAt));

  return NextResponse.json({ date: dateStr, logs });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createWaterLogSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const { amountMl, beverageType, loggedAt, notes, id } = parsed.data;
  const { hydrationFactor, effectiveMl } = computeEffectiveMl(
    amountMl,
    beverageType
  );

  try {
    const [created] = await db
      .insert(waterLogs)
      .values({
        ...(id ? { id } : {}),
        userId: session.user.id,
        amountMl,
        beverageType,
        hydrationFactor,
        effectiveMl,
        loggedAt: loggedAt ? new Date(loggedAt) : new Date(),
        notes: notes ?? null,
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
