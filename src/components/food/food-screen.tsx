"use client";

import { useState } from "react";
import { messageOf } from "@/lib/api-client";
import { formatNumber } from "@/lib/health/units";
import type { DashboardResponseDto, FavoriteMealDto } from "@/lib/types";
import { MEAL_TYPES } from "@/lib/validators/food";
import { useDay } from "@/components/day/day-provider";
import { capitalize, foodEntry } from "@/components/day/entries";
import { EntryList } from "@/components/day/entry-list";
import { Screen } from "@/components/day/screen";
import { Streak } from "@/components/day/streak";
import { WeekBars } from "@/components/day/week-bars";
import { useLog } from "@/components/log/log-provider";
import { useQuickLog } from "@/components/log/use-quick-log";
import { Button } from "@/components/ui/button";
import { Figure } from "@/components/ui/figure";
import {
  Fire,
  IconTile,
  MagnifyingGlass,
  MEAL_ICONS,
  Minus,
  Plus,
  Sparkle,
} from "@/components/ui/icons";
import { FlowItem, VesselTransition } from "@/components/ui/motion";
import { ratioOf, Rings } from "@/components/ui/rings";
import { MacroRing, macroStats } from "./macros";

function CaloriesHero({ data }: { data: DashboardResponseDto }) {
  const { food } = data.summary;
  const left = food.calorieGoalKcal - food.totalCalories;
  return (
    <VesselTransition name="vessel-food">
      <section
        aria-label="Calories"
        className="flex flex-col items-center justify-center gap-5 rounded-card bg-surface p-6 lg:row-span-2 xl:col-span-4 xl:row-span-1"
      >
        <Rings
          size={240}
          stroke={20}
          animate
          className="w-60 xl:w-52 2xl:w-60"
          rings={[
            {
              id: "food",
              ratio: ratioOf(food.totalCalories, food.calorieGoalKcal),
              className: "text-emerald-500",
            },
          ]}
        >
          <Fire weight="fill" className="mb-1 size-7 text-food" aria-hidden="true" />
          <p className="text-[3.25rem] font-bold leading-none tracking-[-0.04em]">
            <Figure value={Math.abs(left)} format={(v) => formatNumber(Math.round(v))} />
          </p>
          <p className="mt-1.5 text-sub font-medium text-secondary">
            {left < 0 ? "Calories over" : "Calories left"}
          </p>
        </Rings>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <p className="text-sub font-medium tabular-nums text-secondary">
            {formatNumber(food.totalCalories)} of {formatNumber(food.calorieGoalKcal)} kcal
            eaten
          </p>
          <Streak days={data.streaks.food} />
        </div>
      </section>
    </VesselTransition>
  );
}

