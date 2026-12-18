import { NextResponse } from "next/server";
import { getAnalyticsData } from "@/lib/analytics-service";
import { parseDateQuery } from "@/lib/api-utils";
import { ANALYTICS_RANGES, type AnalyticsRange } from "@/lib/health/analytics";
import { requireApiSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const rawRange = searchParams.get("range") ?? "30d";
  if (!(ANALYTICS_RANGES as readonly string[]).includes(rawRange)) {
    return NextResponse.json(
      { error: "Invalid range. Use 7d, 30d, or 90d." },
      { status: 400 }
    );
  }

  const range = rawRange as AnalyticsRange;
  const { dateStr, tzOffsetMinutes } = parseDateQuery(searchParams);

  const payload = await getAnalyticsData(
    session.user.id,
    range,
    dateStr,
    tzOffsetMinutes
  );

  return NextResponse.json(payload);
}
