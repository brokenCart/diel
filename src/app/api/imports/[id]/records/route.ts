import { NextResponse } from "next/server";
import { isUuid, parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { addImportRecords } from "@/lib/import-service";
import { requireApiSession } from "@/lib/session";
import { importBatchSchema } from "@/lib/validators/import";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  const parsed = importBatchSchema.safeParse(await parseJsonBody(request));
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const result = await addImportRecords(session.user.id, id, parsed.data.records);
  if (!result) {
    return NextResponse.json({ error: "No import is running with this ID" }, { status: 404 });
  }
  return NextResponse.json(result);
}
