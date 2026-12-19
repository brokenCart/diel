"use client";

import { useEffect, useRef, useState } from "react";
import { toLocalDateTimeInput } from "@/lib/health/dates";
import {
  displayDistanceValue,
  displayWeightValue,
  distanceUnit,
  toCanonicalDistanceMeters,
  toCanonicalWeightKg,
  weightUnit,
} from "@/lib/health/units";
import { resolveExerciseGuide } from "@/lib/health/exercise-guides";
import { normalizeExerciseName } from "@/lib/health/workouts";
import type { ExerciseLogDto, WorkoutTemplateDto } from "@/lib/types";
import { EXERCISE_CATEGORIES, INTENSITY_LEVELS } from "@/lib/validators/exercise";
import { useDay } from "@/components/day/day-provider";
import { capitalize } from "@/components/day/entries";
import { ExerciseGuideContent } from "@/components/exercise/exercise-guide-sheet";
import { ExerciseLibraryPicker } from "@/components/exercise/exercise-library-picker";
import { RestTimer } from "@/components/exercise/rest-timer";
import { Button } from "@/components/ui/button";
import {
  Chip,
  FieldRow,
  Group,
  HeroNumberInput,
  Segmented,
  SwitchRow,
} from "@/components/ui/form";
import {
  CATEGORY_ICONS,
  Check,
  ListChecks,
  Minus,
  PlayCircle,
  Plus,
  Timer,
} from "@/components/ui/icons";
import { Collapsible } from "@/components/ui/motion";
import { cn } from "@/lib/utils";
import { DateTimeRow, type DateTimePart } from "./date-time-row";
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
  initialWeight?: string;
  initialWeightKg?: number;
  rpe: string;
  isWarmup: boolean;
  restSeconds: string;
  completed: boolean;
}

const MAX_SETS = 200;

const SET_FIELDS = [
  { key: "reps", label: "Reps", step: "1" },
  { key: "weight", label: "Weight", step: "any" },
  { key: "rpe", label: "RPE", step: "any" },
  { key: "restSeconds", label: "Rest", step: "1" },
] as const;

function fieldMax(
  key: (typeof SET_FIELDS)[number]["key"],
  unitSystem: "metric" | "imperial"
): number {
  if (key === "reps") return 1000;
  if (key === "weight") return unitSystem === "imperial" ? 4400 : 2000;
  if (key === "rpe") return 10;
  return 3600;
}

function buildSetsFromTemplate(
  tpl: WorkoutTemplateDto,
  unitSystem: "metric" | "imperial"
): DraftSet[] {
  const rows: DraftSet[] = [];
  let keyCounter = 1;
  for (const ex of tpl.exercises) {
    const count = Math.max(1, ex.targetSets);
    const weightVal =
      ex.targetWeightKg !== null && ex.targetWeightKg > 0
        ? String(displayWeightValue(ex.targetWeightKg, unitSystem))
        : "";
    for (let i = 0; i < count; i += 1) {
      rows.push({
        key: keyCounter++,
        exerciseName: ex.exerciseName,
        reps: String(ex.targetReps),
        weight: weightVal,
        rpe: "",
        isWarmup: false,
        restSeconds: String(ex.restSeconds ?? 90),
        completed: false,
      });
    }
  }
  return rows;
}

