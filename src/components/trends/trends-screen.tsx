"use client";

import { liveQuery } from "dexie";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { formatReadableDate } from "@/lib/health/dates";
import { readAnalytics } from "@/lib/offline/analytics";
import type { SyncFailure } from "@/lib/offline/sync";
import {
  formatDuration,
  formatNumber,
  formatVolume,
  formatWeight,
} from "@/lib/health/units";
import type { AnalyticsRange, AnalyticsResponseDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { Avatar } from "@/components/day/screen-header";
import { ErrorNote } from "@/components/ui/alert";
import { withSmallUnits } from "@/components/ui/figure";
import { Segmented } from "@/components/ui/form";
import { DOMAINS, IconTile } from "@/components/ui/icons";
import { Collapsible, FlowItem, PageTransition, SlidingIndicator } from "@/components/ui/motion";
import { cn } from "@/lib/utils";
import { AiCoachSection } from "./ai-coach-section";
import { CorrelationChart } from "./correlation-chart";
import { TrendChart } from "./trend-chart";

const RANGE_OPTIONS: { value: AnalyticsRange; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

function DeltaBadge({ delta }: { delta: number | null }) {
  if (delta === null || delta === 0) return null;
  const positive = delta > 0;
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-cap font-semibold tabular-nums",
        positive
          ? "bg-emerald-500/15 text-food"
          : "bg-orange-500/15 text-exercise"
      )}
    >
      {positive ? `+${delta}%` : `${delta}%`}
    </span>
  );
}

const LOAD_ERRORS: Record<SyncFailure, string> = {
  offline: "Could not load trends. Check your connection.",
  "signed-out": "You are signed out. Sign in to load trends.",
  server: "Could not load trends",
};