function MacroTiles({ data }: { data: DashboardResponseDto }) {
  return (
    <ul className="grid w-full grid-cols-3 gap-3 lg:gap-4 xl:grid-cols-1">
      {macroStats(data.summary.food).map((macro) => (
        <li
          key={macro.id}
          className="flex flex-col gap-4 rounded-card bg-surface p-4 max-[359px]:p-3 xl:flex-row xl:items-center xl:gap-3.5"
        >
          <MacroRing macro={macro} className="w-13 shrink-0 xl:w-11 2xl:w-12" />
          <div>
            <p className="text-title font-bold tabular-nums">{macro.amount}</p>
            <p className="text-foot font-medium text-secondary">{macro.caption}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Favorites({ favorites }: { favorites: FavoriteMealDto[] }) {
  const { deleteFavorite, notifyError } = useDay();
  const { busy, logFavorite } = useQuickLog();
  const [editing, setEditing] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const isEditing = editing && favorites.length > 0;

  async function removeFavorite(meal: FavoriteMealDto) {
    if (deletingIds.has(meal.id)) return;
    if (favorites.length <= 1) setEditing(false);
    setDeletingIds((prev) => new Set(prev).add(meal.id));
    try {
      await deleteFavorite(meal.id);
    } catch (err) {
      notifyError(messageOf(err, "Could not remove favorite"));
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(meal.id);
        return next;
      });
    }
  }

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-title font-bold">Favorites</h2>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
        >
          {isEditing ? "Done" : "Edit"}
        </button>
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-2 xl:overflow-visible">
        {favorites.map((meal) => (
          <li key={meal.id} className="w-44 shrink-0 snap-start xl:w-auto xl:min-w-0">
            <button
              type="button"
              disabled={isEditing ? deletingIds.has(meal.id) : busy}
              onClick={() => (isEditing ? removeFavorite(meal) : logFavorite(meal))}
              aria-label={`${isEditing ? "Remove" : "Log"} ${meal.name}, ${formatNumber(meal.calories)} kcal`}
              className="card-interactive group flex h-full w-full flex-col justify-between gap-4 rounded-card bg-surface p-4 max-[359px]:p-3 text-left hover:opacity-95 active:scale-[var(--motion-scale-press)]"
            >
              <span className="flex w-full items-start justify-between">
                <IconTile
                  domain="food"
                  icon={MEAL_ICONS[meal.mealType]}
                  className="transition-transform duration-200 ease-ios group-hover:scale-105 motion-reduce:group-hover:scale-100"
                />
                <span
                  aria-hidden="true"
                  className={
                    isEditing
                      ? "flex size-7 items-center justify-center rounded-full bg-red-500 text-white transition duration-200 ease-ios"
                      : "flex size-7 items-center justify-center rounded-full bg-fill transition duration-200 ease-ios"
                  }
                >
                  {isEditing ? (
                    <Minus weight="bold" className="size-3.5" />
                  ) : (
                    <Plus weight="bold" className="size-3.5" />
                  )}
                </span>
              </span>
              <span>
                <span className="line-clamp-2 text-sub font-semibold">{meal.name}</span>
                <span className="mt-0.5 block text-foot tabular-nums text-secondary">
                  {formatNumber(meal.calories)} kcal
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FoodScreen() {
  const { favorites } = useDay();
  const { openLog } = useLog();
  return (
    <Screen title="Food" domain="food">
      {(data) => {
        const { logs } = data.summary.food;
        const meals = MEAL_TYPES.map((meal) => ({
          meal,
          entries: logs.filter((log) => log.mealType === meal),
        })).filter(({ entries }) => entries.length > 0);
        const hasFavorites = favorites.length > 0;
        const actions = (
          <FlowItem index={4} className="flex flex-wrap gap-2.5">
            <Button
              variant="quiet"
              onClick={() => openLog("food", { foodTab: "search" })}
            >
              <MagnifyingGlass weight="bold" className="size-4" aria-hidden="true" />
              Search food
            </Button>
            <Button
              variant="quiet"
              onClick={() => openLog("food", { foodTab: "ai" })}
            >
              <Sparkle weight="fill" className="size-4" aria-hidden="true" />
              AI estimate
            </Button>
            <Button variant="quiet" onClick={() => openLog("food")}>
              <Plus weight="bold" className="size-4" aria-hidden="true" />
              Log meal
            </Button>
          </FlowItem>
        );
        const mealsSection =
          meals.length === 0 ? (
            <FlowItem index={5} className={hasFavorites ? undefined : "max-w-2xl"}>
              <EntryList
                title="Meals"
                entries={[]}
                emptyText="No meals logged"
                addLabel="Log meal"
                onAdd={() => openLog("food")}
              />
            </FlowItem>
          ) : meals.length === 1 ? (
            <FlowItem index={5} className={hasFavorites ? undefined : "max-w-2xl"}>
              <EntryList
                title={capitalize(meals[0].meal)}
                summary={`${formatNumber(
                  meals[0].entries.reduce((sum, log) => sum + log.calories, 0)
                )} kcal`}
                entries={meals[0].entries.map((log) => foodEntry(log, false))}
                emptyText=""
                addLabel="Log meal"
                onAdd={() => openLog("food", { meal: meals[0].meal })}
                onEdit={(entry) => {
                  const log = logs.find((item) => item.id === entry.id);
                  if (log) openLog("food", { foodLog: log });
                }}
              />
            </FlowItem>
          ) : (
            <FlowItem
              index={5}
              className={
                hasFavorites
                  ? "grid grid-cols-1 items-start gap-6 md:grid-cols-2 md:gap-x-4"
                  : meals.length >= 3
                    ? "grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-x-4 2xl:grid-cols-3"
                    : "grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-x-4"
              }
            >
              {meals.map(({ meal, entries }) => (
                <EntryList
                  key={meal}
                  title={capitalize(meal)}
                  summary={`${formatNumber(
                    entries.reduce((sum, log) => sum + log.calories, 0)
                  )} kcal`}
                  entries={entries.map((log) => foodEntry(log, false))}
                  emptyText=""
                  addLabel="Log meal"
                  onAdd={() => openLog("food", { meal })}
                  onEdit={(entry) => {
                    const log = logs.find((item) => item.id === entry.id);
                    if (log) openLog("food", { foodLog: log });
                  }}
                />
              ))}
            </FlowItem>
          );

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-12">
              <CaloriesHero data={data} />
              <FlowItem index={2} className="xl:col-span-3 xl:flex">
                <MacroTiles data={data} />
              </FlowItem>
              <FlowItem index={3} className="flex flex-col xl:col-span-5">
                <WeekBars
                  domain="food"
                  className="flex-1"
                  values={data.week.map((day) => ({
                    date: day.date,
                    value: day.calories,
                  }))}
                  goal={data.summary.food.calorieGoalKcal}
                  format={(v) => `${formatNumber(Math.round(v))} kcal`}
                />
              </FlowItem>
            </div>
            {hasFavorites ? (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_25rem]">
                <div className="space-y-4">
                  {actions}
                  {mealsSection}
                </div>
                <FlowItem index={4} className="xl:sticky xl:top-7">
                  <Favorites favorites={favorites} />
                </FlowItem>
              </div>
            ) : (
              <div className="space-y-4">
                {actions}
                {mealsSection}
              </div>
            )}
          </div>
        );
      }}
    </Screen>
  );
}
