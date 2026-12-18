"use client";

import { useState } from "react";
import {
  distanceUnit,
  toCanonicalDistanceMeters,
  toCanonicalWeightKg,
  weightUnit,
} from "@/lib/health/units";
import { EXERCISE_CATEGORIES, INTENSITY_LEVELS } from "@/lib/validators/exercise";
import { useDay } from "@/components/day/day-provider";
import { capitalize } from "@/components/day/entries";
import { Button } from "@/components/ui/button";
import {
  Chip,
  FieldRow,
  Group,
  HeroNumberInput,
  Segmented,
} from "@/components/ui/form";
import { CATEGORY_ICONS, Minus, Plus } from "@/components/ui/icons";
import { ChipRow, SheetForm } from "./sheet-form";

type Category = (typeof EXERCISE_CATEGORIES)[number];
type Intensity = (typeof INTENSITY_LEVELS)[number];

const INTENSITY_OPTIONS = INTENSITY_LEVELS.map((value) => ({
  value,
  label: capitalize(value),
}));

interface DraftSet {
  key: number;
  exerciseName: string;
  reps: string;
  weight: string;
  rpe: string;
}

const SET_FIELDS = [
  { key: "reps", label: "Reps", max: 1000, step: "1" },
  { key: "weight", label: "Weight", max: 4400, step: "any" },
  { key: "rpe", label: "RPE", max: 10, step: "any" },
] as const;

function SetRow({
  set,
  index,
  unit,
  onChange,
  onRemove,
}: {
  set: DraftSet;
  index: number;
  unit: string;
  onChange: (patch: Partial<DraftSet>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-3">
        <input
          aria-label={`Set ${index + 1} exercise`}
          placeholder="Bench press"
          required
          maxLength={100}
          value={set.exerciseName}
          onChange={(e) => onChange({ exerciseName: e.target.value })}
          className="h-9 min-w-0 flex-1 bg-transparent text-headline outline-none placeholder:text-secondary"
        />
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove set ${index + 1}`}
          className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-white after:absolute after:-inset-2.5"
        >
          <Minus weight="bold" className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        {SET_FIELDS.map((field) => (
          <label
            key={field.key}
            className="flex h-11 cursor-text items-center gap-1 rounded-xl bg-fill px-3"
          >
            <span className="text-foot text-secondary">
              {field.key === "weight" ? unit : field.label}
            </span>
            <input
              type="number"
              inputMode="decimal"
              aria-label={`Set ${index + 1} ${field.label.toLowerCase()}`}
              min={field.key === "rpe" ? 1 : 0}
              max={field.max}
              step={field.step}
              value={set[field.key]}
              onChange={(e) => onChange({ [field.key]: e.target.value })}
              className="w-full min-w-0 bg-transparent text-right text-headline font-semibold tabular-nums outline-none"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function ExerciseForm({ onDone }: { onDone: () => void }) {
  const { createLog, logTimestamp, unitSystem } = useDay();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("cardio");
  const [activityType, setActivityType] = useState("");
  const [duration, setDuration] = useState("30");
  const [intensity, setIntensity] = useState<Intensity>("medium");
  const [calories, setCalories] = useState("");
  const [distance, setDistance] = useState("");
  const [notes, setNotes] = useState("");
  const [sets, setSets] = useState<DraftSet[]>([]);

  function addSet() {
    setSets((prev) => {
      const last = prev.at(-1);
      return [
        ...prev,
        {
          key: (last?.key ?? 0) + 1,
          exerciseName: last?.exerciseName ?? "",
          reps: last?.reps ?? "8",
          weight: last?.weight ?? "",
          rpe: last?.rpe ?? "",
        },
      ];
    });
  }

  async function submit() {
    const durationMinutes = Math.round(Number(duration) || 0);
    if (durationMinutes <= 0) throw new Error("Enter a duration above 0 minutes");

    const countByExercise = new Map<string, number>();
    const setsPayload = sets.map((set) => {
      const exerciseName = set.exerciseName.trim();
      const setNumber = (countByExercise.get(exerciseName.toLowerCase()) ?? 0) + 1;
      countByExercise.set(exerciseName.toLowerCase(), setNumber);
      return {
        exerciseName,
        setNumber,
        reps: Math.max(0, Math.round(Number(set.reps) || 0)),
        weightKg: toCanonicalWeightKg(Number(set.weight) || 0, unitSystem),
        rpe: set.rpe ? Number(set.rpe) : null,
        isWarmup: false,
      };
    });

    const distanceValue = Number(distance) || 0;
    await createLog(
      "exercise",
      {
        title: title.trim(),
        category,
        activityType: activityType.trim() || category,
        durationMinutes,
        intensity,
        caloriesBurned: calories ? Math.round(Number(calories)) : null,
        distanceMeters:
          distanceValue > 0
            ? toCanonicalDistanceMeters(distanceValue, unitSystem)
            : null,
        startedAt: logTimestamp(),
        notes: notes.trim() || null,
        sets: setsPayload.length > 0 ? setsPayload : undefined,
      },
      `${title.trim()} logged`
    );
    onDone();
  }

  return (
    <SheetForm submitLabel="Log workout" onSubmit={submit}>
      <div className="pt-4">
        <HeroNumberInput
          id="workout-duration"
          label="Duration"
          unit="min"
          step="1"
          value={duration}
          onChange={setDuration}
          className="text-exercise"
        />
      </div>
      <ChipRow label="Category">
        {EXERCISE_CATEGORIES.map((value) => (
          <Chip
            key={value}
            selected={category === value}
            icon={CATEGORY_ICONS[value]}
            onClick={() => setCategory(value)}
          >
            {capitalize(value)}
          </Chip>
        ))}
      </ChipRow>
      <div>
        <h3 className="mb-2 px-1 text-headline font-semibold">Intensity</h3>
        <Segmented
          ariaLabel="Intensity"
          options={INTENSITY_OPTIONS}
          value={intensity}
          onChange={setIntensity}
        />
      </div>
      <Group>
        <FieldRow
          id="workout-title"
          label="Name"
          placeholder="Morning run"
          required
          pattern=".*\S.*"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <FieldRow
          id="workout-activity"
          label="Activity"
          placeholder="Optional"
          maxLength={60}
          value={activityType}
          onChange={(e) => setActivityType(e.target.value)}
        />
        <FieldRow
          id="workout-distance"
          label="Distance"
          unit={distanceUnit(unitSystem)}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          placeholder="0"
          value={distance}
          onChange={(e) => setDistance(e.target.value)}
        />
        <FieldRow
          id="workout-calories"
          label="Calories burned"
          unit="kcal"
          type="number"
          inputMode="numeric"
          min={0}
          max={20000}
          placeholder="0"
          value={calories}
          onChange={(e) => setCalories(e.target.value)}
        />
        <FieldRow
          id="workout-note"
          label="Note"
          placeholder="Optional"
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Group>
      <div className="space-y-3">
        {sets.length > 0 ? (
          <Group title="Sets">
            {sets.map((set, index) => (
              <SetRow
                key={set.key}
                set={set}
                index={index}
                unit={weightUnit(unitSystem)}
                onChange={(patch) =>
                  setSets((prev) =>
                    prev.map((row) => (row.key === set.key ? { ...row, ...patch } : row))
                  )
                }
                onRemove={() =>
                  setSets((prev) => prev.filter((row) => row.key !== set.key))
                }
              />
            ))}
          </Group>
        ) : null}
        <Button variant="quiet" onClick={addSet} className="w-full">
          <Plus weight="bold" className="size-4" aria-hidden="true" />
          Add set
        </Button>
      </div>
    </SheetForm>
  );
}
