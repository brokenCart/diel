import { NextResponse } from "next/server";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { getVapidDetails } from "@/lib/push";
import { getReminders, updateReminder } from "@/lib/reminder-service";
import { requireApiSession } from "@/lib/session";
import { updateReminderSchema } from "@/lib/validators/reminders";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  return NextResponse.json({
    publicKey: getVapidDetails()?.publicKey ?? null,
    reminders: await getReminders(session.user.id),
  });
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateReminderSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const reminder = await updateReminder(session.user.id, parsed.data);
  return NextResponse.json({ reminder });
}
