import { NextResponse } from "next/server";
import {
  generateAiInsights,
  InsufficientCoachDataError,
  listAiInsights,
} from "@/lib/ai/coach-service";
import {
  AiNotConfiguredError,
  AiUpstreamError,
  normalizeAiProvider,
} from "@/lib/ai/provider";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { getTodayDateStr, isValidDateStr } from "@/lib/health/dates";
import { requireApiSession } from "@/lib/session";
import { ensureUserPreferences } from "@/lib/user-defaults";
import { generateInsightsRequestSchema } from "@/lib/validators/ai";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const [prefs, insights] = await Promise.all([
    ensureUserPreferences(session.user.id),
    listAiInsights(session.user.id),
  ]);

  return NextResponse.json({
    insights,
    aiProvider: normalizeAiProvider(prefs.aiProvider),
    configured: Boolean(prefs.encryptedAiApiKey),
  });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  const parsed = generateInsightsRequestSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const tzOffsetMinutes = parsed.data.tzOffset ?? 0;
  const endDateStr =
    parsed.data.date && isValidDateStr(parsed.data.date)
      ? parsed.data.date
      : getTodayDateStr(tzOffsetMinutes);

  try {
    const insights = await generateAiInsights(session.user.id, {
      endDateStr,
      tzOffsetMinutes,
    });
    return NextResponse.json({ insights }, { status: 201 });
  } catch (err) {
    if (err instanceof InsufficientCoachDataError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err instanceof AiUpstreamError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      { error: "Could not generate review" },
      { status: 500 }
    );
  }
}