export function TrendsScreen() {
  const { user, dateStr, todayStr, unitSystem, offlineDb, sync } = useDay();
  const { flush } = sync;
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [data, setData] = useState<AnalyticsResponseDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedBars, setSelectedBars] = useState<Record<string, number | null>>(
    {}
  );
  const [exerciseMetric, setExerciseMetric] = useState<"minutes" | "volume">(
    "minutes"
  );

  const anchorDate = dateStr <= todayStr ? dateStr : todayStr;

  useEffect(() => {
    const tzOffset = new Date().getTimezoneOffset();
    if (offlineDb) {
      const subscription = liveQuery(() =>
        readAnalytics(offlineDb, range, anchorDate, tzOffset)
      ).subscribe({
        next: (next) => {
          if (next) {
            setData(next);
            setError(null);
          }
        },
        error: () => {
          setError("Could not load trends");
        },
      });
      return () => subscription.unsubscribe();
    }

    let active = true;
    void (async () => {
      try {
        await flush().catch(() => undefined);
        const res = await fetch(
          `/api/analytics?range=${range}&date=${encodeURIComponent(
            anchorDate
          )}&tzOffset=${tzOffset}`,
          { cache: "no-store" }
        ).catch(() => {
          throw new Error("Could not load trends. Check your connection.");
        });
        const body = (await res.json().catch(() => ({}))) as Partial<
          AnalyticsResponseDto & { error?: string }
        >;
        if (!res.ok) {
          throw new Error(body.error || "Could not load trends");
        }
        if (active) {
          setData(body as AnalyticsResponseDto);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load trends"
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [offlineDb, range, anchorDate, reloadKey, flush]);

  const displayedError =
    error ??
    (offlineDb && !data && sync.status !== "syncing" && sync.status !== "synced"
      ? LOAD_ERRORS[sync.status]
      : null);
  if (displayedError && displayedError !== lastError) {
    setLastError(displayedError);
  }
  const signedOut = !data && sync.status === "signed-out";

  const subtitle = data
    ? `${formatReadableDate(data.startDate)} to ${formatReadableDate(data.endDate)}`
    : "";

  const activeExerciseMetric =
    data && data.summary.exercise.totalVolumeKg > 0 ? exerciseMetric : "minutes";

  const macroAvgTotal = data
    ? data.summary.food.avgProteinG +
      data.summary.food.avgCarbsG +
      data.summary.food.avgFatG
    : 0;
  const switching =
    data !== null &&
    (data.range !== range || data.endDate !== anchorDate) &&
    displayedError === null;

  return (
    <PageTransition>
      <div className="space-y-5">
        <header
          className="flow-item grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[minmax(0,1fr)_auto]"
          style={{ "--flow-index": 0 } as CSSProperties}
        >
          <div className="min-w-0">
            <h1 className="truncate text-large font-bold">Trends</h1>
            <p className="min-h-5 truncate text-sub font-medium text-secondary">
              {subtitle}
            </p>
          </div>
          <Link
            href="/settings"
            aria-label="Settings"
            className="rounded-full transition duration-150 ease-ios active:scale-95 md:hidden"
          >
            <Avatar name={user.name || user.email} />
          </Link>
          <div className="col-span-2 sm:col-span-1 sm:w-72">
            <Segmented
              ariaLabel="Time range"
              options={RANGE_OPTIONS}
              value={range}
              onChange={(next) => {
                setRange(next);
                setSelectedBars({});
              }}
            />
          </div>
        </header>

        <Collapsible open={Boolean(displayedError)}>
          {lastError ? (
            <ErrorNote
              onRetry={
                signedOut
                  ? undefined
                  : () => {
                      setError(null);
                      setReloadKey((k) => k + 1);
                      if (offlineDb) void sync.sync();
                    }
              }
              action={
                signedOut ? (
                  <a
                    href="/login"
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-destructive px-4 text-sub font-semibold text-inverse transition duration-150 ease-ios hover:opacity-90 active:scale-[var(--motion-scale-press)]"
                  >
                    Sign in
                  </a>
                ) : undefined
              }
            >
              {lastError}
            </ErrorNote>
          ) : null}
        </Collapsible>

        {!data && !displayedError ? (
          <div aria-busy="true" aria-label="Loading trends" className="space-y-6">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:gap-5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-card bg-fill"
                />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 xl:gap-5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-card bg-fill"
                />
              ))}
            </div>
          </div>
        ) : data ? (
          <div
            className={cn(
              "space-y-6 transition-opacity duration-200 ease-ios",
              switching ? "opacity-55" : "opacity-100"
            )}
          >
          <section aria-label="Daily averages" className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:gap-5">
            {/* Water Trend */}
            <article
              className="flow-item flex flex-col justify-between gap-4 rounded-card bg-surface p-5"
              style={{ "--flow-index": 2 } as CSSProperties}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <IconTile domain="water" />
                  <div>
                    <h2 className="text-headline font-semibold">
                      {DOMAINS.water.label}
                    </h2>
                    <p className="text-foot text-secondary">
                      {data.summary.water.goalMetDays} of{" "}
                      {data.summary.water.totalDays} days met ({data.summary.water.goalHitRate}%)
                    </p>
                  </div>
                </div>
                <DeltaBadge delta={data.summary.water.trendDeltaPct} />
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <p className="text-figure font-bold tabular-nums text-water">
                  {data.summary.water.loggedDays > 0
                    ? withSmallUnits(
                        formatVolume(data.summary.water.average, unitSystem)
                      )
                    : "No data"}
                </p>
                <p className="text-foot font-medium tabular-nums text-secondary">
                  Goal {formatVolume(data.summary.water.goal, unitSystem)}
                </p>
              </div>

              <TrendChart
                domain="water"
                ariaLabel="Water intake trend"
                values={data.days.map((d) => ({
                  date: d.date,
                  value: d.waterMl,
                }))}
                goal={data.summary.water.goal}
                format={(v) => formatVolume(v, unitSystem)}
                selectedIndex={selectedBars.water ?? null}
                onSelect={(idx) =>
                  setSelectedBars((prev) => ({ ...prev, water: idx }))
                }
              />
            </article>

            {/* Food Trend */}
            <article
              className="flow-item flex flex-col justify-between gap-4 rounded-card bg-surface p-5"
              style={{ "--flow-index": 3 } as CSSProperties}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <IconTile domain="food" />
                  <div>
                    <h2 className="text-headline font-semibold">
                      {DOMAINS.food.label}
                    </h2>
                    <p className="text-foot text-secondary">
                      {data.summary.food.goalMetDays} of{" "}
                      {data.summary.food.totalDays} days met ({data.summary.food.goalHitRate}%)
                    </p>
                  </div>
                </div>
                <DeltaBadge delta={data.summary.food.trendDeltaPct} />
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <p className="text-figure font-bold tabular-nums text-food">
                  {data.summary.food.loggedDays > 0
                    ? withSmallUnits(
                        `${formatNumber(Math.round(data.summary.food.average))} kcal`
                      )
                    : "No data"}
                </p>
                <p className="text-foot font-medium tabular-nums text-secondary">
                  Goal {formatNumber(data.summary.food.goal)} kcal
                </p>
              </div>

              <TrendChart
                domain="food"
                ariaLabel="Calorie intake trend"
                values={data.days.map((d) => ({
                  date: d.date,
                  value: d.calories,
                }))}
                goal={data.summary.food.goal}
                format={(v) => `${formatNumber(Math.round(v))} kcal`}
                selectedIndex={selectedBars.food ?? null}
                onSelect={(idx) =>
                  setSelectedBars((prev) => ({ ...prev, food: idx }))
                }
              />

              <div className="space-y-2 pt-1">
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-fill">
                  {macroAvgTotal > 0 ? (
                    <>
                      <span
                        className="h-full origin-left bg-rose-500 animate-bar-x"
                        style={{
                          flexGrow: data.summary.food.avgProteinG,
                        }}
                      />
                      <span
                        className="h-full origin-left bg-amber-500 animate-bar-x"
                        style={{
                          flexGrow: data.summary.food.avgCarbsG,
                        }}
                      />
                      <span
                        className="h-full origin-left bg-teal-500 animate-bar-x"
                        style={{
                          flexGrow: data.summary.food.avgFatG,
                        }}
                      />
                    </>
                  ) : null}
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-cap font-semibold tabular-nums text-secondary">
                  <span className="text-protein">
                    P {data.summary.food.avgProteinG}g
                  </span>
                  <span className="text-carbs">
                    C {data.summary.food.avgCarbsG}g
                  </span>
                  <span className="text-fat">
                    F {data.summary.food.avgFatG}g
                  </span>
                  <span>Fiber {data.summary.food.avgFiberG}g</span>
                </div>
              </div>
            </article>

            {/* Exercise Trend */}
            <article
              className="flow-item flex flex-col justify-between gap-4 rounded-card bg-surface p-5"
              style={{ "--flow-index": 4 } as CSSProperties}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <IconTile domain="exercise" />
                  <div>
                    <h2 className="text-headline font-semibold">
                      {DOMAINS.exercise.label}
                    </h2>
                    <p className="text-foot text-secondary">
                      {data.summary.exercise.totalWorkouts}{" "}
                      {data.summary.exercise.totalWorkouts === 1
                        ? "workout"
                        : "workouts"}
                      {data.summary.exercise.totalPrs > 0
                        ? ` · ${data.summary.exercise.totalPrs} ${
                            data.summary.exercise.totalPrs === 1 ? "PR" : "PRs"
                          }`
                        : ""}
                    </p>
                  </div>
                </div>
                {data.summary.exercise.totalVolumeKg > 0 ? (
                  <div
                    role="radiogroup"
                    aria-label="Exercise metric"
                    className="relative grid grid-cols-2 rounded-full bg-fill p-0.5"
                  >
                    <SlidingIndicator
                      count={2}
                      index={activeExerciseMetric === "minutes" ? 0 : 1}
                      insetClassName="inset-y-0.5 left-0.5"
                      paddingRem={0.125}
                      className="rounded-full bg-thumb shadow-[0_1px_4px_rgba(0,0,0,0.1)]"
                    />
                    {(["minutes", "volume"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={activeExerciseMetric === mode}
                        onClick={() => {
                          setExerciseMetric(mode);
                          setSelectedBars((prev) => ({ ...prev, exercise: null }));
                        }}
                        className={cn(
                          "relative z-10 rounded-full px-2.5 py-1 text-cap font-semibold transition-colors duration-150",
                          activeExerciseMetric === mode
                            ? "text-label"
                            : "text-secondary hover:text-label"
                        )}
                      >
                        {mode === "minutes" ? "Time" : "Volume"}
                      </button>
                    ))}
                  </div>
                ) : (
                  <DeltaBadge delta={data.summary.exercise.trendDeltaPct} />
                )}
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <p className="text-figure font-bold tabular-nums text-exercise">
                  {activeExerciseMetric === "volume"
                    ? withSmallUnits(
                        formatWeight(
                          data.summary.exercise.totalVolumeKg,
                          unitSystem
                        )
                      )
                    : data.summary.exercise.loggedDays > 0
                      ? withSmallUnits(
                          formatDuration(data.summary.exercise.average)
                        )
                      : "No data"}
                </p>
                <p className="text-foot font-medium tabular-nums text-secondary">
                  {activeExerciseMetric === "volume"
                    ? "Total volume"
                    : `Goal ${formatDuration(data.summary.exercise.goal)}`}
                </p>
              </div>

              <TrendChart
                domain="exercise"
                ariaLabel={
                  activeExerciseMetric === "volume"
                    ? "Workout volume trend"
                    : "Active time trend"
                }
                values={data.days.map((d) => ({
                  date: d.date,
                  value:
                    activeExerciseMetric === "volume"
                      ? d.workoutVolumeKg
                      : d.exerciseMinutes,
                }))}
                goal={
                  activeExerciseMetric === "volume"
                    ? 0
                    : data.summary.exercise.goal
                }
                format={(v) =>
                  activeExerciseMetric === "volume"
                    ? formatWeight(v, unitSystem)
                    : formatDuration(v)
                }
                selectedIndex={selectedBars.exercise ?? null}
                onSelect={(idx) =>
                  setSelectedBars((prev) => ({ ...prev, exercise: idx }))
                }
              />
            </article>

            {/* Sleep Trend */}
            <article
              className="flow-item flex flex-col justify-between gap-4 rounded-card bg-surface p-5"
              style={{ "--flow-index": 5 } as CSSProperties}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <IconTile domain="sleep" />
                  <div>
                    <h2 className="text-headline font-semibold">
                      {DOMAINS.sleep.label}
                    </h2>
                    <p className="text-foot text-secondary">
                      {data.summary.sleep.goalMetDays} of{" "}
                      {data.summary.sleep.totalDays} nights met
                      {data.summary.sleep.avgQuality !== null
                        ? ` · ${data.summary.sleep.avgQuality}/5 quality`
                        : ""}
                    </p>
                  </div>
                </div>
                <DeltaBadge delta={data.summary.sleep.trendDeltaPct} />
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <p className="text-figure font-bold tabular-nums text-sleep">
                  {data.summary.sleep.loggedDays > 0
                    ? withSmallUnits(formatDuration(data.summary.sleep.average))
                    : "No data"}
                </p>
                <p className="text-foot font-medium tabular-nums text-secondary">
                  Goal {formatDuration(data.summary.sleep.goal)}
                </p>
              </div>

              <TrendChart
                domain="sleep"
                ariaLabel="Sleep duration trend"
                values={data.days.map((d) => ({
                  date: d.date,
                  value: d.sleepMinutes,
                }))}
                goal={data.summary.sleep.goal}
                format={formatDuration}
                selectedIndex={selectedBars.sleep ?? null}
                onSelect={(idx) =>
                  setSelectedBars((prev) => ({ ...prev, sleep: idx }))
                }
              />
            </article>
          </section>

          <FlowItem index={5}>
            <section aria-label="Cross-domain connections">
              <h2 className="mb-3 px-1 text-title font-bold">Connections</h2>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 xl:gap-5">
                {data.correlations.map((insight) => (
                  <CorrelationChart
                    key={insight.id}
                    insight={insight}
                    unitSystem={unitSystem}
                  />
                ))}
              </div>
            </section>
          </FlowItem>
          </div>
        ) : null}

        <FlowItem index={6}>
          <AiCoachSection anchorDate={anchorDate} />
        </FlowItem>
      </div>
    </PageTransition>
  );
}
