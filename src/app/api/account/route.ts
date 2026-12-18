import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireApiSession } from "@/lib/session";

export const dynamic = "force-dynamic";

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
