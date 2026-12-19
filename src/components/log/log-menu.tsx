"use client";

import { formatNumber, formatVolume } from "@/lib/health/units";
import type { WorkoutTemplateDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import {
  BEVERAGE_ICONS,
  CATEGORY_ICONS,
  DOMAIN_ORDER,
  DOMAINS,
  IconTile,
  MEAL_ICONS,
  Plus,
  type Domain,
} from "@/components/ui/icons";
import { useQuickLog } from "./use-quick-log";

const ACTIONS: Record<Domain, string> = {
  water: "Drink",
  food: "Meal",
  exercise: "Workout",
  sleep: "Sleep",
};

export function LogMenu({
  onPick,
  onDone,
}: {
  onPick: (
    domain: Domain,
    options?: { template?: WorkoutTemplateDto }
  ) => void;
  onDone: () => void;
}) {
  const { data, favorites, templates, unitSystem } = useDay();
  const { busy, logPreset, logFavorite } = useQuickLog();

  const quick = [
    ...(data?.presets ?? []).slice(0, 3).map((preset) => ({
      id: preset.id,
      domain: "water" as const,
      icon: BEVERAGE_ICONS[preset.beverageType],
      title: preset.label,
      value: formatVolume(preset.amountMl, unitSystem),
      onSelect: async () => {
        await logPreset(preset);
        onDone();
      },
    })),
    ...favorites.slice(0, 3).map((meal) => ({
      id: meal.id,
      domain: "food" as const,
      icon: MEAL_ICONS[meal.mealType],
      title: meal.name,
      value: `${formatNumber(meal.calories)} kcal`,
      onSelect: async () => {
        await logFavorite(meal);
        onDone();
      },
    })),
    ...templates.slice(0, 2).map((tpl) => ({
      id: tpl.id,
      domain: "exercise" as const,
      icon: CATEGORY_ICONS[tpl.category],
      title: tpl.name,
      value: `${tpl.exercises.length} ${tpl.exercises.length === 1 ? "exercise" : "exercises"}`,
      onSelect: async () => {
        onPick("exercise", { template: tpl });
      },
    })),
  ];

  return (
    <div className="min-h-0 space-y-6 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1">
      <div className="grid grid-cols-2 gap-3">
        {DOMAIN_ORDER.map((domain) => (
          <button
            key={domain}
            type="button"
            onClick={() => onPick(domain)}
            className="card-interactive group flex flex-col items-start gap-6 rounded-card bg-group p-4 text-left hover:opacity-95 active:scale-[var(--motion-scale-press)]"
          >
            <IconTile
              domain={domain}
              icon={DOMAINS[domain].icon}
              size="lg"
              solid
              className="transition-transform duration-200 ease-ios group-hover:scale-105"
            />
            <span className="text-headline font-semibold">{ACTIONS[domain]}</span>
          </button>
        ))}
      </div>
      {quick.length > 0 ? (
        <section>
          <h3 className="mb-2 px-1 text-headline font-semibold">Quick add</h3>
          <ul className="overflow-hidden rounded-2xl bg-group">
            {quick.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void item.onSelect()}
                  className="group flex w-full items-center gap-3 pl-3.5 text-left transition-colors duration-150 hover:bg-fill/60 active:bg-fill disabled:opacity-50"
                >
                  <IconTile domain={item.domain} icon={item.icon} size="sm" />
                  <span className="flex min-h-13 min-w-0 flex-1 items-center gap-3 border-b border-separator pr-3.5 [li:last-child_&]:border-0">
                    <span className="min-w-0 flex-1 truncate text-headline">
                      {item.title}
                    </span>
                    <span className="shrink-0 text-sub tabular-nums text-secondary">
                      {item.value}
                    </span>
                    <Plus weight="bold" className="size-4 shrink-0" aria-hidden="true" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
