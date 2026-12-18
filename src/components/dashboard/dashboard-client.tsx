"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Droplets,
  Flame,
  Moon,
  Plus,
  Utensils,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DateNavigator } from "@/components/ui/date-navigator";
import { ProgressRing } from "@/components/ui/progress-ring";
import { getTodayDateStr } from "@/lib/health/dates";
import { formatDuration, formatVolume } from "@/lib/health/units";
import type { DashboardResponseDto, WaterPresetDto } from "@/lib/types";

function buildIsoForDate(dateStr: string): string {
  const todayStr = getTodayDateStr(new Date().getTimezoneOffset());
  if (dateStr === todayStr) {
    return new Date().toISOString();
  }
  const now = new Date();
  const [y, m, d] = dateStr.split("-").map(Number);
  const local = new Date(
    y,
    m - 1,
    d,
    now.getHours(),
    now.getMinutes(),
    now.getSeconds()
  );
  return local.toISOString();
}

export function DashboardClient() {
  const [dateStr, setDateStr] = useState(() =>
    getTodayDateStr(typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0)
  );
  const [data, setData] = useState<DashboardResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickAddingId, setQuickAddingId] = useState<string | null>(null);

  const loadDashboard = useCallback(async (targetDate: string) => {
    try {
      const tzOffset = new Date().getTimezoneOffset();
      const res = await fetch(
        `/api/dashboard?date=${encodeURIComponent(targetDate)}&tzOffset=${tzOffset}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load dashboard");
      }
      const json: DashboardResponseDto = await res.json();
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const tzOffset = new Date().getTimezoneOffset();
    fetch(
      `/api/dashboard?date=${encodeURIComponent(dateStr)}&tzOffset=${tzOffset}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Failed to load dashboard");
        }
        return res.json() as Promise<DashboardResponseDto>;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dateStr]);

  function handleDateChange(nextDate: string) {
    setLoading(true);
    setDateStr(nextDate);
  }

  async function handleQuickWater(preset: WaterPresetDto) {
    setQuickAddingId(preset.id);
    try {
      const res = await fetch("/api/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMl: preset.amountMl,
          beverageType: preset.beverageType,
          loggedAt: buildIsoForDate(dateStr),
        }),
      });
      if (res.ok) {
        await loadDashboard(dateStr);
      }
    } finally {
      setQuickAddingId(null);
    }
  }

  const unitSystem = data?.preferences.unitSystem ?? "metric";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daily Summary</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Water, food, exercise, and sleep
          </p>
        </div>
        <DateNavigator dateStr={dateStr} onChange={handleDateChange} />
      </div>

      {error ? (
        <Card className="border-red-200 bg-red-50 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </Card>
      ) : null}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="h-52 animate-pulse bg-zinc-100/70 dark:bg-zinc-900/70">
              <div />
            </Card>
          ))}
        </div>
      ) : data ? (
        <>
          {/* Streaks strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Water Streak</div>
                <div className="text-lg font-bold">{data.streaks.water}d</div>
              </div>
              <Flame className="h-5 w-5 text-sky-500" />
            </Card>
            <Card className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Food Streak</div>
                <div className="text-lg font-bold">{data.streaks.food}d</div>
              </div>
              <Flame className="h-5 w-5 text-emerald-500" />
            </Card>
            <Card className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Exercise Streak</div>
                <div className="text-lg font-bold">{data.streaks.exercise}d</div>
              </div>
              <Flame className="h-5 w-5 text-orange-500" />
            </Card>
            <Card className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Sleep Streak</div>
                <div className="text-lg font-bold">{data.streaks.sleep}d</div>
              </div>
              <Flame className="h-5 w-5 text-indigo-500" />
            </Card>
          </div>

          {/* 4 Domain Cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Water Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Droplets className="h-5 w-5 text-sky-500" />
                  <CardTitle>Water Intake</CardTitle>
                </div>
                <Link
                  href="/water"
                  className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
                >
                  Details →
                </Link>
              </CardHeader>

              <div className="flex items-center gap-5">
                <ProgressRing
                  value={data.summary.water.effectiveMl}
                  max={data.summary.water.effectiveGoalMl}
                  colorClass="text-sky-500"
                >
                  <span className="text-base font-bold">
                    {Math.round(
                      (data.summary.water.effectiveMl /
                        Math.max(1, data.summary.water.effectiveGoalMl)) *
                        100
                    )}
                    %
                  </span>
                </ProgressRing>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-xl font-bold">
                    {formatVolume(data.summary.water.effectiveMl, unitSystem)}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Goal: {formatVolume(data.summary.water.effectiveGoalMl, unitSystem)}
                    {data.summary.water.exerciseBonusMl > 0
                      ? ` (includes +${formatVolume(
                          data.summary.water.exerciseBonusMl,
                          unitSystem
                        )} exercise bonus)`
                      : ""}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {data.presets.slice(0, 3).map((preset) => (
                      <Button
                        key={preset.id}
                        size="sm"
                        variant="secondary"
                        disabled={quickAddingId === preset.id}
                        onClick={() => handleQuickWater(preset)}
                        className="h-7 px-2.5 text-xs"
                      >
                        <Plus className="h-3 w-3 text-sky-500" />
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            {/* Food Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Utensils className="h-5 w-5 text-emerald-500" />
                  <CardTitle>Nutrition</CardTitle>
                </div>
                <Link
                  href="/food"
                  className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Log meal →
                </Link>
              </CardHeader>

              <div className="flex items-center gap-5">
                <ProgressRing
                  value={data.summary.food.totalCalories}
                  max={data.summary.food.calorieGoalKcal}
                  colorClass="text-emerald-500"
                >
                  <span className="text-sm font-bold">
                    {data.summary.food.totalCalories}
                  </span>
                  <span className="text-[10px] text-zinc-500">kcal</span>
                </ProgressRing>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Target: {data.summary.food.calorieGoalKcal} kcal •{" "}
                    {data.summary.food.logs.length} meals
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-800/60">
                      <div className="text-zinc-500 dark:text-zinc-400">Protein</div>
                      <div className="font-semibold">
                        {data.summary.food.proteinG}g
                      </div>
                    </div>
                    <div className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-800/60">
                      <div className="text-zinc-500 dark:text-zinc-400">Carbs</div>
                      <div className="font-semibold">{data.summary.food.carbsG}g</div>
                    </div>
                    <div className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-800/60">
                      <div className="text-zinc-500 dark:text-zinc-400">Fat</div>
                      <div className="font-semibold">{data.summary.food.fatG}g</div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Exercise Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-orange-500" />
                  <CardTitle>Exercise</CardTitle>
                </div>
                <Link
                  href="/exercise"
                  className="text-xs font-medium text-orange-600 hover:underline dark:text-orange-400"
                >
                  Log workout →
                </Link>
              </CardHeader>

              <div className="flex items-center gap-5">
                <ProgressRing
                  value={data.summary.exercise.totalMinutes}
                  max={data.summary.exercise.goalMinutes}
                  colorClass="text-orange-500"
                >
                  <span className="text-base font-bold">
                    {data.summary.exercise.totalMinutes}m
                  </span>
                </ProgressRing>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-xl font-bold">
                    {formatDuration(data.summary.exercise.totalMinutes)}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Goal: {formatDuration(data.summary.exercise.goalMinutes)} •{" "}
                    {data.summary.exercise.sessionCount} sessions
                  </div>
                  <div className="text-xs font-medium text-orange-600 dark:text-orange-400">
                    {data.summary.exercise.totalCaloriesBurned} kcal burned
                  </div>
                </div>
              </div>
            </Card>

            {/* Sleep Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Moon className="h-5 w-5 text-indigo-500" />
                  <CardTitle>Sleep</CardTitle>
                </div>
                <Link
                  href="/sleep"
                  className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Log sleep →
                </Link>
              </CardHeader>

              <div className="flex items-center gap-5">
                <ProgressRing
                  value={data.summary.sleep.mainSleepMinutes}
                  max={data.summary.sleep.goalMinutes}
                  colorClass="text-indigo-500"
                >
                  <span className="text-sm font-bold">
                    {formatDuration(data.summary.sleep.mainSleepMinutes)}
                  </span>
                </ProgressRing>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-xl font-bold">
                    {formatDuration(data.summary.sleep.mainSleepMinutes)}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Goal: {formatDuration(data.summary.sleep.goalMinutes)}
                    {data.summary.sleep.napMinutes > 0
                      ? ` • +${formatDuration(data.summary.sleep.napMinutes)} nap`
                      : ""}
                  </div>
                  <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {data.summary.sleep.avgQuality !== null
                      ? `Average quality: ${data.summary.sleep.avgQuality} / 5`
                      : "No sleep logged for this date"}
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Unified Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Daily Timeline</CardTitle>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {data.timeline.length} entries
              </span>
            </CardHeader>

            {data.timeline.length === 0 ? (
              <div className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Nothing logged for this date yet. Use the quick actions above or
                pick a domain from the navigation menu.
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {data.timeline.map((item) => (
                  <li
                    key={`${item.domain}-${item.id}`}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Badge variant={item.domain}>{item.domain}</Badge>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {item.title}
                        </div>
                        <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    <time className="shrink-0 text-xs text-zinc-400">
                      {new Date(item.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
