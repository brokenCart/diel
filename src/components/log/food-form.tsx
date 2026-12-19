"use client";

import { useState } from "react";
import { toLocalDateTimeInput } from "@/lib/health/dates";
import { scaleNutrition } from "@/lib/health/nutrition";
import type {
  AiMealEstimateItemDto,
  FoodLogDto,
  NutritionItemDto,
} from "@/lib/types";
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
import { AiMealLog, EMPTY_AI_MEAL_DRAFT, type AiMealDraft } from "./ai-meal-log";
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
  { value: "ai", label: "AI" },
] as const;

type FoodTab = (typeof TAB_OPTIONS)[number]["value"];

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
  sheetOpen = true,
}: {
  onDone: () => void;
  meal?: MealType;
  initialTab?: FoodTab;
  initialLog?: FoodLogDto;
  sheetOpen?: boolean;
}) {
  const { createLog, updateLog, logTimestamp, todayStr } = useDay();
  const [tab, setTab] = useState<FoodTab>(initialLog ? "manual" : initialTab);
  const [prevTab, setPrevTab] = useState<FoodTab>(tab);
  const [photoBroken, setPhotoBroken] = useState(false);
  const [selectedBase, setSelectedBase] = useState<NutritionItemDto | null>(null);
  const [lastBase, setLastBase] = useState<NutritionItemDto | null>(null);
  if (selectedBase && selectedBase !== lastBase) setLastBase(selectedBase);
  const [servings, setServings] = useState(() =>
    initialLog ? String(initialLog.servings) : "1"
  );
  const [aiDraft, setAiDraft] = useState<AiMealDraft>(EMPTY_AI_MEAL_DRAFT);
  /** Estimated item now open in the manual tab. */
  const [aiEditIndex, setAiEditIndex] = useState<number | null>(null);
  const [aiMeta, setAiMeta] = useState<{
    aiEstimated: boolean;
    photoUrl: string | null;
    source: "manual" | "ai";
    servingSize: number | null;
    servingUnit: string | null;
  }>(() => ({
    aiEstimated: Boolean(initialLog?.aiEstimated),
    photoUrl: initialLog?.photoUrl ?? null,
    source: initialLog?.source === "ai" ? "ai" : "manual",
    servingSize: initialLog?.servingSize ?? null,
    servingUnit: initialLog?.servingUnit ?? null,
  }));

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

  function handleTabChange(next: FoodTab) {
    setPrevTab(tab);
    setTab(next);
  }

  function handleAiDraftChange(patch: Partial<AiMealDraft>) {
    setAiDraft((prev) => ({ ...prev, ...patch }));
    if (patch.result !== undefined && aiEditIndex !== null) {
      setAiEditIndex(null);
      setAiMeta({
        aiEstimated: false,
        photoUrl: null,
        source: "manual",
        servingSize: null,
        servingUnit: null,
      });
    }
  }

  function clearAiEdit() {
    setAiEditIndex(null);
    setAiMeta({
      aiEstimated: false,
      photoUrl: null,
      source: "manual",
      servingSize: null,
      servingUnit: null,
    });
    setPhotoBroken(false);
  }

  function handleSelectFood(item: NutritionItemDto) {
    const label = item.brand
      ? `${item.name} (${item.brand})`.slice(0, 120)
      : item.name.slice(0, 120);
    setSelectedBase(item);
    setAiEditIndex(null);
    setPhotoBroken(false);
    setAiMeta({
      aiEstimated: false,
      photoUrl: null,
      source: "manual",
      servingSize: item.servingSize,
      servingUnit: item.servingUnit,
    });
    setName(label);
    applyServingCount(item, "1");
    handleTabChange("manual");
  }

  function handleEditAiItem(
    index: number,
    item: AiMealEstimateItemDto,
    meta: { mealType: MealType | null; photoUrl: string | null }
  ) {
    setSelectedBase(null);
    setAiEditIndex(index);
    setPhotoBroken(false);
    if (meta.mealType) setMealType(meta.mealType);
    setName(item.name);
    setCalories(String(item.calories));
    setMacros({
      proteinG: item.proteinG > 0 ? String(item.proteinG) : "",
      carbsG: item.carbsG > 0 ? String(item.carbsG) : "",
      fatG: item.fatG > 0 ? String(item.fatG) : "",
    });
    setFiberG(item.fiberG > 0 ? String(item.fiberG) : "");
    setServings(String(item.servings));
    setNotes(item.notes ?? "");
    setAiMeta({
      aiEstimated: true,
      photoUrl: meta.photoUrl,
      source: "ai",
      servingSize: item.servingSize,
      servingUnit: item.servingUnit,
    });
    handleTabChange("manual");
  }

  function clearSelectedFood() {
    setSelectedBase(null);
    setServings("1");
    setAiMeta((prev) => ({ ...prev, servingSize: null, servingUnit: null }));
  }

  /** Drops the saved item from the estimate. Returns true when others are still selected. */
  function finishAiItem(): boolean {
    const { result, selected } = aiDraft;
    if (aiEditIndex === null || !result) return false;
    const keep = (_: unknown, i: number) => i !== aiEditIndex;
    const nextSelected = selected.filter(keep);
    if (!nextSelected.some(Boolean)) return false;
    setAiDraft({
      ...aiDraft,
      result: { ...result, items: result.items.filter(keep) },
      selected: nextSelected,
    });
    setAiEditIndex(null);
    setSaveAsFavorite(false);
    handleTabChange("ai");
    return true;
  }

  async function submit(): Promise<void | "stay"> {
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
      servingSize: selectedBase ? selectedBase.servingSize : aiMeta.servingSize,
      servingUnit: selectedBase ? selectedBase.servingUnit : aiMeta.servingUnit,
      servings: safeServings,
      fdcId: selectedBase?.fdcId ?? initialLog?.fdcId ?? null,
      barcode: selectedBase?.barcode ?? initialLog?.barcode ?? null,
      aiEstimated: aiMeta.aiEstimated,
      photoUrl: aiMeta.photoUrl,
      source: aiMeta.source === "ai" ? ("ai" as const) : undefined,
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
      if (finishAiItem()) return "stay";
    }
    onDone();
  }

  return (
    <SheetForm
      submitLabel={initialLog ? "Save changes" : "Log meal"}
      onSubmit={submit}
      hideSubmit={!initialLog && tab !== "manual"}
      topSlot={
        initialLog ? undefined : (
          <Segmented
            ariaLabel="Entry mode"
            options={TAB_OPTIONS}
            value={tab}
            onChange={handleTabChange}
          />
        )
      }
    >
      <ViewSwap
        swapKey={tab}
        direction={
          TAB_OPTIONS.findIndex((opt) => opt.value === tab) <
          TAB_OPTIONS.findIndex((opt) => opt.value === prevTab)
            ? "back"
            : "forward"
        }
        className="space-y-6"
      >
        {tab === "search" ? (
          <NutritionSearch onSelect={handleSelectFood} sheetOpen={sheetOpen} />
        ) : tab === "ai" ? (
          <AiMealLog
            mealType={mealType}
            onMealTypeChange={setMealType}
            draft={aiDraft}
            onDraftChange={handleAiDraftChange}
            onEditItem={handleEditAiItem}
            onDone={onDone}
            sheetOpen={sheetOpen}
          />
        ) : (
          <>
            <Collapsible open={aiEditIndex !== null}>
              {aiEditIndex !== null ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-group px-4 py-3">
                  <p className="text-sub font-medium text-secondary">
                    Editing AI estimate item
                  </p>
                  <button
                    type="button"
                    onClick={clearAiEdit}
                    className="shrink-0 rounded-full bg-fill px-3 py-1 text-foot font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
                  >
                    Clear
                  </button>
                </div>
              ) : null}
            </Collapsible>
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
                        required={Boolean(selectedBase)}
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

            {aiMeta.photoUrl && !photoBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={aiMeta.photoUrl}
                alt="Meal photo"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setPhotoBroken(true)}
                className="max-h-48 w-full rounded-2xl bg-group object-cover"
              />
            ) : null}

            <div className="pt-2">
              <HeroNumberInput
                id="meal-calories"
                label="Calories"
                unit="kcal"
                placeholder="0"
                step="1"
                max={20000}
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
