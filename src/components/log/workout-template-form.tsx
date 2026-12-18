"use client";

import { useState } from "react";
import { sendJson } from "@/lib/api-client";
import {
  displayWeightValue,
  toCanonicalWeightKg,
  weightUnit,
} from "@/lib/health/units";
import type { WorkoutTemplateDto } from "@/lib/types";
import { EXERCISE_CATEGORIES } from "@/lib/validators/exercise";
import { useDay } from "@/components/day/day-provider";
import { capitalize } from "@/components/day/entries";
import { ExerciseLibraryPicker } from "@/components/exercise/exercise-library-picker";
import { Button } from "@/components/ui/button";
import { Chip, FieldRow, Group } from "@/components/ui/form";
import { CATEGORY_ICONS, ListChecks, Minus, Plus } from "@/components/ui/icons";
import { ChipRow, SheetForm } from "./sheet-form";

type Category = (typeof EXERCISE_CATEGORIES)[number];

interface DraftTemplateExercise {
  key: number;
  exerciseName: string;
  targetSets: string;
  targetReps: string;
  targetWeight: string;
  restSeconds: string;
}

export function WorkoutTemplateForm({
  onDone,
  template,
}: {
  onDone: () => void;
  template?: WorkoutTemplateDto;
}) {
  const { refresh, notify, unitSystem } = useDay();
  const [name, setName] = useState(template?.name ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [category, setCategory] = useState<Category>(
    (template?.category as Category) ?? "strength"
  );
  const [exercises, setExercises] = useState<DraftTemplateExercise[]>(() => {
    if (template && template.exercises.length > 0) {
      return template.exercises.map((ex, idx) => ({
        key: idx + 1,
        exerciseName: ex.exerciseName,
        targetSets: String(ex.targetSets),
        targetReps: String(ex.targetReps),
        targetWeight:
          ex.targetWeightKg !== null && ex.targetWeightKg > 0
            ? String(displayWeightValue(ex.targetWeightKg, unitSystem))
            : "",
        restSeconds: String(ex.restSeconds ?? 90),
      }));
    }
    return [
      {
        key: 1,
        exerciseName: "",
        targetSets: "3",
        targetReps: "10",
        targetWeight: "",
        restSeconds: "90",
      },
    ];
  });
  const [pickerKey, setPickerKey] = useState<number | null>(null);

  function addExercise() {
    setExercises((prev) => [
      ...prev,
      {
        key: (prev.at(-1)?.key ?? 0) + 1,
        exerciseName: "",
        targetSets: "3",
        targetReps: "10",
        targetWeight: "",
        restSeconds: "90",
      },
    ]);
  }

  function patchExercise(key: number, patch: Partial<DraftTemplateExercise>) {
    setExercises((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  }

  async function submit() {
    const trimmedName = name.trim();
    if (!trimmedName) throw new Error("Enter a template name");

    const cleanExercises = exercises.map((ex, index) => {
      const exerciseName = ex.exerciseName.trim();
      if (!exerciseName) {
        throw new Error(`Enter an exercise name for item ${index + 1}`);
      }
      const targetSets = Math.max(1, Math.round(Number(ex.targetSets) || 0));
      const targetReps = Math.max(1, Math.round(Number(ex.targetReps) || 0));
      const parsedWeight = Number(ex.targetWeight);
      const targetWeightKg =
        ex.targetWeight.trim() !== "" && Number.isFinite(parsedWeight) && parsedWeight >= 0
          ? toCanonicalWeightKg(parsedWeight, unitSystem)
          : null;
      const parsedRest = Number(ex.restSeconds);
      const restSeconds =
        ex.restSeconds.trim() !== "" && Number.isFinite(parsedRest)
          ? Math.max(0, Math.round(parsedRest))
          : 90;

      return {
        exerciseName,
        targetSets,
        targetReps,
        targetWeightKg,
        restSeconds,
        sortOrder: index,
      };
    });

    const payload = {
      name: trimmedName,
      description: description.trim() || null,
      category,
      exercises: cleanExercises,
    };

    if (template) {
      await sendJson(
        `/api/exercise/templates/${template.id}`,
        "PATCH",
        "Could not update template",
        payload
      );
      await refresh();
      notify(`${trimmedName} updated`);
    } else {
      await sendJson(
        "/api/exercise/templates",
        "POST",
        "Could not create template",
        payload
      );
      await refresh();
      notify(`${trimmedName} saved`);
    }
    onDone();
  }

  const unit = weightUnit(unitSystem);

  return (
    <SheetForm
      submitLabel={template ? "Save template" : "Create template"}
      onSubmit={submit}
    >
      <Group>
        <FieldRow
          id="template-name"
          label="Name"
          placeholder="Push day"
          required
          pattern=".*\S.*"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <FieldRow
          id="template-description"
          label="Note"
          placeholder="Optional"
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Group>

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

      <div className="space-y-3">
        <Group title="Exercises">
          {exercises.map((ex, index) => (
            <div key={ex.key} className="animate-row-in px-4 py-3">
              <div className="flex items-center gap-2">
                <input
                  aria-label={`Exercise ${index + 1} name`}
                  placeholder="Barbell Bench Press"
                  required
                  maxLength={100}
                  value={ex.exerciseName}
                  onChange={(e) =>
                    patchExercise(ex.key, { exerciseName: e.target.value })
                  }
                  className="h-9 min-w-0 flex-1 bg-transparent text-headline outline-none placeholder:text-secondary"
                />
                <button
                  type="button"
                  aria-label={`Browse library for exercise ${index + 1}`}
                  onClick={() =>
                    setPickerKey((curr) => (curr === ex.key ? null : ex.key))
                  }
                  className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-fill px-2.5 text-foot font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
                >
                  <ListChecks weight="bold" className="size-3.5" aria-hidden="true" />
                  Pick
                </button>
                {exercises.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove exercise ${index + 1}`}
                    onClick={() =>
                      setExercises((prev) =>
                        prev.filter((row) => row.key !== ex.key)
                      )
                    }
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-white transition duration-150 ease-ios hover:opacity-90 active:scale-90"
                  >
                    <Minus weight="bold" className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <ExerciseLibraryPicker
                open={pickerKey === ex.key}
                defaultCategory={category}
                onClose={() => setPickerKey(null)}
                onPick={(picked) => {
                  patchExercise(ex.key, { exerciseName: picked.name });
                  setPickerKey(null);
                }}
              />

              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <label className="flex h-10 cursor-text items-center gap-1 rounded-xl bg-fill px-2.5">
                  <span className="text-foot text-secondary">Sets</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={30}
                    aria-label={`Exercise ${index + 1} sets`}
                    value={ex.targetSets}
                    onChange={(e) =>
                      patchExercise(ex.key, { targetSets: e.target.value })
                    }
                    className="w-full min-w-0 bg-transparent text-right text-sub font-semibold tabular-nums outline-none"
                  />
                </label>
                <label className="flex h-10 cursor-text items-center gap-1 rounded-xl bg-fill px-2.5">
                  <span className="text-foot text-secondary">Reps</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={500}
                    aria-label={`Exercise ${index + 1} reps`}
                    value={ex.targetReps}
                    onChange={(e) =>
                      patchExercise(ex.key, { targetReps: e.target.value })
                    }
                    className="w-full min-w-0 bg-transparent text-right text-sub font-semibold tabular-nums outline-none"
                  />
                </label>
                <label className="flex h-10 cursor-text items-center gap-1 rounded-xl bg-fill px-2.5">
                  <span className="text-foot text-secondary">{unit}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={4400}
                    step="any"
                    placeholder="0"
                    aria-label={`Exercise ${index + 1} weight`}
                    value={ex.targetWeight}
                    onChange={(e) =>
                      patchExercise(ex.key, { targetWeight: e.target.value })
                    }
                    className="w-full min-w-0 bg-transparent text-right text-sub font-semibold tabular-nums outline-none placeholder:text-secondary"
                  />
                </label>
                <label className="flex h-10 cursor-text items-center gap-1 rounded-xl bg-fill px-2.5">
                  <span className="text-foot text-secondary">Rest</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={3600}
                    aria-label={`Exercise ${index + 1} rest seconds`}
                    value={ex.restSeconds}
                    onChange={(e) =>
                      patchExercise(ex.key, { restSeconds: e.target.value })
                    }
                    className="w-full min-w-0 bg-transparent text-right text-sub font-semibold tabular-nums outline-none"
                  />
                  <span className="text-cap text-secondary">s</span>
                </label>
              </div>
            </div>
          ))}
        </Group>

        <Button variant="quiet" onClick={addExercise} className="w-full">
          <Plus weight="bold" className="size-4" aria-hidden="true" />
          Add exercise
        </Button>
      </div>
    </SheetForm>
  );
}
