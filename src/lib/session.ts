import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/db";

export async function getServerSession() {
  if (!isDatabaseConfigured()) {
    return null;
  }
  try {
    return await auth.api.getSession({
      headers: await headers(),
    });
  } catch {
    return null;
  }
}

export async function requirePageSession() {
  const session = await getServerSession();
  if (!session?.user) {
    redirect("/login");
  }
  return session;
}

export async function requireApiSession() {
  if (!isDatabaseConfigured()) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Database is not configured. Set DATABASE_URL in .env." },
        { status: 503 }
      ),
    };
  }

  const session = await getServerSession();
  if (!session?.user) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { session, errorResponse: null };
}
