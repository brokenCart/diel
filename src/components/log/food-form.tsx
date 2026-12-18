"use client";

import { useState } from "react";
import { scaleNutrition } from "@/lib/health/nutrition";
import type { NutritionItemDto } from "@/lib/types";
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
}: {
  onDone: () => void;
  meal?: MealType;
  initialTab?: "manual" | "search";
}) {
  const { createLog, logTimestamp } = useDay();
  const [tab, setTab] = useState<"manual" | "search">(initialTab);
  const [selectedBase, setSelectedBase] = useState<NutritionItemDto | null>(null);
  const [lastBase, setLastBase] = useState<NutritionItemDto | null>(null);
  if (selectedBase && selectedBase !== lastBase) setLastBase(selectedBase);
  const [servings, setServings] = useState("1");

  const [name, setName] = useState("");
  const [mealType, setMealType] = useState<MealType>(meal ?? mealForNow);
  const [calories, setCalories] = useState("");
  const [macros, setMacros] = useState({ proteinG: "", carbsG: "", fatG: "" });
  const [fiberG, setFiberG] = useState("");
  const [notes, setNotes] = useState("");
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

    await createLog(
      "food",
      {
        mealType,
        name: name.trim(),
        calories: Math.max(0, Math.round(Number(calories) || 0)),
        proteinG: toGrams(macros.proteinG),
        carbsG: toGrams(macros.carbsG),
        fatG: toGrams(macros.fatG),
        fiberG: toGrams(fiberG),
        servingSize: selectedBase ? selectedBase.servingSize : null,
        servingUnit: selectedBase ? selectedBase.servingUnit : null,
        servings: safeServings,
        fdcId: selectedBase?.fdcId ?? null,
        barcode: selectedBase?.barcode ?? null,
        loggedAt: logTimestamp(),
        notes: notes.trim() || null,
        saveAsFavorite,
      },
      `${name.trim()} logged`
    );
    onDone();
  }

  return (
    <SheetForm
      submitLabel="Log meal"
      onSubmit={submit}
      hideSubmit={tab === "search"}
      topSlot={
        <Segmented
          ariaLabel="Entry mode"
          options={TAB_OPTIONS}
          value={tab}
          onChange={setTab}
        />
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
              <FieldRow
                id="meal-note"
                label="Note"
                placeholder="Optional"
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <SwitchRow
                label="Save to favorites"
                checked={saveAsFavorite}
                onChange={setSaveAsFavorite}
              />
            </Group>
          </>
        )}
      </ViewSwap>
    </SheetForm>
  );
}
