"use client";

import { useState } from "react";
import { MEAL_TYPES, type MealType } from "@/lib/validators/food";
import { useDay } from "@/components/day/day-provider";
import {
  FieldRow,
  Group,
  HeroNumberInput,
  Segmented,
  SwitchRow,
} from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { SheetForm } from "./sheet-form";

const MEAL_OPTIONS = MEAL_TYPES.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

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
}: {
  onDone: () => void;
  meal?: MealType;
}) {
  const { createLog, logTimestamp } = useDay();
  const [name, setName] = useState("");
  const [mealType, setMealType] = useState<MealType>(meal ?? mealForNow);
  const [calories, setCalories] = useState("");
  const [macros, setMacros] = useState({ proteinG: "", carbsG: "", fatG: "" });
  const [notes, setNotes] = useState("");
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);

  async function submit() {
    await createLog(
      "food",
      {
        mealType,
        name: name.trim(),
        calories: Math.max(0, Math.round(Number(calories) || 0)),
        proteinG: toGrams(macros.proteinG),
        carbsG: toGrams(macros.carbsG),
        fatG: toGrams(macros.fatG),
        loggedAt: logTimestamp(),
        notes: notes.trim() || null,
        saveAsFavorite,
      },
      `${name.trim()} logged`
    );
    onDone();
  }

  return (
    <SheetForm submitLabel="Log meal" onSubmit={submit}>
      <div className="pt-4">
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
            className="cursor-text rounded-2xl bg-group px-3.5 py-3"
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
    </SheetForm>
  );
}
