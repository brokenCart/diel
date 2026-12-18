"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Dumbbell, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DateNavigator } from "@/components/ui/date-navigator";
import { Input, Label, Select } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress-ring";
import { getTodayDateStr } from "@/lib/health/dates";
import {
  formatDistance,
  formatDuration,
  formatWeight,
  toCanonicalDistanceMeters,
  toCanonicalWeightKg,
} from "@/lib/health/units";
import type { DashboardResponseDto } from "@/lib/types";
import {
  EXERCISE_CATEGORIES,
  INTENSITY_LEVELS,
} from "@/lib/validators/exercise";

interface DraftSet {
  exerciseName: string;
  reps: string;
  weight: string;
  rpe: string;
}

function buildIsoForDate(dateStr: string): string {
  const todayStr = getTodayDateStr(new Date().getTimezoneOffset());
  if (dateStr === todayStr) return new Date().toISOString();
  const now = new Date();
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes()).toISOString();
}

export function ExerciseClient() {
  const [dateStr, setDateStr] = useState(() =>
    getTodayDateStr(typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0)
  );
  const [data, setData] = useState<DashboardResponseDto | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<(typeof EXERCISE_CATEGORIES)[number]>("cardio");
  const [activityType, setActivityType] = useState("running");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [intensity, setIntensity] = useState<(typeof INTENSITY_LEVELS)[number]>("medium");
  const [caloriesBurned, setCaloriesBurned] = useState("");
  const [distanceInput, setDistanceInput] = useState("");
  const [notes, setNotes] = useState("");
  const [showSetsBuilder, setShowSetsBuilder] = useState(false);
  const [draftSets, setDraftSets] = useState<DraftSet[]>([
    { exerciseName: "Bench Press", reps: "8", weight: "60", rpe: "8" },
  ]);
  const [submitting, setSubmitting] = useState(false);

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

  const unitSystem = data?.preferences.unitSystem ?? "metric";
  const weightUnit = unitSystem === "imperial" ? "lb" : "kg";
  const distanceUnit = unitSystem === "imperial" ? "mi" : "km";

  function addSetRow() {
    const last = draftSets[draftSets.length - 1];
    setDraftSets((prev) => [
      ...prev,
      {
        exerciseName: last?.exerciseName ?? "Squat",
        reps: last?.reps ?? "8",
        weight: last?.weight ?? "60",
        rpe: last?.rpe ?? "",
      },
    ]);
  }

  function updateSetRow(index: number, patch: Partial<DraftSet>) {
    setDraftSets((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  function removeSetRow(index: number) {
    setDraftSets((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const mins = Math.round(Number(durationMinutes) || 0);
    if (!title.trim() || mins <= 0) return;

    setSubmitting(true);
    try {
      const setsPayload = showSetsBuilder
        ? draftSets
            .filter((s) => s.exerciseName.trim().length > 0)
            .map((s, index) => ({
              exerciseName: s.exerciseName.trim(),
              setNumber: index + 1,
              reps: Math.max(0, Math.round(Number(s.reps) || 0)),
              weightKg: toCanonicalWeightKg(Number(s.weight) || 0, unitSystem),
              rpe: s.rpe ? Math.min(10, Math.max(1, Number(s.rpe))) : null,
              isWarmup: false,
            }))
        : undefined;

      const parsedDistance = Number(distanceInput);
      const distanceMeters =
        distanceInput && parsedDistance > 0
          ? toCanonicalDistanceMeters(parsedDistance, unitSystem)
          : null;

      const res = await fetch("/api/exercise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          activityType: activityType.trim() || category,
          durationMinutes: mins,
          intensity,
          caloriesBurned: caloriesBurned ? Math.round(Number(caloriesBurned)) : null,
          distanceMeters,
          startedAt: buildIsoForDate(dateStr),
          notes: notes.trim() || null,
          sets: setsPayload,
        }),
      });

      if (res.ok) {
        setTitle("");
        setCaloriesBurned("");
        setDistanceInput("");
        setNotes("");
        await loadData(dateStr);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/exercise/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData(dateStr);
    }
  }

  const exercise = data?.summary.exercise;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Activity className="h-6 w-6 text-orange-500" />
            Exercise & Workouts
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Cardio activities and strength sets
          </p>
        </div>
        <DateNavigator dateStr={dateStr} onChange={setDateStr} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Daily Summary */}
        <Card className="flex flex-col items-center justify-center text-center">
          <ProgressRing
            value={exercise?.totalMinutes ?? 0}
            max={exercise?.goalMinutes ?? 30}
            size={156}
            strokeWidth={12}
            colorClass="text-orange-500"
          >
            <div className="text-2xl font-bold">{exercise?.totalMinutes ?? 0}m</div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">Active</div>
          </ProgressRing>

          <div className="mt-4 space-y-1">
            <div className="text-lg font-bold">
              {formatDuration(exercise?.totalMinutes ?? 0)}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Goal: {formatDuration(exercise?.goalMinutes ?? 30)} •{" "}
              {exercise?.sessionCount ?? 0} sessions
            </div>
            <div className="text-xs font-medium text-orange-600 dark:text-orange-400">
              {exercise?.totalCaloriesBurned ?? 0} kcal burned
            </div>
          </div>
        </Card>

        {/* Workout Logger */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Log Activity or Workout</CardTitle>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowSetsBuilder((v) => !v);
                if (!showSetsBuilder) setCategory("strength");
              }}
            >
              <Dumbbell className="h-3.5 w-3.5 text-orange-500" />
              {showSetsBuilder ? "Hide Strength Sets" : "Add Strength Sets"}
            </Button>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label htmlFor="ex-title">Workout / Activity Title</Label>
                <Input
                  id="ex-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Morning 5K Run or Upper Body Push"
                />
              </div>
              <div>
                <Label htmlFor="ex-category">Category</Label>
                <Select
                  id="ex-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as (typeof EXERCISE_CATEGORIES)[number])
                  }
                >
                  {EXERCISE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c[0].toUpperCase() + c.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <Label htmlFor="ex-type">Activity Type</Label>
                <Input
                  id="ex-type"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  placeholder="running, lifting"
                />
              </div>
              <div>
                <Label htmlFor="ex-duration">Duration (min)</Label>
                <Input
                  id="ex-duration"
                  type="number"
                  min={1}
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="ex-intensity">Intensity</Label>
                <Select
                  id="ex-intensity"
                  value={intensity}
                  onChange={(e) =>
                    setIntensity(e.target.value as (typeof INTENSITY_LEVELS)[number])
                  }
                >
                  {INTENSITY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl[0].toUpperCase() + lvl.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="ex-kcal">Calories (optional)</Label>
                <Input
                  id="ex-kcal"
                  type="number"
                  min={0}
                  value={caloriesBurned}
                  onChange={(e) => setCaloriesBurned(e.target.value)}
                  placeholder="320"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ex-distance">Distance ({distanceUnit}, optional)</Label>
                <Input
                  id="ex-distance"
                  type="number"
                  step="0.01"
                  min={0}
                  value={distanceInput}
                  onChange={(e) => setDistanceInput(e.target.value)}
                  placeholder="5.0"
                />
              </div>
              <div>
                <Label htmlFor="ex-notes">Notes (optional)</Label>
                <Input
                  id="ex-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Felt strong on final sets"
                />
              </div>
            </div>

            {showSetsBuilder ? (
              <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Strength Sets
                  </span>
                  <Button type="button" size="sm" variant="secondary" onClick={addSetRow}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Set
                  </Button>
                </div>

                {draftSets.map((set, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 items-center gap-2"
                  >
                    <div className="col-span-5">
                      <Input
                        placeholder="Exercise"
                        value={set.exerciseName}
                        onChange={(e) =>
                          updateSetRow(idx, { exerciseName: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        min={0}
                        placeholder="Reps"
                        value={set.reps}
                        onChange={(e) => updateSetRow(idx, { reps: e.target.value })}
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        step="0.5"
                        min={0}
                        placeholder={weightUnit}
                        value={set.weight}
                        onChange={(e) => updateSetRow(idx, { weight: e.target.value })}
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        step="0.5"
                        min={1}
                        max={10}
                        placeholder="RPE"
                        value={set.rpe}
                        onChange={(e) => updateSetRow(idx, { rpe: e.target.value })}
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeSetRow(idx)}
                        className="p-1 text-zinc-400 hover:text-red-500 cursor-pointer"
                        aria-label="Remove set"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting}>
                Log Workout
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle>Workouts Logged</CardTitle>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {exercise?.logs.length ?? 0} sessions
          </span>
        </CardHeader>

        {!exercise || exercise.logs.length === 0 ? (
          <div className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No workouts logged for this date yet.
          </div>
        ) : (
          <div className="space-y-4">
            {exercise.logs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-zinc-200/80 p-4 dark:border-zinc-800"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="exercise">{log.category}</Badge>
                      <span className="font-semibold">{log.title}</span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {log.durationMinutes} min • {log.intensity} intensity
                      {log.caloriesBurned ? ` • ${log.caloriesBurned} kcal` : ""}
                      {log.distanceMeters
                        ? ` • ${formatDistance(log.distanceMeters, unitSystem)}`
                        : ""}
                    </div>
                    {log.notes ? (
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {log.notes}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(log.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800 cursor-pointer"
                    aria-label={`Delete ${log.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {log.sets.length > 0 ? (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                          <th className="py-1.5 pr-3">Exercise</th>
                          <th className="py-1.5 pr-3">Set</th>
                          <th className="py-1.5 pr-3">Weight</th>
                          <th className="py-1.5 pr-3">Reps</th>
                          <th className="py-1.5">RPE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                        {log.sets.map((s) => (
                          <tr key={s.id}>
                            <td className="py-1.5 pr-3 font-medium">{s.exerciseName}</td>
                            <td className="py-1.5 pr-3">{s.setNumber}</td>
                            <td className="py-1.5 pr-3">
                              {formatWeight(s.weightKg, unitSystem)}
                            </td>
                            <td className="py-1.5 pr-3">{s.reps}</td>
                            <td className="py-1.5">{s.rpe ?? "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
