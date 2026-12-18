import { NextResponse } from "next/server";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { finishImport } from "@/lib/import-service";
import { requireApiSession } from "@/lib/session";
import { finishImportSchema } from "@/lib/validators/import";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  const parsed = finishImportSchema.safeParse(await parseJsonBody(request));
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const job = await finishImport(session.user.id, id, parsed.data);
  if (!job) {
    return NextResponse.json({ error: "No import is running with this ID" }, { status: 404 });
  }
  return NextResponse.json({ import: job });
}
