import { NextResponse } from "next/server";
import { parseDateQuery } from "@/lib/api-utils";
import { getDashboardData } from "@/lib/dashboard-service";
import { requireApiSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const { dateStr, tzOffsetMinutes } = parseDateQuery(searchParams);

  const data = await getDashboardData(
    session.user.id,
    dateStr,
    tzOffsetMinutes
  );

  return NextResponse.json(data);
}
