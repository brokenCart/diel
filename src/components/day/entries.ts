import { BEVERAGE_LABELS, type BeverageType } from "@/lib/health/hydration";
import {
  formatDuration,
  formatNumber,
  formatVolume,
  type UnitSystem,
} from "@/lib/health/units";
import type {
  DashboardResponseDto,
  ExerciseLogDto,
  FoodLogDto,
  SleepLogDto,
  WaterLogDto,
} from "@/lib/types";
import {
  BEVERAGE_ICONS,
  CATEGORY_ICONS,
  MEAL_ICONS,
  type Domain,
  type Icon,
} from "@/components/ui/icons";

export interface Entry {
  id: string;
  domain: Domain;
  icon?: Icon;
  title: string;
  subtitle: string;
  value: string;
  unit?: string;
  timestamp: string;
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function join(parts: (string | null | false | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function waterEntry(log: WaterLogDto, unitSystem: UnitSystem): Entry {
  return {
    id: log.id,
    domain: "water",
    icon: BEVERAGE_ICONS[log.beverageType],
    title: BEVERAGE_LABELS[log.beverageType as BeverageType] ?? log.beverageType,
    subtitle: join([
      formatTime(log.loggedAt),
      log.effectiveMl !== log.amountMl &&
        `counts as ${formatVolume(log.effectiveMl, unitSystem)}`,
      log.notes,
    ]),
    value: formatVolume(log.amountMl, unitSystem),
    timestamp: log.loggedAt,
  };
}

export function foodEntry(log: FoodLogDto, withMeal: boolean): Entry {
  return {
    id: log.id,
    domain: "food",
    icon: MEAL_ICONS[log.mealType],
    title: log.name,
    subtitle: withMeal
      ? join([
          formatTime(log.loggedAt),
          capitalize(log.mealType),
          log.aiEstimated && "AI estimate",
        ])
      : join([
          `${log.proteinG}g protein`,
          `${log.carbsG}g carbs`,
          `${log.fatG}g fat`,
          log.aiEstimated && "AI estimate",
          log.notes,
        ]),
    value: formatNumber(log.calories),
    unit: "kcal",
    timestamp: log.loggedAt,
  };
}

export function exerciseEntry(log: ExerciseLogDto): Entry {
  return {
    id: log.id,
    domain: "exercise",
    icon: CATEGORY_ICONS[log.category],
    title: log.title,
    subtitle: join([
      formatTime(log.startedAt),
      log.caloriesBurned ? `${formatNumber(log.caloriesBurned)} kcal` : null,
    ]),
    value: formatDuration(log.durationMinutes),
    timestamp: log.startedAt,
  };
}

export function sleepEntry(log: SleepLogDto): Entry {
  return {
    id: log.id,
    domain: "sleep",
    title: log.isNap ? "Nap" : "Night sleep",
    subtitle: `${formatTime(log.bedtime)} to ${formatTime(log.wakeTime)}`,
    value: formatDuration(log.durationMinutes),
    timestamp: log.wakeTime,
  };
}

export function dayEntries(
  { summary }: DashboardResponseDto,
  unitSystem: UnitSystem
): Entry[] {
  return [
    ...summary.water.logs.map((log) => waterEntry(log, unitSystem)),
    ...summary.food.logs.map((log) => foodEntry(log, true)),
    ...summary.exercise.logs.map(exerciseEntry),
    ...summary.sleep.logs.map(sleepEntry),
  ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}
