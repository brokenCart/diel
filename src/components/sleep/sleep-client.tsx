"use client";

import { useCallback, useEffect, useState } from "react";
import { Moon, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DateNavigator } from "@/components/ui/date-navigator";
import { Input, Label } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress-ring";
import { addDays, getTodayDateStr } from "@/lib/health/dates";
import {
  computeSleepDurationMinutes,
  SLEEP_TAG_LABELS,
  SLEEP_TAGS,
} from "@/lib/health/sleep";
import { formatDuration } from "@/lib/health/units";
import type { DashboardResponseDto } from "@/lib/types";
import { cn } from "@/lib/utils";

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function SleepClient() {
  const [dateStr, setDateStr] = useState(() =>
    getTodayDateStr(typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0)
  );
  const [data, setData] = useState<DashboardResponseDto | null>(null);

  const [bedtimeInput, setBedtimeInput] = useState(() => {
    const yesterday = addDays(getTodayDateStr(0), -1);
    return `${yesterday}T23:00`;
  });
  const [wakeTimeInput, setWakeTimeInput] = useState(() => {
    return `${getTodayDateStr(0)}T07:00`;
  });
  const [isNap, setIsNap] = useState(false);
  const [qualityRating, setQualityRating] = useState(4);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showStages, setShowStages] = useState(false);
  const [latencyMinutes, setLatencyMinutes] = useState("");
  const [wakeUpsCount, setWakeUpsCount] = useState("");
  const [deepMinutes, setDeepMinutes] = useState("");
  const [remMinutes, setRemMinutes] = useState("");
  const [lightMinutes, setLightMinutes] = useState("");
  const [awakeMinutes, setAwakeMinutes] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async (targetDate: string) => {
    const tzOffset = new Date().getTimezoneOffset();
    const res = await fetch(
      `/api/dashboard?date=${encodeURIComponent(targetDate)}&tzOffset=${tzOffset}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    let active = true;
    const tzOffset = new Date().getTimezoneOffset();
    fetch(
      `/api/dashboard?date=${encodeURIComponent(dateStr)}&tzOffset=${tzOffset}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? (res.json() as Promise<DashboardResponseDto>) : null))
      .then((json) => {
        if (active && json) setData(json);
      });
    return () => {
      active = false;
    };
  }, [dateStr]);

  function applySleepDefaults(targetDate: string, napMode: boolean) {
    if (napMode) {
      setBedtimeInput(`${targetDate}T13:30`);
      setWakeTimeInput(`${targetDate}T14:00`);
    } else {
      const prev = addDays(targetDate, -1);
      setBedtimeInput(`${prev}T23:00`);
      setWakeTimeInput(`${targetDate}T07:00`);
    }
  }

  function handleDateChange(nextDate: string) {
    setDateStr(nextDate);
    applySleepDefaults(nextDate, isNap);
  }

  function handleNapChange(nextIsNap: boolean) {
    setIsNap(nextIsNap);
    applySleepDefaults(dateStr, nextIsNap);
  }

  const previewDuration = computeSleepDurationMinutes(
    new Date(bedtimeInput),
    new Date(wakeTimeInput)
  );

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const bedtime = new Date(bedtimeInput);
    const wakeTime = new Date(wakeTimeInput);

    if (Number.isNaN(bedtime.getTime()) || Number.isNaN(wakeTime.getTime())) {
      setFormError("Please enter valid bedtime and wake time.");
      return;
    }
    if (wakeTime <= bedtime) {
      setFormError("Wake time must be after bedtime.");
      return;
    }

    setSubmitting(true);
    try {
      const timezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

      const res = await fetch("/api/sleep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bedtime: bedtime.toISOString(),
          wakeTime: wakeTime.toISOString(),
          isNap,
          qualityRating,
          latencyMinutes: latencyMinutes ? Number(latencyMinutes) : null,
          wakeUpsCount: wakeUpsCount ? Number(wakeUpsCount) : null,
          deepMinutes: deepMinutes ? Number(deepMinutes) : null,
          remMinutes: remMinutes ? Number(remMinutes) : null,
          lightMinutes: lightMinutes ? Number(lightMinutes) : null,
          awakeMinutes: awakeMinutes ? Number(awakeMinutes) : null,
          tags: selectedTags,
          notes: notes.trim() || null,
          timezone,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setFormError(body.error || "Could not log sleep");
        return;
      }

      setNotes("");
      setSelectedTags([]);
      setLatencyMinutes("");
      setWakeUpsCount("");
      setDeepMinutes("");
      setRemMinutes("");
      setLightMinutes("");
      setAwakeMinutes("");
      await loadData(dateStr);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/sleep/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData(dateStr);
    }
  }

  const sleep = data?.summary.sleep;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Moon className="h-6 w-6 text-indigo-500" />
            Sleep & Recovery
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Overnight sleep, naps, quality, and stages
          </p>
        </div>
        <DateNavigator dateStr={dateStr} onChange={handleDateChange} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Sleep Summary */}
        <Card className="flex flex-col items-center justify-center text-center">
          <ProgressRing
            value={sleep?.mainSleepMinutes ?? 0}
            max={sleep?.goalMinutes ?? 480}
            size={156}
            strokeWidth={12}
            colorClass="text-indigo-500"
          >
            <div className="text-xl font-bold">
              {formatDuration(sleep?.mainSleepMinutes ?? 0)}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Main sleep
            </div>
          </ProgressRing>

          <div className="mt-4 space-y-1">
            <div className="text-sm font-medium">
              Goal: {formatDuration(sleep?.goalMinutes ?? 480)}
            </div>
            {sleep && sleep.napMinutes > 0 ? (
              <div className="text-xs text-indigo-600 dark:text-indigo-400">
                +{formatDuration(sleep.napMinutes)} daytime naps
              </div>
            ) : null}
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {sleep?.avgQuality !== null && sleep?.avgQuality !== undefined
                ? `Average quality: ${sleep.avgQuality} / 5`
                : "No sessions logged for this wake date"}
            </div>
          </div>
        </Card>

        {/* Sleep Logger */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Log Sleep Session</CardTitle>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                checked={isNap}
                onChange={(e) => handleNapChange(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-500"
              />
              This is a nap
            </label>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="sleep-bedtime">Bedtime</Label>
                <Input
                  id="sleep-bedtime"
                  type="datetime-local"
                  required
                  value={bedtimeInput}
                  onChange={(e) => setBedtimeInput(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="sleep-waketime">Wake Time</Label>
                <Input
                  id="sleep-waketime"
                  type="datetime-local"
                  required
                  value={wakeTimeInput}
                  onChange={(e) => setWakeTimeInput(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3.5 py-2.5 dark:bg-zinc-950">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Duration:{" "}
                <strong className="text-sm text-zinc-900 dark:text-zinc-100">
                  {previewDuration > 0 ? formatDuration(previewDuration) : "Invalid range"}
                </strong>
              </div>

              <div className="flex items-center gap-1">
                <span className="mr-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Quality:
                </span>
                {[1, 2, 3, 4, 5].map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setQualityRating(score)}
                    aria-label={`Rate quality ${score} out of 5`}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={cn(
                        "h-4 w-4 transition-colors",
                        score <= qualityRating
                          ? "fill-indigo-500 text-indigo-500"
                          : "text-zinc-300 dark:text-zinc-700"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label>Factors & Tags</Label>
              <div className="flex flex-wrap gap-1.5">
                {SLEEP_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      )}
                    >
                      {SLEEP_TAG_LABELS[tag]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowStages((v) => !v)}
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
              >
                {showStages
                  ? "Hide sleep stages & latency"
                  : "+ Add sleep stages, latency & wake-ups (optional)"}
              </button>

              {showStages ? (
                <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="sleep-deep">Deep (min)</Label>
                    <Input
                      id="sleep-deep"
                      type="number"
                      min={0}
                      value={deepMinutes}
                      onChange={(e) => setDeepMinutes(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="sleep-rem">REM (min)</Label>
                    <Input
                      id="sleep-rem"
                      type="number"
                      min={0}
                      value={remMinutes}
                      onChange={(e) => setRemMinutes(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="sleep-light">Light (min)</Label>
                    <Input
                      id="sleep-light"
                      type="number"
                      min={0}
                      value={lightMinutes}
                      onChange={(e) => setLightMinutes(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="sleep-awake">Awake (min)</Label>
                    <Input
                      id="sleep-awake"
                      type="number"
                      min={0}
                      value={awakeMinutes}
                      onChange={(e) => setAwakeMinutes(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="sleep-latency">Latency (min)</Label>
                    <Input
                      id="sleep-latency"
                      type="number"
                      min={0}
                      value={latencyMinutes}
                      onChange={(e) => setLatencyMinutes(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="sleep-wakeups">Wake-ups</Label>
                    <Input
                      id="sleep-wakeups"
                      type="number"
                      min={0}
                      value={wakeUpsCount}
                      onChange={(e) => setWakeUpsCount(e.target.value)}
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label htmlFor="sleep-notes">Notes (optional)</Label>
                <Input
                  id="sleep-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Woke up refreshed"
                />
              </div>
              <div className="flex items-end justify-end">
                <Button type="submit" className="w-full sm:w-auto" disabled={submitting}>
                  Log Sleep
                </Button>
              </div>
            </div>

            {formError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {formError}
              </div>
            ) : null}
          </form>
        </Card>
      </div>

      {/* Sleep History */}
      <Card>
        <CardHeader>
          <CardTitle>Sleep Sessions</CardTitle>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Attributed by wake date ({dateStr})
          </span>
        </CardHeader>

        {!sleep || sleep.logs.length === 0 ? (
          <div className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No sleep sessions logged for {dateStr}.
          </div>
        ) : (
          <div className="space-y-3">
            {sleep.logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200/80 p-4 dark:border-zinc-800 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="sleep">
                      {log.isNap ? "Nap" : "Night Sleep"}
                    </Badge>
                    <span className="font-semibold">
                      {formatDuration(log.durationMinutes)}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      Quality {log.qualityRating}/5
                    </span>
                  </div>

                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {toLocalDateTimeInput(new Date(log.bedtime)).replace("T", " ")} →{" "}
                    {toLocalDateTimeInput(new Date(log.wakeTime)).replace("T", " ")}
                  </div>

                  {log.deepMinutes !== null ||
                  log.remMinutes !== null ||
                  log.lightMinutes !== null ? (
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      Stages: Deep {log.deepMinutes ?? 0}m • REM {log.remMinutes ?? 0}m •
                      Light {log.lightMinutes ?? 0}m • Awake {log.awakeMinutes ?? 0}m
                    </div>
                  ) : null}

                  {log.tags.length > 0 ? (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {log.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                        >
                          {SLEEP_TAG_LABELS[t] ?? t}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {log.notes ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {log.notes}
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(log.id)}
                  className="self-end rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800 sm:self-center cursor-pointer"
                  aria-label="Delete sleep log"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
