"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { messageOf } from "@/lib/api-client";
import { formatNumber } from "@/lib/health/units";
import type {
  AiMealEstimateItemDto,
  AiMealEstimateResponseDto,
  AiSettingsDto,
} from "@/lib/types";
import { MEAL_TYPES, type MealType } from "@/lib/validators/food";
import { cn } from "@/lib/utils";
import { useDay } from "@/components/day/day-provider";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Group, Segmented, SwitchRow } from "@/components/ui/form";
import { Camera, Check, Sparkle, X } from "@/components/ui/icons";
import { Collapsible } from "@/components/ui/motion";

const MAX_PHOTO_DIMENSION = 1024;
const MAX_RAW_PHOTO_BYTES = 15 * 1024 * 1024;
const PHOTO_QUALITY = 0.82;
const MEAL_OPTIONS = MEAL_TYPES.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

const CONFIDENCE_LABELS: Record<AiMealEstimateItemDto["confidence"], string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

const CONFIDENCE_CLASSES: Record<AiMealEstimateItemDto["confidence"], string> = {
  high: "bg-emerald-500/15 text-food",
  medium: "bg-amber-500/15 text-carbs",
  low: "bg-fill text-secondary",
};

/** Held by the food form, so the estimate survives switching tabs. */
export interface AiMealDraft {
  text: string;
  imageDataUrl: string | null;
  savePhoto: boolean;
  result: AiMealEstimateResponseDto | null;
  selected: boolean[];
}

export const EMPTY_AI_MEAL_DRAFT: AiMealDraft = {
  text: "",
  imageDataUrl: null,
  savePhoto: false,
  result: null,
  selected: [],
};

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const scale = Math.min(
          1,
          MAX_PHOTO_DIMENSION / Math.max(img.width, img.height)
        );
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not process image"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", PHOTO_QUALITY));
      } catch {
        reject(new Error("Could not process image"));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image file"));
    };
    img.src = objectUrl;
  });
}

