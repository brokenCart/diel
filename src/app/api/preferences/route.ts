import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { userPreferences } from "@/db/schema";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { ensureUserPreferences, toPublicPreferences } from "@/lib/user-defaults";
import { updatePreferencesSchema } from "@/lib/validators/preferences";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const prefs = await ensureUserPreferences(session.user.id);
  return NextResponse.json({ preferences: toPublicPreferences(prefs) });
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updatePreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  await ensureUserPreferences(session.user.id);

  const [updated] = await db
    .update(userPreferences)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
    })
    .where(eq(userPreferences.userId, session.user.id))
    .returning();

  return NextResponse.json({ preferences: toPublicPreferences(updated) });
}