function SetRow({
  set,
  index,
  unit,
  unitSystem,
  category,
  pickerOpen,
  guideOpen,
  onTogglePicker,
  onToggleGuide,
  onChange,
  onToggleComplete,
  onRemove,
}: {
  set: DraftSet;
  index: number;
  unit: string;
  unitSystem: "metric" | "imperial";
  category: Category;
  pickerOpen: boolean;
  guideOpen: boolean;
  onTogglePicker: () => void;
  onToggleGuide: () => void;
  onChange: (patch: Partial<DraftSet>) => void;
  onToggleComplete: () => void;
  onRemove: () => void;
}) {
  const resolvedGuide = resolveExerciseGuide(set.exerciseName, { category });
  const [lastGuide, setLastGuide] = useState(resolvedGuide);
  if (
    resolvedGuide &&
    (resolvedGuide.guide.slug !== lastGuide?.guide.slug ||
      resolvedGuide.isFallback !== lastGuide?.isFallback)
  ) {
    setLastGuide(resolvedGuide);
  }
  const displayGuide = resolvedGuide ?? lastGuide;

  return (
    <div className="animate-row-in px-4 py-3">
      <div className="flex items-center gap-2">
        <input
          aria-label={`Set ${index + 1} exercise`}
          placeholder="Bench press"
          required
          pattern=".*\S.*"
          maxLength={100}
          value={set.exerciseName}
          onChange={(e) => onChange({ exerciseName: e.target.value })}
          className="h-9 min-w-0 flex-1 bg-transparent text-headline outline-none placeholder:text-secondary"
        />
        {resolvedGuide ? (
          <button
            type="button"
            aria-label={`Form guide for set ${index + 1}`}
            aria-expanded={guideOpen}
            onClick={onToggleGuide}
            className={cn(
              "flex h-7 shrink-0 items-center justify-center rounded-full px-2 text-foot font-semibold transition duration-150 ease-ios active:scale-90",
              guideOpen
                ? "bg-orange-500/15 text-exercise"
                : "bg-fill text-secondary hover:text-label"
            )}
          >
            <PlayCircle
              weight={guideOpen ? "fill" : "bold"}
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={`Pick exercise for set ${index + 1}`}
          onClick={onTogglePicker}
          className={cn(
            "flex h-7 shrink-0 items-center justify-center rounded-full px-2 text-foot font-semibold transition duration-150 ease-ios active:scale-90",
            pickerOpen
              ? "bg-label text-inverse"
              : "bg-fill text-secondary hover:text-label"
          )}
        >
          <ListChecks weight="bold" className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Mark set ${index + 1} as warmup`}
          aria-pressed={set.isWarmup}
          onClick={() => onChange({ isWarmup: !set.isWarmup })}
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-cap font-bold transition duration-150 ease-ios active:scale-90",
            set.isWarmup
              ? "bg-label text-inverse"
              : "bg-fill text-secondary hover:text-label"
          )}
        >
          W
        </button>
        <button
          type="button"
          aria-label={
            set.completed
              ? `Unmark set ${index + 1}`
              : `Complete set ${index + 1} and start rest timer`
          }
          aria-pressed={set.completed}
          onClick={onToggleComplete}
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full transition duration-200 ease-ios active:scale-90",
            set.completed
              ? "animate-pop bg-emerald-500 text-white"
              : "bg-fill text-secondary hover:text-label"
          )}
        >
          <Check weight="bold" className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove set ${index + 1}`}
          className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-white transition duration-150 ease-ios hover:opacity-90 active:scale-90 after:absolute after:-inset-2"
        >
          <Minus weight="bold" className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <ExerciseLibraryPicker
        open={pickerOpen}
        defaultCategory={category}
        onClose={onTogglePicker}
        onPick={(picked) => {
          onChange({ exerciseName: picked.name });
          onTogglePicker();
        }}
      />

      <Collapsible open={guideOpen && Boolean(resolvedGuide)} exitMs={200}>
        {displayGuide ? (
          <div className="mt-2 rounded-2xl bg-fill p-3">
            <ExerciseGuideContent
              guide={displayGuide.guide}
              isFallback={displayGuide.isFallback}
              subjectName={set.exerciseName}
              compact
              paused={!(guideOpen && Boolean(resolvedGuide))}
            />
          </div>
        ) : null}
      </Collapsible>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SET_FIELDS.map((field) => (
          <label
            key={field.key}
            className="flex h-10 cursor-text items-center gap-1 rounded-xl bg-fill px-2.5"
          >
            <span className="text-foot text-secondary">
              {field.key === "weight" ? unit : field.label}
            </span>
            <input
              type="number"
              inputMode="decimal"
              aria-label={`Set ${index + 1} ${field.label.toLowerCase()}`}
              min={field.key === "rpe" ? 1 : 0}
              max={fieldMax(field.key, unitSystem)}
              step={field.step}
              placeholder={field.key === "restSeconds" ? "90" : undefined}
              value={set[field.key]}
              onChange={(e) => onChange({ [field.key]: e.target.value })}
              className="w-full min-w-0 bg-transparent text-right text-sub font-semibold tabular-nums outline-none placeholder:text-secondary"
            />
            {field.key === "restSeconds" ? (
              <span className="text-cap text-secondary">s</span>
            ) : null}
          </label>
        ))}
      </div>
    </div>
  );
}

function isValidCategory(value: string | undefined): value is Category {
  return Boolean(value && (EXERCISE_CATEGORIES as readonly string[]).includes(value));
}

