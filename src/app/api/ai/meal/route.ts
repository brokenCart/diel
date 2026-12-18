import { NextResponse } from "next/server";
import { estimateMeal, NoFoodFoundError } from "@/lib/ai/meal-service";
import { AiNotConfiguredError, AiUpstreamError } from "@/lib/ai/provider";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { InvalidImageError } from "@/lib/storage";
import { estimateMealRequestSchema } from "@/lib/validators/ai";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = estimateMealRequestSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const estimate = await estimateMeal(session.user.id, parsed.data);
    return NextResponse.json(estimate);
  } catch (err) {
    if (err instanceof InvalidImageError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof AiNotConfiguredError || err instanceof NoFoodFoundError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err instanceof AiUpstreamError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      { error: "Could not estimate meal nutrition" },
      { status: 500 }
    );
  }
}
