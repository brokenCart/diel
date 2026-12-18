import { and, asc, eq, isNull, sql } from "drizzle-orm";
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
  const selectPresets = (executor: Pick<typeof db, "select">) =>
    executor
      .select()
      .from(waterPresets)
      .where(and(eq(waterPresets.userId, userId), isNull(waterPresets.deletedAt)))
      .orderBy(asc(waterPresets.sortOrder));

  const existing = await selectPresets(db);
  if (existing.length > 0) {
    return existing;
  }

  // A new user's first page load sends several requests at once. The lock makes
  // them take turns, so only the first one inserts the defaults.
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`water_presets:${userId}`}))`
    );
    const created = await selectPresets(tx);
    if (created.length > 0) return created;

    return tx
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
  });
}
