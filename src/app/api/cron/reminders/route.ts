import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getVapidDetails } from "@/lib/push";
import { dispatchDueReminders } from "@/lib/reminder-service";

export const dynamic = "force-dynamic";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Sends due reminders. For hosts without a long-running server: call it every
 * few minutes with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isDatabaseConfigured() || !getVapidDetails()) {
    return NextResponse.json({ error: "Reminders are not configured" }, { status: 503 });
  }
  return NextResponse.json(await dispatchDueReminders());
}
