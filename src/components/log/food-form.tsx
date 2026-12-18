"use client";

import { useState } from "react";
import { toLocalDateTimeInput } from "@/lib/health/dates";
import { scaleNutrition } from "@/lib/health/nutrition";
import type { FoodLogDto, NutritionItemDto } from "@/lib/types";
import { MEAL_TYPES, type MealType } from "@/lib/validators/food";
import { useDay } from "@/components/day/day-provider";
import {
  Chip,
  FieldRow,
  Group,
  HeroNumberInput,
  Segmented,
  SwitchRow,
} from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { Collapsible, ViewSwap } from "@/components/ui/motion";
import { DateTimeRow, type DateTimePart } from "./date-time-row";
import { NutritionSearch } from "./nutrition-search";
import { SheetForm } from "./sheet-form";

const MEAL_OPTIONS = MEAL_TYPES.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

const TAB_OPTIONS = [
  { value: "manual", label: "Manual" },
  { value: "search", label: "Search" },
] as const;

const SERVING_PRESETS = [0.5, 1, 1.5, 2] as const;

function mealForNow(): MealType {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 18 && hour < 22) return "dinner";
  return "snack";
}

const MACROS = [
  { key: "proteinG", label: "Protein", className: "text-protein" },
  { key: "carbsG", label: "Carbs", className: "text-carbs" },
  { key: "fatG", label: "Fat", className: "text-fat" },
] as const;

function toGrams(value: string): number {
  return Math.max(0, Number(value) || 0);
}

