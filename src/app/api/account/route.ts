import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { account, user } from "@/db/schema";
import { requireApiSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const accounts = await db
    .select({
      providerId: account.providerId,
      password: account.password,
    })
    .from(account)
    .where(eq(account.userId, session.user.id));

  const hasPassword = accounts.some(
    (row) => row.providerId === "credential" && Boolean(row.password)
  );
  const providers = accounts.map((row) => row.providerId);

  return NextResponse.json({ hasPassword, providers });
}

export async function DELETE() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  await db.delete(user).where(eq(user.id, session.user.id));

  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.includes("better-auth")) {
      cookieStore.delete(cookie.name);
    }
  }

  return NextResponse.json({ deleted: true });
}
