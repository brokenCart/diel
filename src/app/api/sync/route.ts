import { NextResponse } from "next/server";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { decodeCursor, encodeCursor } from "@/lib/health/sync";
import { requireApiSession } from "@/lib/session";
import { pullChanges, pushMutations } from "@/lib/sync-service";
import { syncPushSchema } from "@/lib/validators/sync";

export const dynamic = "force-dynamic";

/** The offline copy belongs to another account than the session. */
function accountMismatch() {
  return NextResponse.json({ error: "Signed in as another account" }, { status: 409 });
}

/** Pull: everything changed since `cursor`, in pages. */
export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  if (searchParams.get("userId") !== session.user.id) return accountMismatch();

  const { cursor, ...page } = await pullChanges(
    session.user.id,
    decodeCursor(searchParams.get("cursor"))
  );
  return NextResponse.json({ ...page, cursor: encodeCursor(cursor) });
}

/** Push: queued changes from one device. The newest edit of an entry wins. */
export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = syncPushSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  if (parsed.data.userId !== session.user.id) return accountMismatch();

  const results = await pushMutations(session.user.id, parsed.data.mutations);
  return NextResponse.json({ results });
}
