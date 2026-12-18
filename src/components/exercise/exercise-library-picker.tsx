"use client";

import { useEffect, useState } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS } from "@/lib/health/exercises";
import type { ExerciseLibraryItemDto } from "@/lib/types";
import { EXERCISE_CATEGORIES } from "@/lib/validators/exercise";
import { capitalize } from "@/components/day/entries";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/form";
import { MagnifyingGlass, Minus, Plus, X } from "@/components/ui/icons";
import { Collapsible, ViewSwap } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

let cachedExercises: ExerciseLibraryItemDto[] | null = null;

export function ExerciseLibraryPicker({
  open,
  onClose,
  onPick,
  defaultCategory = "strength",
}: {
  open: boolean;
  onClose: () => void;
  onPick: (item: ExerciseLibraryItemDto) => void;
  defaultCategory?: string;
}) {
  const [items, setItems] = useState<ExerciseLibraryItemDto[]>(
    () => cachedExercises ?? []
  );
  const [loading, setLoading] = useState(() => cachedExercises === null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<string>("all");

  const [adding, setAdding] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState(defaultCategory);
  const [customMuscle, setCustomMuscle] = useState<string>("chest");
  const [customEquipment, setCustomEquipment] = useState("");
  const [savingCustom, setSavingCustom] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || cachedExercises !== null) return;
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/exercise/library", { cache: "no-store" });
        const body = (await res.json().catch(() => ({}))) as {
          exercises?: ExerciseLibraryItemDto[];
          error?: string;
        };
        if (!res.ok) throw new Error(body.error || "Could not load exercises");
        cachedExercises = body.exercises ?? [];
        if (active) {
          setItems(cachedExercises);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(messageOf(err, "Could not load exercises"));
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [open]);

  const filtered = items.filter((item) => {
    if (muscleGroup !== "all" && item.muscleGroup !== muscleGroup) {
      return false;
    }
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.muscleGroup?.toLowerCase().includes(q) ?? false) ||
      (item.equipment?.toLowerCase().includes(q) ?? false)
    );
  });

  async function retryLoad() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/exercise/library", { cache: "no-store" });
      const body = (await res.json().catch(() => ({}))) as {
        exercises?: ExerciseLibraryItemDto[];
        error?: string;
      };
      if (!res.ok) throw new Error(body.error || "Could not load exercises");
      cachedExercises = body.exercises ?? [];
      setItems(cachedExercises);
    } catch (err) {
      setError(messageOf(err, "Could not load exercises"));
    } finally {
      setLoading(false);
    }
  }

  async function createCustomExercise() {
    const trimmed = customName.trim();
    if (!trimmed || savingCustom) return;
    setSavingCustom(true);
    setCustomError(null);
    try {
      const { exercise } = await sendJson<{ exercise: ExerciseLibraryItemDto }>(
        "/api/exercise/library",
        "POST",
        "Could not save exercise",
        {
          name: trimmed,
          category: customCategory,
          muscleGroup: customMuscle,
          equipment: customEquipment.trim() || null,
        }
      );
      const next = [exercise, ...items];
      cachedExercises = next;
      setItems(next);
      setAdding(false);
      setCustomName("");
      setCustomEquipment("");
      onPick(exercise);
    } catch (err) {
      setCustomError(messageOf(err, "Could not save exercise"));
    } finally {
      setSavingCustom(false);
    }
  }

  async function deleteCustomExercise(id: string) {
    try {
      await sendJson(
        `/api/exercise/library/${id}`,
        "DELETE",
        "Could not delete exercise"
      );
      const next = items.filter((item) => item.id !== id);
      cachedExercises = next;
      setItems(next);
    } catch (err) {
      setError(messageOf(err, "Could not delete exercise"));
    }
  }

  return (
    <Collapsible open={open} exitMs={200}>
      <div className="mt-2 space-y-3 rounded-2xl bg-fill p-3">
        <div className="flex items-center gap-2">
          <label className="flex h-10 min-w-0 flex-1 cursor-text items-center gap-2 rounded-xl bg-group px-3 transition-colors duration-150 focus-within:ring-2 focus-within:ring-sky-500/40">
            <MagnifyingGlass
              weight="bold"
              className="size-4 shrink-0 text-secondary"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search exercise library"
              placeholder="Search exercises"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-full w-full min-w-0 bg-transparent text-sub outline-none placeholder:text-secondary"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => setQuery("")}
                className="text-secondary transition duration-150 ease-ios hover:text-label active:scale-90"
              >
                <X weight="bold" className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            onClick={onClose}
            className="h-10 shrink-0 rounded-xl bg-group px-3 text-foot font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            Close
          </button>
        </div>

        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
          <Chip
            selected={muscleGroup === "all"}
            onClick={() => setMuscleGroup("all")}
            className="h-8 px-3 text-foot"
          >
            All
          </Chip>
          {MUSCLE_GROUPS.map((group) => (
            <Chip
              key={group}
              selected={muscleGroup === group}
              onClick={() => setMuscleGroup(group)}
              className="h-8 px-3 text-foot"
            >
              {MUSCLE_GROUP_LABELS[group]}
            </Chip>
          ))}
        </div>

        {error ? (
          <ErrorNote onRetry={() => void retryLoad()}>{error}</ErrorNote>
        ) : loading ? (
          <div className="space-y-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-xl bg-group" />
            ))}
          </div>
        ) : (
          <div className="max-h-48 divide-y divide-separator overflow-y-auto rounded-xl bg-group">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-foot text-secondary">
                No matching exercises
              </p>
            ) : (
              filtered.map((item) => (
                <div key={item.id} className="flex items-center gap-2 pr-2">
                  <button
                    type="button"
                    onClick={() => onPick(item)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-fill active:bg-fill"
                  >
                    <span className="min-w-0 truncate text-sub font-semibold">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-foot text-secondary">
                      {[
                        item.muscleGroup
                          ? MUSCLE_GROUP_LABELS[item.muscleGroup] ??
                            capitalize(item.muscleGroup)
                          : null,
                        item.equipment,
                        item.isCustom ? "Custom" : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </button>
                  {item.isCustom ? (
                    <button
                      type="button"
                      aria-label={`Delete custom exercise ${item.name}`}
                      onClick={() => void deleteCustomExercise(item.id)}
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-white transition duration-150 ease-ios hover:opacity-90 active:scale-90"
                    >
                      <Minus weight="bold" className="size-3" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        )}

        <ViewSwap swapKey={adding ? "custom-form" : "custom-trigger"}>
          {adding ? (
            <div className="space-y-2.5 rounded-xl bg-group p-3">
              <input
                type="text"
                aria-label="Custom exercise name"
                placeholder="Exercise name"
                maxLength={100}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="h-10 w-full rounded-xl bg-fill px-3 text-sub outline-none placeholder:text-secondary"
              />
              <div className="flex flex-wrap gap-1.5">
                {EXERCISE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCustomCategory(cat)}
                    className={cn(
                      "h-7 rounded-full px-2.5 text-cap font-semibold transition duration-150 ease-ios active:scale-95",
                      customCategory === cat
                        ? "bg-label text-inverse"
                        : "bg-fill text-secondary hover:text-label"
                    )}
                  >
                    {capitalize(cat)}
                  </button>
                ))}
              </div>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                {MUSCLE_GROUPS.map((mg) => (
                  <button
                    key={mg}
                    type="button"
                    onClick={() => setCustomMuscle(mg)}
                    className={cn(
                      "h-7 shrink-0 rounded-full px-2.5 text-cap font-semibold transition duration-150 ease-ios active:scale-95",
                      customMuscle === mg
                        ? "bg-label text-inverse"
                        : "bg-fill text-secondary hover:text-label"
                    )}
                  >
                    {MUSCLE_GROUP_LABELS[mg]}
                  </button>
                ))}
              </div>
              <input
                type="text"
                aria-label="Equipment"
                placeholder="Equipment (optional)"
                maxLength={40}
                value={customEquipment}
                onChange={(e) => setCustomEquipment(e.target.value)}
                className="h-10 w-full rounded-xl bg-fill px-3 text-sub outline-none placeholder:text-secondary"
              />
              {customError ? <ErrorNote>{customError}</ErrorNote> : null}
              <div className="flex gap-2">
                <Button
                  variant="quiet"
                  onClick={() => setAdding(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  disabled={savingCustom || !customName.trim()}
                  onClick={() => void createCustomExercise()}
                  className="flex-1"
                >
                  {savingCustom ? "Saving" : "Add"}
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCustomName(query.trim());
                setAdding(true);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-group py-2.5 text-foot font-semibold text-exercise transition duration-150 ease-ios hover:opacity-85 active:scale-[var(--motion-scale-press)]"
            >
              <Plus weight="bold" className="size-3.5" aria-hidden="true" />
              Add custom exercise
            </button>
          )}
        </ViewSwap>
      </div>
    </Collapsible>
  );
}
