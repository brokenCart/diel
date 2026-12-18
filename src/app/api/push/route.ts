import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import {
  createPushSubscriptionSchema,
  deletePushSubscriptionSchema,
} from "@/lib/validators/reminders";

export const dynamic = "force-dynamic";

/** Registers this browser for reminders. */
export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createPushSubscriptionSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  // A browser has one subscription, so it moves to whoever signed in last.
  const values = {
    userId: session.user.id,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
    updatedAt: new Date(),
  };
  await db
    .insert(pushSubscriptions)
    .values({ endpoint: parsed.data.endpoint, ...values })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values });

  return NextResponse.json({ subscribed: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = deletePushSubscriptionSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.endpoint, parsed.data.endpoint),
        eq(pushSubscriptions.userId, session.user.id)
      )
    );
  return NextResponse.json({ subscribed: false });
}
