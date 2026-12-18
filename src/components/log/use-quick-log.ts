"use client";

import { useState } from "react";
import { messageOf } from "@/lib/api-client";
import { formatVolume } from "@/lib/health/units";
import type { FavoriteMealDto, WaterPresetDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";

/** One-tap logging from water presets and favorite meals. */
export function useQuickLog() {
  const { createLog, logTimestamp, notifyError, unitSystem } = useDay();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      notifyError(messageOf(err, "Could not save entry"));
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    logPreset: (preset: WaterPresetDto) =>
      run(() =>
        createLog(
          "water",
          {
            amountMl: preset.amountMl,
            beverageType: preset.beverageType,
            loggedAt: logTimestamp(),
            notes: null,
          },
          `${formatVolume(preset.amountMl, unitSystem)} logged`
        )
      ),
    logFavorite: (meal: FavoriteMealDto) =>
      run(() =>
        createLog(
          "food",
          {
            mealType: meal.mealType,
            name: meal.name,
            calories: meal.calories,
            proteinG: meal.proteinG,
            carbsG: meal.carbsG,
            fatG: meal.fatG,
            fiberG: meal.fiberG,
            servingSize: meal.servingSize,
            servingUnit: meal.servingUnit,
            loggedAt: logTimestamp(),
          },
          `${meal.name} logged`
        )
      ),
  };
}
