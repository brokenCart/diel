import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { userPreferences, waterPresets } from "@/db/schema";
import { APP_CONFIG, DEFAULT_WATER_PRESETS } from "@/lib/config";

export async function ensureUserPreferences(userId: string) {
  const existing = await db.query.userPreferences?.findFirst?.({
    where: eq(userPreferences.userId, userId),
  });

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(userPreferences)
    .values({
      userId,
      ...APP_CONFIG.defaultGoals,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;

  const [refetched] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  return refetched;
}

export async function ensureWaterPresets(userId: string) {
  const existing = await db
    .select()
    .from(waterPresets)
    .where(and(eq(waterPresets.userId, userId), isNull(waterPresets.deletedAt)))
    .orderBy(asc(waterPresets.sortOrder));

  if (existing.length > 0) {
    return existing;
  }

  const inserted = await db
    .insert(waterPresets)
    .values(
      DEFAULT_WATER_PRESETS.map((preset) => ({
        userId,
        label: preset.label,
        amountMl: preset.amountMl,
        beverageType: preset.beverageType,
        sortOrder: preset.sortOrder,
      }))
    )
    .returning();

  return inserted;
}
