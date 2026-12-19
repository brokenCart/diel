"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  displayVolumeValue,
  formatDuration,
  formatNumber,
  formatVolume,
  volumeUnit,
} from "@/lib/health/units";
import type { DashboardResponseDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDay } from "@/components/day/day-provider";
import { dayEntries, formatTime } from "@/components/day/entries";
import { EntryList } from "@/components/day/entry-list";
import { Screen } from "@/components/day/screen";
import { MacroRing, macroStats } from "@/components/food/macros";
import { useLog } from "@/components/log/log-provider";
import { useQuickLog } from "@/components/log/use-quick-log";
import { NightSky, SleepSpan } from "@/components/sleep/night";
import { Figure, withSmallUnits } from "@/components/ui/figure";
import {
  CaretRight,
  DOMAIN_ORDER,
  DOMAINS,
  Fire,
  Plus,
  type Domain,
} from "@/components/ui/icons";
import { FlowItem, VesselTransition } from "@/components/ui/motion";
import { domainRings, ratioOf, Rings } from "@/components/ui/rings";
import { Tank } from "@/components/water/tank";

function DayRings({ data }: { data: DashboardResponseDto }) {
  const { unitSystem } = useDay();
  const { water, food, exercise, sleep } = data.summary;

  const formatVolValue = (v: number) =>
    formatNumber(
      unitSystem === "imperial" ? Math.round(v * 10) / 10 : Math.round(v)
    );
  const figures: Record<
    Domain,
    { value: number; goal: string; format: (v: number) => string; ratio: number }
  > = {
    water: {
      value: displayVolumeValue(water.effectiveMl, unitSystem),
      format: formatVolValue,
      goal: formatVolume(water.effectiveGoalMl, unitSystem),
      ratio: ratioOf(water.effectiveMl, water.effectiveGoalMl),
    },
    food: {
      value: food.totalCalories,
      format: (v) => formatNumber(Math.round(v)),
      goal: `${formatNumber(food.calorieGoalKcal)} kcal`,
      ratio: ratioOf(food.totalCalories, food.calorieGoalKcal),
    },
    exercise: {
      value: exercise.totalMinutes,
      format: formatDuration,
      goal: formatDuration(exercise.goalMinutes),
      ratio: ratioOf(exercise.totalMinutes, exercise.goalMinutes),
    },
    sleep: {
      value: sleep.mainSleepMinutes,
      format: formatDuration,
      goal: formatDuration(sleep.goalMinutes),
      ratio: ratioOf(sleep.mainSleepMinutes, sleep.goalMinutes),
    },
  };

  return (
    <section
      aria-label="Progress"
      className="grid grid-cols-[clamp(8.5rem,38vw,10.75rem)_minmax(0,1fr)] items-center gap-4 rounded-card bg-surface p-4 min-[390px]:gap-5 min-[390px]:p-5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-8 sm:p-7 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[10rem_minmax(0,1fr)] xl:gap-8 xl:p-6 2xl:grid-cols-[11rem_minmax(0,1fr)] 2xl:gap-10 2xl:px-8 max-[359px]:grid-cols-1 max-[359px]:justify-items-center"
    >
      <Rings
        size={200}
        stroke={17}
        gap={3}
        animate
        className="w-full max-w-56 max-[359px]:max-w-36"
        rings={domainRings({
          water: figures.water.ratio,
          food: figures.food.ratio,
          exercise: figures.exercise.ratio,
          sleep: figures.sleep.ratio,
        })}
      />
      <ul className="grid w-full gap-y-1.5 max-[359px]:grid-cols-2 max-[359px]:gap-x-4 max-[359px]:gap-y-2.5 sm:gap-y-4 lg:grid-cols-2 lg:gap-x-6 lg:gap-y-6 xl:grid-cols-4 xl:gap-x-5 xl:gap-y-0 2xl:gap-x-8">
        {DOMAIN_ORDER.map((domain) => {
          const figure = figures[domain];
          return (
            <li key={domain} className="min-w-0">
              <Link
                href={DOMAINS[domain].href}
                className="block rounded-lg py-0.5 transition duration-150 ease-ios hover:opacity-80 active:scale-[var(--motion-scale-press)]"
              >
                <span className="block text-foot font-semibold max-sm:leading-tight sm:text-sub">
                  {DOMAINS[domain].label}
                </span>
                <span className="flex flex-wrap items-baseline gap-x-1 max-sm:mt-0.5 xl:block">
                  <span
                    className={cn(
                      "text-title font-bold max-sm:leading-tight sm:text-figure 2xl:text-large xl:whitespace-nowrap",
                      DOMAINS[domain].text
                    )}
                  >
                    <Figure value={figure.value} format={figure.format} />
                  </span>
                  <span className="whitespace-nowrap text-foot font-medium tabular-nums text-secondary sm:text-sub xl:mt-0.5 xl:block xl:text-foot">
                    / {figure.goal}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Tile title that makes the whole tile a link. Put other controls above it with z-10. */
function TileLink({
  domain,
  children,
  className,
}: {
  domain: Domain;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <h2 className={cn("text-headline font-semibold", className)}>
      <Link
        href={DOMAINS[domain].href}
        className={cn(
          "group flex items-center justify-between gap-2 outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:-outline-offset-2",
          domain === "water"
            ? "focus-visible:after:outline-sky-950 dark:focus-visible:after:outline-white"
            : "focus-visible:after:outline-water"
        )}
      >
        {children ?? DOMAINS[domain].label}
        <CaretRight
          weight="bold"
          className="size-4 opacity-60 transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </h2>
  );
}

function FoodTile({ data }: { data: DashboardResponseDto }) {
  const { food } = data.summary;
  const left = food.calorieGoalKcal - food.totalCalories;
  return (
    <VesselTransition name="vessel-food">
      <section className="card-interactive relative col-span-2 flex h-full flex-col justify-between gap-4 rounded-card bg-surface p-4 min-[390px]:p-5 sm:gap-5 lg:col-span-7">
        <TileLink domain="food" />
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[2.75rem] font-bold leading-none tracking-[-0.04em] min-[360px]:text-[3.25rem]">
              <Figure
                value={Math.abs(left)}
                format={(v) => formatNumber(Math.round(v))}
              />
            </p>
            <p className="mt-1 text-sub font-medium text-secondary">
              {left < 0 ? "Calories over" : "Calories left"}
            </p>
          </div>
          <Rings
            size={96}
            stroke={10}
            animate
            className="w-20 min-[360px]:w-24"
            rings={domainRings({
              water: 0,
              food: ratioOf(food.totalCalories, food.calorieGoalKcal),
              exercise: 0,
              sleep: 0,
            }).filter((ring) => ring.id === "food")}
          >
            <Fire
              weight="fill"
              className="size-7 text-food min-[360px]:size-8"
              aria-hidden="true"
            />
          </Rings>
        </div>
        <ul className="flex justify-between gap-1.5 min-[390px]:gap-2 sm:pr-4 lg:pr-0">
          {macroStats(food).map((macro) => (
            <li key={macro.id} className="flex min-w-0 items-center gap-1.5 2xl:gap-2">
              <MacroRing
                macro={macro}
                className="w-6 max-[359px]:hidden min-[375px]:w-7 min-[390px]:w-8 xl:w-7 2xl:w-8"
              />
              <span className="min-w-0">
                <span className="block text-sub font-bold tabular-nums min-[375px]:text-headline">
                  {macro.amount}
                </span>
                <span className="block whitespace-nowrap text-cap font-medium text-secondary">
                  {macro.caption}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </VesselTransition>
  );
}

function WaterTile({ data }: { data: DashboardResponseDto }) {
  const { unitSystem } = useDay();
  const { busy, logPreset } = useQuickLog();
  const { water } = data.summary;
  return (
    <VesselTransition name="vessel-water">
      <Tank
        ratio={ratioOf(water.effectiveMl, water.effectiveGoalMl)}
        className="card-interactive flex h-full min-h-56 flex-col p-4 min-[390px]:p-5 sm:min-h-60 lg:col-span-5"
      >
        <TileLink domain="water" />
        <p className="mt-2 text-[1.5rem] font-bold leading-[1.85rem] tracking-[-0.028em] min-[375px]:text-figure min-[375px]:leading-8">
          <Figure
            value={displayVolumeValue(water.effectiveMl, unitSystem)}
            format={(v) =>
              formatNumber(
                unitSystem === "imperial" ? Math.round(v * 10) / 10 : Math.round(v)
              )
            }
          />
        </p>
        <p className="text-foot font-medium tabular-nums">
          of {formatVolume(water.effectiveGoalMl, unitSystem)}
        </p>
        <div className="mt-auto grid grid-cols-1 gap-2 2xl:grid-cols-2">
          {data.presets.slice(0, 2).map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={busy}
              onClick={() => logPreset(preset)}
              aria-label={`Log ${preset.label}, ${formatVolume(preset.amountMl, unitSystem)}`}
              className="relative z-10 flex h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white px-2.5 text-foot font-semibold tabular-nums text-sky-950 transition duration-150 ease-ios hover:opacity-90 focus-visible:outline-sky-950 dark:focus-visible:outline-white active:scale-[var(--motion-scale-press)] disabled:opacity-50 min-[375px]:text-sub"
            >
              <Plus weight="bold" className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">
                {formatNumber(displayVolumeValue(preset.amountMl, unitSystem))}{" "}
                {volumeUnit(unitSystem)}
              </span>
            </button>
          ))}
        </div>
      </Tank>
    </VesselTransition>
  );
}

function SleepTile({ data }: { data: DashboardResponseDto }) {
  const { openLog } = useLog();
  const { sleep } = data.summary;
  const night = sleep.logs.find((log) => !log.isNap) ?? sleep.logs[0];
  return (
    <VesselTransition name="vessel-sleep">
      <NightSky className="card-interactive flex h-full min-h-56 flex-col p-4 min-[390px]:p-5 sm:min-h-60 lg:col-span-5">
        <TileLink domain="sleep" />
        {night ? (
          <>
            <p className="mt-2 text-[1.5rem] font-bold leading-[1.85rem] tracking-[-0.028em] min-[375px]:text-figure min-[375px]:leading-8">
              <Figure
                value={sleep.mainSleepMinutes || sleep.napMinutes}
                format={formatDuration}
              />
            </p>
            <p className="text-foot font-medium text-indigo-100">
              {night.isNap ? "Nap" : `Woke ${formatTime(night.wakeTime)}`}
            </p>
            <div className="mt-auto">
              <SleepSpan log={night} compact />
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sub font-medium text-indigo-100">Not logged</p>
            <button
              type="button"
              onClick={() => openLog("sleep")}
              className="relative z-10 mt-auto flex h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-foot font-semibold text-indigo-950 transition duration-150 ease-ios hover:opacity-90 active:scale-[var(--motion-scale-press)] min-[375px]:text-sub"
            >
              <Plus weight="bold" className="size-3.5 shrink-0" aria-hidden="true" />
              Log sleep
            </button>
          </>
        )}
      </NightSky>
    </VesselTransition>
  );
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function ExerciseTile({ data }: { data: DashboardResponseDto }) {
  const { exercise } = data.summary;
  const max = Math.max(
    data.preferences.exerciseGoalMinutes,
    ...data.week.map((day) => day.exerciseMinutes)
  );
  const weekMinutes = data.week.reduce((sum, day) => sum + day.exerciseMinutes, 0);
  return (
    <VesselTransition name="vessel-exercise">
      <section className="card-interactive relative col-span-2 flex h-full flex-col gap-4 rounded-card bg-surface p-4 min-[390px]:p-5 lg:col-span-7">
        <TileLink domain="exercise" />
        <div className="grid flex-1 grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-4 sm:gap-10">
          <dl className="flex flex-col justify-between gap-3">
            <div className="flex flex-col-reverse">
              <dt className="text-foot font-medium text-secondary">
                {exercise.totalCaloriesBurned > 0
                  ? `${formatNumber(exercise.totalCaloriesBurned)} kcal burned`
                  : "Active time"}
              </dt>
              <dd className="text-[1.5rem] font-bold leading-[1.85rem] tracking-[-0.028em] text-exercise min-[375px]:text-figure min-[375px]:leading-8">
                <Figure value={exercise.totalMinutes} format={formatDuration} />
              </dd>
            </div>
            <div className="flex flex-col-reverse">
              <dt className="text-foot font-medium text-secondary">This week</dt>
              <dd className="text-title font-bold tabular-nums">
                {withSmallUnits(formatDuration(weekMinutes))}
              </dd>
            </div>
          </dl>
          <div aria-hidden="true" className="flex min-h-28 flex-col gap-2">
            <div className="grid flex-1 grid-cols-7 items-end gap-1.5 sm:gap-2">
              {data.week.map((day, index) => {
                const pct =
                  day.exerciseMinutes === 0
                    ? 5
                    : Math.max(
                        5,
                        Math.min(100, (day.exerciseMinutes / Math.max(1, max)) * 100)
                      );
                return (
                  <span
                    key={day.date}
                    className={cn(
                      "bar-clip h-full w-full",
                      day.exerciseMinutes === 0
                        ? "bg-fill"
                        : day.date === data.date
                          ? "bg-orange-500"
                          : "bg-orange-500/35"
                    )}
                    style={
                      {
                        "--bar-inset": `${(100 - pct).toFixed(2)}%`,
                        "--bar-radius": "0.375rem",
                        animationDelay: `calc(${index} * var(--motion-stagger))`,
                      } as CSSProperties
                    }
                  />
                );
              })}
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-cap font-semibold text-secondary sm:gap-2">
              {data.week.map((day, index) => (
                <span
                  key={day.date}
                  className={day.date === data.date ? "text-label" : ""}
                >
                  {WEEKDAYS[index]}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </VesselTransition>
  );
}

export function TodayScreen() {
  const { unitSystem } = useDay();
  const { openLog } = useLog();
  return (
    <Screen>
      {(data) => (
        <div className="space-y-3 lg:space-y-4">
          <FlowItem index={1}>
            <DayRings data={data} />
          </FlowItem>
          <div className="grid grid-cols-1 items-start gap-x-4 gap-y-6 xl:grid-cols-[minmax(0,1fr)_20.5rem] xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_24rem]">
            <FlowItem index={2} className="grid grid-cols-2 gap-3 lg:grid-cols-12 lg:gap-4">
              <FoodTile data={data} />
              <WaterTile data={data} />
              <SleepTile data={data} />
              <ExerciseTile data={data} />
            </FlowItem>
            <FlowItem index={3} className="xl:sticky xl:top-7">
              <EntryList
                title="Logged"
                entries={dayEntries(data, unitSystem)}
                emptyText="Nothing logged"
                addLabel="Log"
                onAdd={() => openLog("menu")}
                onEdit={(entry) => {
                  if (entry.domain === "water") {
                    const log = data.summary.water.logs.find((item) => item.id === entry.id);
                    if (log) openLog("water", { waterLog: log });
                  } else if (entry.domain === "food") {
                    const log = data.summary.food.logs.find((item) => item.id === entry.id);
                    if (log) openLog("food", { foodLog: log });
                  } else if (entry.domain === "exercise") {
                    const log = data.summary.exercise.logs.find((item) => item.id === entry.id);
                    if (log) openLog("exercise", { exerciseLog: log });
                  } else {
                    const log = data.summary.sleep.logs.find((item) => item.id === entry.id);
                    if (log) openLog("sleep", { sleepLog: log });
                  }
                }}
              />
            </FlowItem>
          </div>
        </div>
      )}
    </Screen>
  );
}
