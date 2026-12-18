import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getTodayDateStr, getUtcDayBounds, isValidDateStr } from "@/lib/health/dates";

export async function parseJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function validationErrorResponse(error: ZodError) {
  return NextResponse.json(
    {
      error: "Validation failed",
      details: error.flatten().fieldErrors,
    },
    { status: 400 }
  );
}

export function parseDateQuery(searchParams: URLSearchParams) {
  const rawTz = Number(searchParams.get("tzOffset") ?? "0");
  const tzOffsetMinutes = Number.isFinite(rawTz) ? rawTz : 0;
  const rawDate = searchParams.get("date");
  const dateStr =
    rawDate && isValidDateStr(rawDate) ? rawDate : getTodayDateStr(tzOffsetMinutes);
  const { start, end } = getUtcDayBounds(dateStr, tzOffsetMinutes);
  return { dateStr, tzOffsetMinutes, start, end };
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
