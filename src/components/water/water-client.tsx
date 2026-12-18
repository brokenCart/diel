"use client";

import { useCallback, useEffect, useState } from "react";
import { Droplets, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DateNavigator } from "@/components/ui/date-navigator";
import { Input, Label, Select } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress-ring";
import { getTodayDateStr } from "@/lib/health/dates";
import {
  BEVERAGE_FACTORS,
  BEVERAGE_LABELS,
  BEVERAGE_TYPES,
  computeEffectiveMl,
  type BeverageType,
} from "@/lib/health/hydration";
import {
  displayVolumeValue,
  formatVolume,
  toCanonicalVolumeMl,
} from "@/lib/health/units";
import type { DashboardResponseDto, WaterPresetDto } from "@/lib/types";

function buildIsoForDate(dateStr: string): string {
  const todayStr = getTodayDateStr(new Date().getTimezoneOffset());
  if (dateStr === todayStr) return new Date().toISOString();
  const now = new Date();
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes()).toISOString();
}

export function WaterClient() {
  const [dateStr, setDateStr] = useState(() =>
    getTodayDateStr(typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0)
  );
  const [data, setData] = useState<DashboardResponseDto | null>(null);
  const [amountInput, setAmountInput] = useState("250");
  const [beverageType, setBeverageType] = useState<BeverageType>("water");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [presetLabel, setPresetLabel] = useState("");
  const [presetAmount, setPresetAmount] = useState("350");
  const [presetBeverage, setPresetBeverage] = useState<BeverageType>("water");
  const [showPresetForm, setShowPresetForm] = useState(false);

  const loadData = useCallback(async (targetDate: string) => {
    const tzOffset = new Date().getTimezoneOffset();
    const res = await fetch(
      `/api/dashboard?date=${encodeURIComponent(targetDate)}&tzOffset=${tzOffset}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const json: DashboardResponseDto = await res.json();
      setData(json);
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
  const unitLabel = unitSystem === "imperial" ? "fl oz" : "ml";
  const parsedAmount = Number(amountInput) || 0;
  const canonicalMlPreview = toCanonicalVolumeMl(parsedAmount, unitSystem);
  const { hydrationFactor, effectiveMl: previewEffectiveMl } = computeEffectiveMl(
    canonicalMlPreview,
    beverageType
  );

  async function logWater(amountMl: number, drinkType: string, logNotes?: string) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMl,
          beverageType: drinkType,
          loggedAt: buildIsoForDate(dateStr),
          notes: logNotes || null,
        }),
      });
      if (res.ok) {
        setNotes("");
        await loadData(dateStr);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (canonicalMlPreview <= 0) return;
    await logWater(canonicalMlPreview, beverageType, notes.trim());
  }

  async function handleDeleteLog(id: string) {
    const res = await fetch(`/api/water/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData(dateStr);
    }
  }

  async function handleCreatePreset(e: React.FormEvent) {
    e.preventDefault();
    const canonicalMl = toCanonicalVolumeMl(Number(presetAmount) || 0, unitSystem);
    if (!presetLabel.trim() || canonicalMl <= 0) return;

    const res = await fetch("/api/water/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: presetLabel.trim(),
        amountMl: canonicalMl,
        beverageType: presetBeverage,
      }),
    });
    if (res.ok) {
      setPresetLabel("");
      setShowPresetForm(false);
      await loadData(dateStr);
    }
  }

  async function handleDeletePreset(preset: WaterPresetDto) {
    const res = await fetch(`/api/water/presets?id=${preset.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadData(dateStr);
    }
  }

  const waterSummary = data?.summary.water;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Droplets className="h-6 w-6 text-sky-500" />
            Water & Hydration
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Hydration multipliers and exercise-adjusted goals
          </p>
        </div>
        <DateNavigator dateStr={dateStr} onChange={setDateStr} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Progress Summary */}
        <Card className="flex flex-col items-center justify-center text-center">
          <ProgressRing
            value={waterSummary?.effectiveMl ?? 0}
            max={waterSummary?.effectiveGoalMl ?? 2500}
            size={156}
            strokeWidth={12}
            colorClass="text-sky-500"
          >
            <div className="text-2xl font-bold">
              {waterSummary
                ? Math.round(
                    (waterSummary.effectiveMl /
                      Math.max(1, waterSummary.effectiveGoalMl)) *
                      100
                  )
                : 0}
              %
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Hydrated
            </div>
          </ProgressRing>

          <div className="mt-4 space-y-1">
            <div className="text-lg font-bold">
              {formatVolume(waterSummary?.effectiveMl ?? 0, unitSystem)}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Raw volume: {formatVolume(waterSummary?.totalMl ?? 0, unitSystem)}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Base goal: {formatVolume(waterSummary?.baseGoalMl ?? 2500, unitSystem)}
              {waterSummary && waterSummary.exerciseBonusMl > 0
                ? ` + ${formatVolume(waterSummary.exerciseBonusMl, unitSystem)} exercise`
                : ""}
            </div>
          </div>
        </Card>

        {/* Quick Presets + Custom Form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Quick Log</CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowPresetForm((v) => !v)}
            >
              {showPresetForm ? "Close presets" : "Manage presets"}
            </Button>
          </CardHeader>

          <div className="mb-5 flex flex-wrap gap-2">
            {(data?.presets ?? []).map((preset) => (
              <div key={preset.id} className="inline-flex items-center gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={submitting}
                  onClick={() => logWater(preset.amountMl, preset.beverageType)}
                >
                  <Plus className="h-3.5 w-3.5 text-sky-500" />
                  <span>{preset.label}</span>
                  <span className="text-zinc-400">
                    ({displayVolumeValue(preset.amountMl, unitSystem)} {unitLabel})
                  </span>
                </Button>
                {showPresetForm ? (
                  <button
                    type="button"
                    onClick={() => handleDeletePreset(preset)}
                    className="rounded-lg p-1 text-zinc-400 hover:text-red-500 cursor-pointer"
                    aria-label={`Delete ${preset.label}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          {showPresetForm ? (
            <form
              onSubmit={handleCreatePreset}
              className="mb-5 grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-4"
            >
              <Input
                placeholder="Label (e.g. Shaker)"
                value={presetLabel}
                onChange={(e) => setPresetLabel(e.target.value)}
                required
              />
              <Input
                type="number"
                step="any"
                min={1}
                placeholder={`Amount (${unitLabel})`}
                value={presetAmount}
                onChange={(e) => setPresetAmount(e.target.value)}
                required
              />
              <Select
                value={presetBeverage}
                onChange={(e) => setPresetBeverage(e.target.value as BeverageType)}
              >
                {BEVERAGE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {BEVERAGE_LABELS[type]}
                  </option>
                ))}
              </Select>
              <Button type="submit" size="md">
                Add Preset
              </Button>
            </form>
          ) : null}

          <form onSubmit={handleCustomSubmit} className="space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="water-amount">Amount ({unitLabel})</Label>
                <Input
                  id="water-amount"
                  type="number"
                  step="any"
                  min={1}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="water-beverage">Beverage Type</Label>
                <Select
                  id="water-beverage"
                  value={beverageType}
                  onChange={(e) => setBeverageType(e.target.value as BeverageType)}
                >
                  {BEVERAGE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {BEVERAGE_LABELS[type]} ({BEVERAGE_FACTORS[type]}x)
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="water-notes">Notes (optional)</Label>
                <Input
                  id="water-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Post-run electrolytes"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Hydration factor: <strong>{hydrationFactor}x</strong> → Effective:{" "}
                <strong>{formatVolume(previewEffectiveMl, unitSystem)}</strong>
              </div>
              <Button type="submit" disabled={submitting}>
                Log Drink
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle>Hydration Log</CardTitle>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {waterSummary?.logs.length ?? 0} entries
          </span>
        </CardHeader>

        {!waterSummary || waterSummary.logs.length === 0 ? (
          <div className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No drinks logged for this date yet.
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {waterSummary.logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <Badge variant="water">
                    {BEVERAGE_LABELS[log.beverageType as BeverageType] ??
                      log.beverageType}
                  </Badge>
                  <div>
                    <div className="text-sm font-medium">
                      {formatVolume(log.amountMl, unitSystem)}
                      {log.effectiveMl !== log.amountMl ? (
                        <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                          ({formatVolume(log.effectiveMl, unitSystem)} effective)
                        </span>
                      ) : null}
                    </div>
                    {log.notes ? (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {log.notes}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <time className="text-xs text-zinc-400">
                    {new Date(log.loggedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                  <button
                    type="button"
                    onClick={() => handleDeleteLog(log.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800 cursor-pointer"
                    aria-label="Delete drink"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