export function ExerciseForm({
  onDone,
  template,
  initialExercise,
  initialLog,
  sheetOpen = true,
}: {
  onDone: () => void;
  template?: WorkoutTemplateDto;
  initialExercise?: { name: string; category: string };
  initialLog?: ExerciseLogDto;
  sheetOpen?: boolean;
}) {
  const {
    createLog,
    updateLog,
    saveTemplate,
    logTimestamp,
    todayStr,
    unitSystem,
    templates,
  } = useDay();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(() => {
    if (initialLog) {
      return initialLog.templateId &&
        templates.some((t) => t.id === initialLog.templateId)
        ? initialLog.templateId
        : null;
    }
    return template?.id ?? null;
  });
  const [title, setTitle] = useState(
    initialLog?.title ?? template?.name ?? initialExercise?.name ?? ""
  );
  const [category, setCategory] = useState<Category>(
    initialLog && isValidCategory(initialLog.category)
      ? initialLog.category
      : template
        ? (template.category as Category)
        : isValidCategory(initialExercise?.category)
          ? initialExercise.category
          : "cardio"
  );
  const [activityType, setActivityType] = useState(
    initialLog?.activityType ?? (template ? template.category : initialExercise?.name ?? "")
  );
  const [duration, setDuration] = useState(() =>
    initialLog ? String(initialLog.durationMinutes) : template ? "45" : "30"
  );
  const [intensity, setIntensity] = useState<Intensity>(
    (initialLog?.intensity as Intensity) ?? "medium"
  );
  const [calories, setCalories] = useState(() =>
    initialLog && initialLog.caloriesBurned !== null
      ? String(initialLog.caloriesBurned)
      : ""
  );
  const initialDistanceStr =
    initialLog && initialLog.distanceMeters !== null && initialLog.distanceMeters > 0
      ? String(displayDistanceValue(initialLog.distanceMeters, unitSystem))
      : "";
  const [distance, setDistance] = useState(initialDistanceStr);
  const [notes, setNotes] = useState(initialLog?.notes ?? "");
  const [startedAt, setStartedAt] = useState(() =>
    initialLog ? toLocalDateTimeInput(initialLog.startedAt) : ""
  );
  const [openPicker, setOpenPicker] = useState<DateTimePart | null>(null);
  const [sets, setSets] = useState<DraftSet[]>(() => {
    if (initialLog) {
      // Group by exercise preserving first-seen order so sets from multi-exercise
      // workouts stay together even when server queries sort by setNumber alone.
      const order: string[] = [];
      const grouped = new Map<string, ExerciseLogDto["sets"]>();
      for (const s of initialLog.sets) {
        const key = normalizeExerciseName(s.exerciseName);
        if (!grouped.has(key)) {
          order.push(key);
          grouped.set(key, []);
        }
        grouped.get(key)!.push(s);
      }
      const ordered = order.flatMap((key) => grouped.get(key) ?? []);
      return ordered.map((s, idx) => {
        const displayWeight =
          s.weightKg > 0 ? String(displayWeightValue(s.weightKg, unitSystem)) : "";
        return {
          key: idx + 1,
          exerciseName: s.exerciseName,
          reps: String(s.reps),
          weight: displayWeight,
          initialWeight: displayWeight,
          initialWeightKg: s.weightKg,
          rpe: s.rpe !== null ? String(s.rpe) : "",
          isWarmup: s.isWarmup,
          restSeconds: s.restSeconds !== null ? String(s.restSeconds) : "",
          completed: false,
        };
      });
    }
    if (template) return buildSetsFromTemplate(template, unitSystem);
    if (initialExercise?.category === "strength") {
      return [
        {
          key: 1,
          exerciseName: initialExercise.name,
          reps: "10",
          weight: "",
          rpe: "",
          isWarmup: false,
          restSeconds: "90",
          completed: false,
        },
      ];
    }
    return [];
  });
  const nextKeyRef = useRef(sets.reduce((max, s) => Math.max(max, s.key), 0) + 1);
  const templateSavedRef = useRef(false);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [pickerSetKey, setPickerSetKey] = useState<number | null>(null);
  const [guideSetKey, setGuideSetKey] = useState<number | null>(null);
  const [timer, setTimer] = useState({
    open: false,
    seconds: 90,
    triggerKey: 0,
  });

  useEffect(() => {
    if (!sheetOpen) {
      // Stop rest timer immediately when the sheet closes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimer((prev) => (prev.open ? { ...prev, open: false } : prev));
    }
  }, [sheetOpen]);

  function applyTemplate(tpl: WorkoutTemplateDto) {
    const built = buildSetsFromTemplate(tpl, unitSystem);
    nextKeyRef.current = built.reduce((max, s) => Math.max(max, s.key), 0) + 1;
    setSelectedTemplateId(tpl.id);
    setTitle(tpl.name);
    setCategory(tpl.category as Category);
    setActivityType(tpl.category);
    setDuration("45");
    setSets(built);
    setSaveAsTemplate(false);
    setPickerSetKey(null);
    setGuideSetKey(null);
  }

  function startRestTimer(seconds: number) {
    const safe = seconds > 0 ? seconds : 90;
    setTimer((prev) => ({
      open: true,
      seconds: safe,
      triggerKey: prev.triggerKey + 1,
    }));
  }

  function addSet() {
    if (sets.length >= MAX_SETS) return;
    const key = nextKeyRef.current++;
    setSets((prev) => {
      if (prev.length >= MAX_SETS) return prev;
      const last = prev.at(-1);
      return [
        ...prev,
        {
          key,
          exerciseName: last?.exerciseName ?? "",
          reps: last?.reps ?? "8",
          weight: last?.weight ?? "",
          rpe: last?.rpe ?? "",
          isWarmup: false,
          restSeconds: last?.restSeconds ?? "90",
          completed: false,
        },
      ];
    });
  }

  async function submit() {
    const durationMinutes = Math.round(Number(duration) || 0);
    if (durationMinutes <= 0) throw new Error("Enter a duration above 0 minutes");
    if (durationMinutes > 1440) {
      throw new Error("Duration must be 1,440 minutes or less");
    }

    const countByExercise = new Map<string, number>();
    const setsPayload = sets.map((set) => {
      const exerciseName = set.exerciseName.trim();
      const setNumber = (countByExercise.get(exerciseName.toLowerCase()) ?? 0) + 1;
      countByExercise.set(exerciseName.toLowerCase(), setNumber);
      const parsedRest = Number(set.restSeconds);
      const weightKg =
        set.initialWeightKg !== undefined && set.weight === set.initialWeight
          ? set.initialWeightKg
          : toCanonicalWeightKg(Number(set.weight) || 0, unitSystem);
      return {
        exerciseName,
        setNumber,
        reps: Math.max(0, Math.round(Number(set.reps) || 0)),
        weightKg,
        rpe: set.rpe ? Number(set.rpe) : null,
        isWarmup: set.isWarmup,
        restSeconds:
          set.restSeconds.trim() !== "" && Number.isFinite(parsedRest)
            ? Math.max(0, Math.round(parsedRest))
            : null,
      };
    });

    const distanceValue = Number(distance) || 0;
    const distanceMeters =
      initialLog &&
      initialLog.distanceMeters !== null &&
      distance === initialDistanceStr
        ? initialLog.distanceMeters
        : distanceValue > 0
          ? toCanonicalDistanceMeters(distanceValue, unitSystem)
          : null;
    const cleanTitle = title.trim();
    const basePayload = {
      title: cleanTitle,
      category,
      activityType: activityType.trim() || category,
      durationMinutes,
      intensity,
      caloriesBurned: calories ? Math.round(Number(calories)) : null,
      distanceMeters,
      templateId: selectedTemplateId,
      notes: notes.trim() || null,
    };

    if (initialLog) {
      const parsed = new Date(startedAt);
      if (Number.isNaN(parsed.getTime())) throw new Error("Enter a valid time");
      await updateLog(
        "exercise",
        initialLog.id,
        {
          ...basePayload,
          startedAt: parsed.toISOString(),
          sets: setsPayload,
        },
        (res) =>
          res.prCount && res.prCount > 0
            ? `${cleanTitle} updated · ${res.prCount} new ${res.prCount === 1 ? "PR" : "PRs"}`
            : `${cleanTitle} updated`
      );
    } else {
      await createLog(
        "exercise",
        {
          ...basePayload,
          startedAt: logTimestamp(),
          sets: setsPayload.length > 0 ? setsPayload : undefined,
        },
        (res) =>
          res.prCount && res.prCount > 0
            ? `${cleanTitle} logged · ${res.prCount} new ${res.prCount === 1 ? "PR" : "PRs"}`
            : `${cleanTitle} logged`
      );

      if (
        saveAsTemplate &&
        setsPayload.length > 0 &&
        !selectedTemplateId &&
        !templateSavedRef.current
      ) {
        const workingSets = setsPayload.filter((s) => !s.isWarmup);
        const sourceSets = workingSets.length > 0 ? workingSets : setsPayload;
        const grouped = new Map<
          string,
          {
            exerciseName: string;
            targetSets: number;
            targetReps: number;
            targetWeightKg: number | null;
            restSeconds: number | null;
          }
        >();
        for (const s of sourceSets) {
          const key = normalizeExerciseName(s.exerciseName);
          if (!key) continue;
          const curr = grouped.get(key);
          if (!curr) {
            if (grouped.size >= 50) continue;
            grouped.set(key, {
              exerciseName: s.exerciseName,
              targetSets: 1,
              targetReps: Math.min(500, Math.max(1, s.reps)),
              targetWeightKg: s.weightKg > 0 ? s.weightKg : null,
              restSeconds: s.restSeconds ?? 90,
            });
          } else {
            curr.targetSets = Math.min(30, curr.targetSets + 1);
            if (s.weightKg > (curr.targetWeightKg ?? 0)) {
              curr.targetWeightKg = s.weightKg;
            }
          }
        }
        const templateExercises = [...grouped.values()];
        if (templateExercises.length > 0) {
          templateSavedRef.current = true;
          await saveTemplate({
            name: cleanTitle,
            category,
            exercises: templateExercises.map((ex, index) => ({
              ...ex,
              sortOrder: index,
            })),
          });
        }
      }
    }
    setTimer((prev) => ({ ...prev, open: false }));
    onDone();
  }

  return (
    <SheetForm
      submitLabel={initialLog ? "Save changes" : "Log workout"}
      onSubmit={submit}
      topSlot={
        <RestTimer
          open={timer.open}
          initialSeconds={timer.seconds}
          triggerKey={timer.triggerKey}
          onDismiss={() => setTimer((prev) => ({ ...prev, open: false }))}
        />
      }
    >
      {!initialLog && templates.length > 0 ? (
        <div>
          <p className="mb-1.5 px-1 text-foot font-semibold text-secondary">
            Templates
          </p>
          <ChipRow label="Templates">
            {templates.map((tpl) => (
              <Chip
                key={tpl.id}
                selected={selectedTemplateId === tpl.id}
                icon={CATEGORY_ICONS[tpl.category]}
                onClick={() => applyTemplate(tpl)}
              >
                {tpl.name}
              </Chip>
            ))}
          </ChipRow>
        </div>
      ) : null}

      <div className="pt-2">
        <HeroNumberInput
          id="workout-duration"
          label="Duration"
          unit="min"
          step="1"
          min={1}
          max={1440}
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
          max={unitSystem === "imperial" ? 621 : 1000}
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
        {initialLog ? (
          <DateTimeRow
            label="Time"
            value={startedAt}
            todayStr={todayStr}
            open={openPicker}
            onToggle={(part) => setOpenPicker((prev) => (prev === part ? null : part))}
            onChange={setStartedAt}
          />
        ) : null}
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
                unitSystem={unitSystem}
                category={category}
                pickerOpen={pickerSetKey === set.key}
                guideOpen={guideSetKey === set.key}
                onTogglePicker={() => {
                  setGuideSetKey(null);
                  setPickerSetKey((curr) => (curr === set.key ? null : set.key));
                }}
                onToggleGuide={() => {
                  setPickerSetKey(null);
                  setGuideSetKey((curr) => (curr === set.key ? null : set.key));
                }}
                onChange={(patch) =>
                  setSets((prev) =>
                    prev.map((row) =>
                      row.key === set.key ? { ...row, ...patch } : row
                    )
                  )
                }
                onToggleComplete={() => {
                  const nextCompleted = !set.completed;
                  setSets((prev) =>
                    prev.map((row) =>
                      row.key === set.key ? { ...row, completed: nextCompleted } : row
                    )
                  );
                  if (nextCompleted) {
                    startRestTimer(Number(set.restSeconds) || 90);
                  }
                }}
                onRemove={() => {
                  setPickerSetKey((curr) => (curr === set.key ? null : curr));
                  setGuideSetKey((curr) => (curr === set.key ? null : curr));
                  setSets((prev) => prev.filter((row) => row.key !== set.key));
                }}
              />
            ))}
          </Group>
        ) : null}
        <div className="flex gap-2">
          <Button
            variant="quiet"
            disabled={sets.length >= MAX_SETS}
            onClick={addSet}
            className="flex-1"
          >
            <Plus weight="bold" className="size-4" aria-hidden="true" />
            Add set
          </Button>
          <Button
            variant="quiet"
            onClick={() =>
              timer.open
                ? setTimer((prev) => ({ ...prev, open: false }))
                : startRestTimer(90)
            }
          >
            <Timer weight="bold" className="size-4" aria-hidden="true" />
            Rest
          </Button>
        </div>
        <Collapsible open={!initialLog && sets.length > 0 && !selectedTemplateId}>
          <Group>
            <SwitchRow
              label="Save as template"
              checked={saveAsTemplate}
              onChange={setSaveAsTemplate}
            />
          </Group>
        </Collapsible>
      </div>
    </SheetForm>
  );
}
