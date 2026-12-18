"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Download, Settings, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import {
  displayVolumeValue,
  toCanonicalVolumeMl,
  type UnitSystem,
} from "@/lib/health/units";
import type { UserPreferencesDto } from "@/lib/types";

export function SettingsClient() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [unitSystem, setUnitSystem] = useState<UnitSystem>("metric");
  const [timezone, setTimezone] = useState("UTC");
  const [waterGoalDisplay, setWaterGoalDisplay] = useState("2500");
  const [calorieGoalKcal, setCalorieGoalKcal] = useState("2000");
  const [proteinGoalG, setProteinGoalG] = useState("150");
  const [carbsGoalG, setCarbsGoalG] = useState("200");
  const [fatGoalG, setFatGoalG] = useState("65");
  const [exerciseGoalMinutes, setExerciseGoalMinutes] = useState("30");
  const [sleepGoalHours, setSleepGoalHours] = useState("8");
  const [dynamicHydrationEnabled, setDynamicHydrationEnabled] = useState(true);
  const [hydrationMlPerExerciseMin, setHydrationMlPerExerciseMin] = useState("12");

  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/preferences", { cache: "no-store" });
        if (!res.ok) return;
        const json: { preferences: UserPreferencesDto } = await res.json();
        const p = json.preferences;
        setUnitSystem(p.unitSystem);
        setTimezone(p.timezone);
        setWaterGoalDisplay(String(displayVolumeValue(p.waterGoalMl, p.unitSystem)));
        setCalorieGoalKcal(String(p.calorieGoalKcal));
        setProteinGoalG(String(p.proteinGoalG));
        setCarbsGoalG(String(p.carbsGoalG));
        setFatGoalG(String(p.fatGoalG));
        setExerciseGoalMinutes(String(p.exerciseGoalMinutes));
        setSleepGoalHours(String(Math.round((p.sleepGoalMinutes / 60) * 10) / 10));
        setDynamicHydrationEnabled(p.dynamicHydrationEnabled);
        setHydrationMlPerExerciseMin(String(p.hydrationMlPerExerciseMin));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function handleUnitSwitch(nextUnit: UnitSystem) {
    if (nextUnit === unitSystem) return;
    const currentMl = toCanonicalVolumeMl(Number(waterGoalDisplay) || 2500, unitSystem);
    setUnitSystem(nextUnit);
    setWaterGoalDisplay(String(displayVolumeValue(currentMl, nextUnit)));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);

    try {
      const waterGoalMl = toCanonicalVolumeMl(
        Number(waterGoalDisplay) || 2500,
        unitSystem
      );
      const sleepGoalMinutes = Math.round((Number(sleepGoalHours) || 8) * 60);

      const res = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitSystem,
          timezone: timezone.trim() || "UTC",
          waterGoalMl,
          calorieGoalKcal: Math.round(Number(calorieGoalKcal) || 2000),
          proteinGoalG: Math.round(Number(proteinGoalG) || 150),
          carbsGoalG: Math.round(Number(carbsGoalG) || 200),
          fatGoalG: Math.round(Number(fatGoalG) || 65),
          exerciseGoalMinutes: Math.round(Number(exerciseGoalMinutes) || 30),
          sleepGoalMinutes,
          dynamicHydrationEnabled,
          hydrationMlPerExerciseMin: Math.round(
            Number(hydrationMlPerExerciseMin) || 0
          ),
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setErrorMsg(body.error || "Could not save settings");
        return;
      }

      setSavedMsg("Preferences saved.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm !== "DELETE") return;
    setDeleting(true);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (res.ok) {
        router.push("/login");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <Card className="h-64 animate-pulse bg-zinc-100/70 dark:bg-zinc-900/70">
        <div />
      </Card>
    );
  }

  const waterUnitLabel = unitSystem === "imperial" ? "fl oz" : "ml";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Settings className="h-6 w-6 text-zinc-600 dark:text-zinc-300" />
          Settings & Data
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Units, daily targets, data export, and account
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Units & Daily Goals</CardTitle>
        </CardHeader>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="pref-unit">Measurement System</Label>
              <Select
                id="pref-unit"
                value={unitSystem}
                onChange={(e) => handleUnitSwitch(e.target.value as UnitSystem)}
              >
                <option value="metric">Metric (ml, kg, km, kcal)</option>
                <option value="imperial">Imperial (fl oz, lb, mi, kcal)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="pref-tz">Timezone (IANA)</Label>
              <Input
                id="pref-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="UTC or America/New_York"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="pref-water">Water Goal ({waterUnitLabel})</Label>
              <Input
                id="pref-water"
                type="number"
                step="any"
                min={10}
                value={waterGoalDisplay}
                onChange={(e) => setWaterGoalDisplay(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pref-exercise">Exercise Goal (minutes)</Label>
              <Input
                id="pref-exercise"
                type="number"
                min={5}
                value={exerciseGoalMinutes}
                onChange={(e) => setExerciseGoalMinutes(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pref-sleep">Sleep Goal (hours)</Label>
              <Input
                id="pref-sleep"
                type="number"
                step="0.5"
                min={1}
                max={16}
                value={sleepGoalHours}
                onChange={(e) => setSleepGoalHours(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <Label htmlFor="pref-cal">Calories (kcal)</Label>
              <Input
                id="pref-cal"
                type="number"
                min={500}
                value={calorieGoalKcal}
                onChange={(e) => setCalorieGoalKcal(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pref-protein">Protein (g)</Label>
              <Input
                id="pref-protein"
                type="number"
                min={10}
                value={proteinGoalG}
                onChange={(e) => setProteinGoalG(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pref-carbs">Carbs (g)</Label>
              <Input
                id="pref-carbs"
                type="number"
                min={10}
                value={carbsGoalG}
                onChange={(e) => setCarbsGoalG(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pref-fat">Fat (g)</Label>
              <Input
                id="pref-fat"
                type="number"
                min={10}
                value={fatGoalG}
                onChange={(e) => setFatGoalG(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={dynamicHydrationEnabled}
                  onChange={(e) => setDynamicHydrationEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-sky-500"
                />
                Smart Hydration: increase daily water target when exercising
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">ml per workout min:</span>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={hydrationMlPerExerciseMin}
                  onChange={(e) => setHydrationMlPerExerciseMin(e.target.value)}
                  className="w-24"
                />
              </div>
            </div>
          </div>

          {savedMsg ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              {savedMsg}
            </div>
          ) : null}

          {errorMsg ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Preferences"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Data Export */}
      <Card>
        <CardHeader>
          <CardTitle>Export Your Data</CardTitle>
        </CardHeader>
        <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
          Download a full archive of your water, nutrition, exercise, workout
          sets, and sleep logs at any time.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href="/api/export?format=json" download>
            <Button type="button" variant="secondary">
              <Download className="h-4 w-4" />
              Export JSON
            </Button>
          </a>
          <a href="/api/export?format=csv" download>
            <Button type="button" variant="secondary">
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </a>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-200/80 dark:border-red-900/50">
        <CardHeader>
          <CardTitle className="text-red-600 dark:text-red-400">
            Danger Zone — Delete Account
          </CardTitle>
        </CardHeader>
        <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
          Permanently deletes your account and all tracked health data. This
          action cannot be undone.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            placeholder='Type "DELETE" to confirm'
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            className="sm:max-w-xs"
          />
          <Button
            type="button"
            variant="danger"
            disabled={deleteConfirm !== "DELETE" || deleting}
            onClick={handleDeleteAccount}
          >
            <Trash2 className="h-4 w-4" />
            {deleting ? "Deleting..." : "Delete Account"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
