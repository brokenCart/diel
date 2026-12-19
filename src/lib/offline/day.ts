import { buildDashboard, getDashboardHistoryStart } from "@/lib/health/dashboard";
import { getTodayDateStr, getUtcDayBounds } from "@/lib/health/dates";
import type {
  DashboardResponseDto,
  FavoriteMealDto,
  WorkoutTemplateDto,
} from "@/lib/types";
import type { DielDatabase } from "./db";

export interface DayData {
  data: DashboardResponseDto;
  favorites: FavoriteMealDto[];
  templates: WorkoutTemplateDto[];
}

/** Reads a day from this device. Null until the first sync has finished. */
export async function readDay(
  db: DielDatabase,
  dateStr: string,
  tzOffsetMinutes: number,
  todayStrOverride?: string
): Promise<DayData | null> {
  const meta = await db.meta.get("sync");
  if (!meta?.ready) return null;

  const todayStr = todayStrOverride ?? getTodayDateStr(tzOffsetMinutes);
  const historyStartStr = getDashboardHistoryStart(dateStr, todayStr);
  const historyStart = getUtcDayBounds(
    historyStartStr,
    tzOffsetMinutes
  ).start.toISOString();
  const bounds = getUtcDayBounds(dateStr, tzOffsetMinutes);
  const start = bounds.start.toISOString();
  const end = bounds.end.toISOString();
  const inDay = (timestamp: string) => timestamp >= start && timestamp < end;

  const [water, food, exercise, sleep, presets, favorites, templates] =
    await Promise.all([
      db.water.where("loggedAt").aboveOrEqual(historyStart).reverse().toArray(),
      db.food.where("loggedAt").aboveOrEqual(historyStart).reverse().toArray(),
      db.exercise.where("startedAt").aboveOrEqual(historyStart).reverse().toArray(),
      db.sleep.where("sleepDate").aboveOrEqual(historyStartStr).toArray(),
      db.presets.toArray(),
      db.favorites.toArray(),
      db.templates.toArray(),
    ]);

  return {
    data: buildDashboard({
      dateStr,
      todayStr,
      tzOffsetMinutes,
      preferences: meta.preferences,
      presets: presets.sort((a, b) => a.sortOrder - b.sortOrder),
      day: {
        water: water.filter((row) => inDay(row.loggedAt)),
        food: food.filter((row) => inDay(row.loggedAt)),
        exercise: exercise.filter((row) => inDay(row.startedAt)),
        sleep: sleep
          .filter((row) => row.sleepDate === dateStr)
          .sort((a, b) => b.wakeTime.localeCompare(a.wakeTime)),
      },
      recent: { water, food, exercise, sleep },
    }),
    favorites: favorites.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    templates: templates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  };
}
