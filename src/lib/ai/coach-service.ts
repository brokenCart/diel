import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aiInsights } from "@/db/schema";
import { getAnalyticsData } from "@/lib/analytics-service";
import {
  buildCoachSnapshot,
  buildHealthCoachPrompts,
  sanitizeCoachText,
} from "@/lib/health/coach";
import { getTodayDateStr } from "@/lib/health/dates";
import type { AiInsightDto } from "@/lib/types";
import { aiCoachOutputSchema, type AiInsightType } from "@/lib/validators/ai";
import { AiUpstreamError, generateStructured, normalizeAiProvider } from "./provider";

export class InsufficientCoachDataError extends Error {
  constructor(
    message = "Log at least one day of water, food, exercise, or sleep before generating a review."
  ) {
    super(message);
    this.name = "InsufficientCoachDataError";
  }
}

function toInsightDto(row: typeof aiInsights.$inferSelect): AiInsightDto {
  return {
    id: row.id,
    insightType: row.insightType as AiInsightType,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    title: row.title,
    summary: row.summary,
    highlights: row.highlights,
    provider: normalizeAiProvider(row.provider),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAiInsights(
  userId: string,
  limit = 12
): Promise<AiInsightDto[]> {
  const rows = await db
    .select()
    .from(aiInsights)
    .where(eq(aiInsights.userId, userId))
    .orderBy(desc(aiInsights.createdAt))
    .limit(limit);

  return rows.map(toInsightDto);
}

export async function generateAiInsights(
  userId: string,
  params: { endDateStr: string; tzOffsetMinutes: number }
): Promise<AiInsightDto[]> {
  const analytics = await getAnalyticsData(
    userId,
    "30d",
    params.endDateStr,
    params.tzOffsetMinutes
  );
  const snapshot = buildCoachSnapshot(
    analytics,
    getTodayDateStr(params.tzOffsetMinutes)
  );

  if (snapshot.loggedDaysCount === 0) {
    throw new InsufficientCoachDataError();
  }

  const prompts = buildHealthCoachPrompts(snapshot);
  const { provider, output } = await generateStructured({
    userId,
    schema: aiCoachOutputSchema,
    system: prompts.system,
    messages: [{ role: "user", content: prompts.user }],
  });

  const rowsToInsert = output.insights.slice(0, 3).map((item) => ({
    userId,
    insightType: item.insightType,
    periodStart: snapshot.periodStart,
    periodEnd: snapshot.periodEnd,
    title: sanitizeCoachText(item.title).slice(0, 90),
    summary: sanitizeCoachText(item.summary).slice(0, 400),
    highlights: item.highlights
      .map((line) => sanitizeCoachText(line).slice(0, 140))
      .filter(Boolean)
      .slice(0, 4),
    provider,
  })).filter((row) => row.title && row.summary);

  if (rowsToInsert.length === 0) {
    throw new AiUpstreamError("The AI provider returned an empty review. Try again.");
  }

  const inserted = await db
    .insert(aiInsights)
    .values(rowsToInsert)
    .returning();

  return inserted.map(toInsightDto);
}

export async function deleteAiInsight(
  userId: string,
  id: string
): Promise<boolean> {
  const [deleted] = await db
    .delete(aiInsights)
    .where(and(eq(aiInsights.id, id), eq(aiInsights.userId, userId)))
    .returning({ id: aiInsights.id });

  return Boolean(deleted);
}