export function AiMealLog({
  mealType,
  onMealTypeChange,
  draft,
  onDraftChange,
  onEditItem,
  onDone,
  sheetOpen = true,
}: {
  mealType: MealType;
  onMealTypeChange: (next: MealType) => void;
  draft: AiMealDraft;
  onDraftChange: (patch: Partial<AiMealDraft>) => void;
  onEditItem: (
    index: number,
    item: AiMealEstimateItemDto,
    meta: { mealType: MealType | null; photoUrl: string | null }
  ) => void;
  onDone: () => void;
  sheetOpen?: boolean;
}) {
  const { createLog, logTimestamp, notify } = useDay();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [settings, setSettings] = useState<AiSettingsDto | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [missingKey, setMissingKey] = useState(false);
  const { text, imageDataUrl, savePhoto, result, selected } = draft;
  const [lastImage, setLastImage] = useState(imageDataUrl);
  if (imageDataUrl && imageDataUrl !== lastImage) setLastImage(imageDataUrl);
  const [estimating, setEstimating] = useState(false);
  const [logging, setLogging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);
  // Only a failed estimate can be retried. Other errors need a different action.
  const [canRetry, setCanRetry] = useState(false);

  useEffect(() => {
    if (!sheetOpen) {
      abortRef.current?.abort();
    }
  }, [sheetOpen]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/ai/settings", { cache: "no-store" });
        if (res.ok) {
          const body = (await res.json()) as AiSettingsDto;
          if (active) setSettings(body);
        }
      } catch {
        // Offline or unavailable.
      } finally {
        if (active) setSettingsLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const configured = missingKey ? false : settings ? settings.hasAiApiKey : true;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCanRetry(false);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setError("Choose a JPEG, PNG, or WebP photo");
      return;
    }
    if (file.size > MAX_RAW_PHOTO_BYTES) {
      setError("Choose a photo smaller than 15 MB");
      return;
    }
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      onDraftChange({ imageDataUrl: compressed });
    } catch (err) {
      setError(messageOf(err, "Could not read photo"));
    }
  }

  async function handleEstimate() {
    if (!text.trim() && !imageDataUrl) {
      setError("Enter a meal description or add a photo");
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setEstimating(true);
    setCanRetry(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: text.trim() || undefined,
          imageDataUrl: imageDataUrl ?? undefined,
          mealType,
          savePhoto: settings?.storageConfigured ? savePhoto : false,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<
        AiMealEstimateResponseDto & { error?: string }
      >;
      if (!res.ok) {
        if (res.status === 422) {
          setMissingKey(true);
          setCanRetry(false);
        }
        throw new Error(body.error || "Could not estimate meal nutrition");
      }
      if (abortRef.current !== controller) return;
      const next = body as AiMealEstimateResponseDto;
      if (next.mealType) onMealTypeChange(next.mealType as MealType);
      onDraftChange({ result: next, selected: next.items.map(() => true) });
      if (next.photoSaveFailed) {
        notify("Meal estimated. Photo could not be saved.");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof TypeError
          ? "Could not estimate meal. Check your connection."
          : messageOf(err, "Could not estimate meal nutrition")
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setEstimating(false);
      }
    }
  }

  async function handleLogSelected() {
    if (!result) return;
    const pickedIndices = result.items
      .map((_, idx) => (selected[idx] ? idx : -1))
      .filter((idx) => idx >= 0);
    if (pickedIndices.length === 0) return;

    setLogging(true);
    setCanRetry(false);
    setError(null);
    const timestamp = logTimestamp();
    const loggedIndices = new Set<number>();
    try {
      for (const idx of pickedIndices) {
        const item = result.items[idx];
        await createLog(
          "food",
          {
            mealType,
            name: item.name,
            calories: item.calories,
            proteinG: item.proteinG,
            carbsG: item.carbsG,
            fatG: item.fatG,
            fiberG: item.fiberG,
            servingSize: item.servingSize,
            servingUnit: item.servingUnit,
            servings: item.servings,
            loggedAt: timestamp,
            aiEstimated: true,
            photoUrl: result.photoUrl,
            source: "ai",
            notes: item.notes,
          },
          // Undo in this notice removes this item only.
          `${item.name} logged`
        );
        loggedIndices.add(idx);
      }
      onDone();
    } catch (err) {
      if (loggedIndices.size > 0) {
        // Remove already-logged items so retrying never creates duplicates.
        const keep = (_: unknown, idx: number) => !loggedIndices.has(idx);
        onDraftChange({
          result: { ...result, items: result.items.filter(keep) },
          selected: selected.filter(keep),
        });
      }
      setError(messageOf(err, "Could not log estimated meal"));
      setLogging(false);
    }
  }

  const chosenItems = result ? result.items.filter((_, idx) => selected[idx]) : [];
  const totalCalories = chosenItems.reduce((sum, item) => sum + item.calories, 0);
  const totalProtein = Math.round(
    chosenItems.reduce((sum, item) => sum + item.proteinG, 0) * 10
  ) / 10;
  const totalCarbs = Math.round(
    chosenItems.reduce((sum, item) => sum + item.carbsG, 0) * 10
  ) / 10;
  const totalFat = Math.round(
    chosenItems.reduce((sum, item) => sum + item.fatG, 0) * 10
  ) / 10;

  if ((settingsLoaded || missingKey) && !configured) {
    return (
      <div className="space-y-4 rounded-2xl bg-group p-5 text-center">
        <p className="text-headline font-semibold">API key required</p>
        <p className="text-sub text-secondary">
          Add your own API key in Settings to estimate meals from text or photos.
        </p>
        <Link
          href="/settings"
          onClick={onDone}
          className="inline-flex h-10 items-center justify-center rounded-full bg-label px-4 text-sub font-semibold text-inverse transition duration-150 ease-ios hover:opacity-90 active:scale-[var(--motion-scale-press)]"
        >
          Open Settings
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-group p-3.5">
        <textarea
          rows={3}
          maxLength={600}
          aria-label="Describe meal"
          placeholder="2 scrambled eggs, sourdough toast, black coffee"
          value={text}
          onChange={(e) => onDraftChange({ text: e.target.value })}
          className="w-full resize-none bg-transparent text-headline text-label outline-none placeholder:text-secondary"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <Button
            variant="quiet"
            onClick={() => fileInputRef.current?.click()}
            className="h-9"
          >
            <Camera weight="fill" className="size-4" aria-hidden="true" />
            {imageDataUrl ? "Replace photo" : "Add photo"}
          </Button>
          <span className="text-cap tabular-nums text-secondary">
            {text.length}/600
          </span>
        </div>
      </div>

      <Collapsible open={Boolean(imageDataUrl)}>
        {lastImage ? (
          <div className="space-y-2">
            <div className="relative overflow-hidden rounded-2xl bg-group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lastImage}
                alt="Meal preview"
                className="max-h-48 w-full object-cover"
              />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() =>
                  onDraftChange({ imageDataUrl: null, savePhoto: false })
                }
                className="absolute right-2.5 top-2.5 flex size-8 items-center justify-center rounded-full bg-label/80 text-inverse transition duration-150 ease-ios hover:bg-label active:scale-90"
              >
                <X weight="bold" className="size-4" aria-hidden="true" />
              </button>
            </div>
            {settings?.storageConfigured ? (
              <Group>
                <SwitchRow
                  label="Keep photo"
                  checked={savePhoto}
                  onChange={(next) => onDraftChange({ savePhoto: next })}
                />
              </Group>
            ) : null}
          </div>
        ) : null}
      </Collapsible>

      <Button
        size="lg"
        disabled={estimating || (!text.trim() && !imageDataUrl)}
        onClick={() => void handleEstimate()}
        className="w-full"
      >
        <Sparkle weight="fill" className="size-4.5" aria-hidden="true" />
        {estimating ? "Estimating" : "Estimate nutrition"}
      </Button>

      <Collapsible open={Boolean(error)}>
        {lastError ? (
          <ErrorNote onRetry={canRetry ? () => void handleEstimate() : undefined}>
            {lastError}
          </ErrorNote>
        ) : null}
      </Collapsible>

      <Collapsible open={Boolean(result)}>
        {result ? (
          <div className="space-y-3">
            <Group title="Estimated items">
              {result.items.map((item, idx) => {
                const isSelected = Boolean(selected[idx]);
                const servingText =
                  item.servingSize && item.servingUnit
                    ? `${item.servings !== 1 ? `${item.servings} × ` : ""}${item.servingSize} ${item.servingUnit}`
                    : item.servings !== 1
                      ? `${item.servings} servings`
                      : null;
                return (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-start gap-3 px-4 py-3"
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      aria-label={`Include ${item.name}`}
                      onClick={() =>
                        onDraftChange({
                          selected: selected.map((val, i) => (i === idx ? !val : val)),
                        })
                      }
                      className={cn(
                        "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full transition duration-150 ease-ios active:scale-90",
                        isSelected
                          ? "bg-label text-inverse"
                          : "bg-fill text-transparent"
                      )}
                    >
                      <Check weight="bold" className="size-3.5" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-headline font-semibold">
                          {item.name}
                        </p>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-cap font-semibold",
                            CONFIDENCE_CLASSES[item.confidence]
                          )}
                        >
                          {CONFIDENCE_LABELS[item.confidence]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-foot tabular-nums text-secondary">
                        {[
                          `${formatNumber(item.calories)} kcal`,
                          `P ${item.proteinG}g · C ${item.carbsG}g · F ${item.fatG}g`,
                          servingText,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {item.notes ? (
                        <p className="mt-0.5 text-foot text-secondary">{item.notes}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onEditItem(idx, item, {
                          mealType: (result.mealType as MealType | null) ?? null,
                          photoUrl: result.photoUrl,
                        })
                      }
                      className="shrink-0 rounded-full bg-fill px-3 py-1 text-foot font-semibold text-label transition duration-150 ease-ios hover:opacity-85 active:scale-95"
                    >
                      Edit
                    </button>
                  </div>
                );
              })}
            </Group>

            <div className="flex items-baseline justify-between px-1 text-sub tabular-nums">
              <span className="font-semibold text-food">
                {formatNumber(totalCalories)} kcal
              </span>
              <span className="text-foot text-secondary">
                P {totalProtein}g · C {totalCarbs}g · F {totalFat}g
              </span>
            </div>

            <Segmented
              ariaLabel="Meal"
              options={MEAL_OPTIONS}
              value={mealType}
              onChange={onMealTypeChange}
            />

            <Button
              size="lg"
              disabled={logging || chosenItems.length === 0}
              onClick={() => void handleLogSelected()}
              className="w-full"
            >
              {logging
                ? "Logging"
                : chosenItems.length === 1
                  ? "Log meal"
                  : `Log ${chosenItems.length} items`}
            </Button>
          </div>
        ) : null}
      </Collapsible>
    </div>
  );
}
