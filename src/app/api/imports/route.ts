import { NextResponse } from "next/server";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { createImport, listImports } from "@/lib/import-service";
import { requireApiSession } from "@/lib/session";
import { createImportSchema } from "@/lib/validators/import";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  return NextResponse.json({ imports: await listImports(session.user.id) });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const parsed = createImportSchema.safeParse(await parseJsonBody(request));
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const job = await createImport(session.user.id, parsed.data.source);
  return NextResponse.json({ import: job }, { status: 201 });
}