export function FoodForm({
  onDone,
  meal,
  initialTab = "manual",
  initialLog,
}: {
  onDone: () => void;
  meal?: MealType;
  initialTab?: "manual" | "search";
  initialLog?: FoodLogDto;
}) {
  const { createLog, updateLog, logTimestamp, todayStr } = useDay();
  const [tab, setTab] = useState<"manual" | "search">(initialLog ? "manual" : initialTab);
  const [selectedBase, setSelectedBase] = useState<NutritionItemDto | null>(null);
  const [lastBase, setLastBase] = useState<NutritionItemDto | null>(null);
  if (selectedBase && selectedBase !== lastBase) setLastBase(selectedBase);
  const [servings, setServings] = useState(() =>
    initialLog ? String(initialLog.servings) : "1"
  );

  const [name, setName] = useState(initialLog?.name ?? "");
  const [mealType, setMealType] = useState<MealType>(
    (initialLog?.mealType as MealType) ?? meal ?? mealForNow
  );
  const [calories, setCalories] = useState(() =>
    initialLog ? String(initialLog.calories) : ""
  );
  const [macros, setMacros] = useState(() => ({
    proteinG: initialLog && initialLog.proteinG > 0 ? String(initialLog.proteinG) : "",
    carbsG: initialLog && initialLog.carbsG > 0 ? String(initialLog.carbsG) : "",
    fatG: initialLog && initialLog.fatG > 0 ? String(initialLog.fatG) : "",
  }));
  const [fiberG, setFiberG] = useState(() =>
    initialLog && initialLog.fiberG > 0 ? String(initialLog.fiberG) : ""
  );
  const [notes, setNotes] = useState(initialLog?.notes ?? "");
  const [loggedAt, setLoggedAt] = useState(() =>
    initialLog ? toLocalDateTimeInput(initialLog.loggedAt) : ""
  );
  const [openPicker, setOpenPicker] = useState<DateTimePart | null>(null);
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);

  function applyServingCount(base: NutritionItemDto, nextServingsText: string) {
    setServings(nextServingsText);
    const parsed = Number(nextServingsText);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const scaled = scaleNutrition(base, parsed);
    setCalories(String(scaled.calories));
    setMacros({
      proteinG: String(scaled.proteinG),
      carbsG: String(scaled.carbsG),
      fatG: String(scaled.fatG),
    });
    setFiberG(scaled.fiberG > 0 ? String(scaled.fiberG) : "");
  }

  function handleSelectFood(item: NutritionItemDto) {
    const label = item.brand
      ? `${item.name} (${item.brand})`.slice(0, 120)
      : item.name.slice(0, 120);
    setSelectedBase(item);
    setName(label);
    applyServingCount(item, "1");
    setTab("manual");
  }

  function clearSelectedFood() {
    setSelectedBase(null);
    setServings("1");
  }

  async function submit() {
    const parsedServings = Number(servings);
    const safeServings =
      Number.isFinite(parsedServings) && parsedServings > 0
        ? Math.min(100, parsedServings)
        : 1;

    const basePayload = {
      mealType,
      name: name.trim(),
      calories: Math.max(0, Math.round(Number(calories) || 0)),
      proteinG: toGrams(macros.proteinG),
      carbsG: toGrams(macros.carbsG),
      fatG: toGrams(macros.fatG),
      fiberG: toGrams(fiberG),
      servingSize: selectedBase
        ? selectedBase.servingSize
        : (initialLog?.servingSize ?? null),
      servingUnit: selectedBase
        ? selectedBase.servingUnit
        : (initialLog?.servingUnit ?? null),
      servings: safeServings,
      fdcId: selectedBase?.fdcId ?? initialLog?.fdcId ?? null,
      barcode: selectedBase?.barcode ?? initialLog?.barcode ?? null,
      notes: notes.trim() || null,
    };

    if (initialLog) {
      const parsed = new Date(loggedAt);
      if (Number.isNaN(parsed.getTime())) throw new Error("Enter a valid time");
      await updateLog(
        "food",
        initialLog.id,
        {
          ...basePayload,
          loggedAt: parsed.toISOString(),
        },
        "Meal updated"
      );
    } else {
      await createLog(
        "food",
        {
          ...basePayload,
          loggedAt: logTimestamp(),
          saveAsFavorite,
        },
        `${name.trim()} logged`
      );
    }
    onDone();
  }

  return (
    <SheetForm
      submitLabel={initialLog ? "Save changes" : "Log meal"}
      onSubmit={submit}
      hideSubmit={!initialLog && tab === "search"}
      topSlot={
        initialLog ? undefined : (
          <Segmented
            ariaLabel="Entry mode"
            options={TAB_OPTIONS}
            value={tab}
            onChange={setTab}
          />
        )
      }
    >
      <ViewSwap
        swapKey={tab}
        direction={tab === "search" ? "forward" : "back"}
        className="space-y-6"
      >
        {tab === "search" ? (
          <NutritionSearch onSelect={handleSelectFood} />
        ) : (
          <>
            <Collapsible open={Boolean(selectedBase)}>
              {lastBase ? (
                <div className="space-y-3 rounded-2xl bg-group p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sub font-semibold">
                        {lastBase.servingLabel ??
                          `${lastBase.servingSize} ${lastBase.servingUnit}`}
                      </p>
                      <p className="text-foot text-secondary">
                        {lastBase.source === "openfoodfacts"
                          ? "Open Food Facts"
                          : "USDA FoodData Central"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedFood}
                      className="shrink-0 rounded-full bg-fill px-3 py-1 text-foot font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {SERVING_PRESETS.map((preset) => (
                      <Chip
                        key={preset}
                        selected={Number(servings) === preset}
                        onClick={() => applyServingCount(lastBase, String(preset))}
                        className="h-9 px-3 text-foot"
                      >
                        {preset}×
                      </Chip>
                    ))}
                    <label className="ml-auto flex h-9 cursor-text items-center gap-1.5 rounded-full bg-fill px-3">
                      <span className="text-foot text-secondary">Servings</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0.1}
                        max={100}
                        step="any"
                        aria-label="Servings"
                        value={servings}
                        onChange={(e) => applyServingCount(lastBase, e.target.value)}
                        className="w-14 bg-transparent text-right text-sub font-semibold tabular-nums outline-none"
                      />
                    </label>
                  </div>
                </div>
              ) : null}
            </Collapsible>

            <div className="pt-2">
              <HeroNumberInput
                id="meal-calories"
                label="Calories"
                unit="kcal"
                placeholder="0"
                value={calories}
                onChange={setCalories}
                className="text-food"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {MACROS.map((macro) => (
                <label
                  key={macro.key}
                  htmlFor={`meal-${macro.key}`}
                  className="cursor-text rounded-2xl bg-group px-3.5 py-3 transition-colors duration-150 focus-within:bg-fill"
                >
                  <span className={cn("block text-foot font-semibold", macro.className)}>
                    {macro.label}
                  </span>
                  <span className="flex items-baseline gap-1">
                    <input
                      id={`meal-${macro.key}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={2000}
                      step="any"
                      placeholder="0"
                      value={macros[macro.key]}
                      onChange={(e) =>
                        setMacros((prev) => ({ ...prev, [macro.key]: e.target.value }))
                      }
                      className="w-full min-w-0 bg-transparent text-title font-bold tabular-nums outline-none placeholder:text-secondary"
                    />
                    <span className="text-sub text-secondary">g</span>
                  </span>
                </label>
              ))}
            </div>
            <Segmented
              ariaLabel="Meal"
              options={MEAL_OPTIONS}
              value={mealType}
              onChange={setMealType}
            />
            <Group>
              <FieldRow
                id="meal-name"
                label="Name"
                placeholder="Chicken rice bowl"
                required
                pattern=".*\S.*"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <FieldRow
                id="meal-fiber"
                label="Fiber"
                unit="g"
                type="number"
                inputMode="decimal"
                min={0}
                max={500}
                step="any"
                placeholder="0"
                value={fiberG}
                onChange={(e) => setFiberG(e.target.value)}
              />
              {initialLog ? (
                <DateTimeRow
                  label="Time"
                  value={loggedAt}
                  todayStr={todayStr}
                  open={openPicker}
                  onToggle={(part) => setOpenPicker((prev) => (prev === part ? null : part))}
                  onChange={setLoggedAt}
                />
              ) : null}
              <FieldRow
                id="meal-note"
                label="Note"
                placeholder="Optional"
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              {initialLog ? null : (
                <SwitchRow
                  label="Save to favorites"
                  checked={saveAsFavorite}
                  onChange={setSaveAsFavorite}
                />
              )}
            </Group>
          </>
        )}
      </ViewSwap>
    </SheetForm>
  );
}
