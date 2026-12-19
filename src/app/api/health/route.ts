import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const version = process.env.APP_VERSION || null;

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ status: "ok", database: "unconfigured", version });
  }

  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ status: "ok", database: "connected", version });
  } catch {
    return NextResponse.json(
      { status: "degraded", database: "error", version },
      { status: 503 }
    );
  }
}
