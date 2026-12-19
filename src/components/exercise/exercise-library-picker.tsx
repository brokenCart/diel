"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { resolveExerciseGuide } from "@/lib/health/exercise-guides";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS } from "@/lib/health/exercises";
import type { ExerciseLibraryItemDto } from "@/lib/types";
import { EXERCISE_CATEGORIES } from "@/lib/validators/exercise";
import { useDay } from "@/components/day/day-provider";
import { capitalize } from "@/components/day/entries";
import { ExerciseGuideContent } from "@/components/exercise/exercise-guide-sheet";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Chip, SearchField } from "@/components/ui/form";
import { Minus, PlayCircle, Plus } from "@/components/ui/icons";
import { Collapsible, ViewSwap } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

async function fetchLibrary(): Promise<Response> {
  try {
    return await fetch("/api/exercise/library", { cache: "no-store" });
  } catch {
    throw new Error("Could not load exercises. Check your connection.");
  }
}

interface LibraryStoreState {
  userId: string | null;
  items: ExerciseLibraryItemDto[] | null;
}

let libraryState: LibraryStoreState = { userId: null, items: null };
const libraryListeners = new Set<() => void>();

function subscribeLibrary(listener: () => void) {
  libraryListeners.add(listener);
  return () => {
    libraryListeners.delete(listener);
  };
}

function getLibrarySnapshot() {
  return libraryState;
}

function setLibraryItems(userId: string, items: ExerciseLibraryItemDto[]) {
  libraryState = { userId, items };
  for (const listener of libraryListeners) listener();
}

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
  const { user } = useDay();
  const store = useSyncExternalStore(
    subscribeLibrary,
    getLibrarySnapshot,
    () => ({ userId: null, items: null })
  );
  const cachedItems = store.userId === user.id ? store.items : null;
  const items = cachedItems ?? [];
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [lastDeleteError, setLastDeleteError] = useState<string | null>(null);
  if (deleteError && deleteError !== lastDeleteError) {
    setLastDeleteError(deleteError);
  }
  const [loadingRetry, setLoadingRetry] = useState(false);
  const loading = cachedItems === null && !error;
  const [query, setQuery] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<string>("all");

  const [adding, setAdding] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      setPreviewId(null);
    }
  }
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState(defaultCategory);
  const [prevDefaultCategory, setPrevDefaultCategory] = useState(defaultCategory);
  if (defaultCategory !== prevDefaultCategory) {
    setPrevDefaultCategory(defaultCategory);
    if (!adding) setCustomCategory(defaultCategory);
  }
  const [customMuscle, setCustomMuscle] = useState<string>("chest");
  const [customEquipment, setCustomEquipment] = useState("");
  const [savingCustom, setSavingCustom] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [customError, setCustomError] = useState<string | null>(null);
  const [lastCustomError, setLastCustomError] = useState<string | null>(null);
  if (customError && customError !== lastCustomError) {
    setLastCustomError(customError);
  }

  useEffect(() => {
    if (!open || cachedItems !== null) return;
    let active = true;
    void (async () => {
      try {
        const res = await fetchLibrary();
        const body = (await res.json().catch(() => ({}))) as {
          exercises?: ExerciseLibraryItemDto[];
          error?: string;
        };
        if (!res.ok) throw new Error(body.error || "Could not load exercises");
        if (active) {
          setError(null);
          setLibraryItems(user.id, body.exercises ?? []);
        }
      } catch (err) {
        if (active) {
          setError(messageOf(err, "Could not load exercises"));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [open, cachedItems, user.id]);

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
    setLoadingRetry(true);
    setError(null);
    try {
      const res = await fetchLibrary();
      const body = (await res.json().catch(() => ({}))) as {
        exercises?: ExerciseLibraryItemDto[];
        error?: string;
      };
      if (!res.ok) throw new Error(body.error || "Could not load exercises");
      setLibraryItems(user.id, body.exercises ?? []);
    } catch (err) {
      setError(messageOf(err, "Could not load exercises"));
    } finally {
      setLoadingRetry(false);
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
      setLibraryItems(user.id, [exercise, ...items]);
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
    if (deletingIds.has(id)) return;
    setDeleteError(null);
    setDeletingIds((prev) => new Set(prev).add(id));
    try {
      await sendJson(
        `/api/exercise/library/${id}`,
        "DELETE",
        "Could not delete exercise"
      );
      setLibraryItems(
        user.id,
        items.filter((item) => item.id !== id)
      );
    } catch (err) {
      setDeleteError(messageOf(err, "Could not delete exercise"));
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  return (
    <Collapsible open={open} exitMs={200}>
      <div className="mt-2 space-y-3 rounded-2xl bg-fill p-3">
        <div className="flex items-center gap-2">
          <SearchField
            aria-label="Search exercise library"
            placeholder="Search exercises"
            value={query}
            onValueChange={setQuery}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
            className="h-10 flex-1 rounded-xl bg-group"
          />
          <button
            type="button"
            onClick={onClose}
            className="h-10 shrink-0 rounded-xl bg-group px-3 text-foot font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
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

        <Collapsible open={Boolean(deleteError)}>
          {lastDeleteError ? <ErrorNote>{lastDeleteError}</ErrorNote> : null}
        </Collapsible>

        {error ? (
          <ErrorNote onRetry={() => void retryLoad()}>{error}</ErrorNote>
        ) : loading || loadingRetry ? (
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
              filtered.map((item) => {
                const resolved = resolveExerciseGuide(item.name, {
                  muscleGroup: item.muscleGroup,
                  category: item.category,
                });
                const previewOpen = previewId === item.id;
                return (
                  <div key={item.id}>
                    <div className="flex items-center gap-2.5 pr-2.5">
                      <button
                        type="button"
                        onClick={() => onPick(item)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-fill active:bg-fill"
                      >
                        <span className="min-w-0 truncate text-sub font-semibold">
                          {item.name}
                        </span>
                        <span className="max-w-[45%] shrink-0 truncate text-foot text-secondary">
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
                      {resolved ? (
                        <button
                          type="button"
                          aria-label={`Form guide for ${item.name}`}
                          aria-expanded={previewOpen}
                          onClick={() =>
                            setPreviewId((curr) =>
                              curr === item.id ? null : item.id
                            )
                          }
                          className={cn(
                            "relative flex size-7 shrink-0 items-center justify-center rounded-full transition duration-150 ease-ios after:absolute after:-inset-1.5 active:scale-[var(--motion-scale-press)]",
                            previewOpen
                              ? "bg-orange-500/15 text-exercise"
                              : "bg-fill text-secondary hover:text-label"
                          )}
                        >
                          <PlayCircle
                            weight={previewOpen ? "fill" : "bold"}
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      ) : null}
                      {item.isCustom ? (
                        <button
                          type="button"
                          disabled={deletingIds.has(item.id)}
                          aria-label={`Delete custom exercise ${item.name}`}
                          onClick={() => void deleteCustomExercise(item.id)}
                          className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-white transition duration-150 ease-ios after:absolute after:-inset-2 hover:opacity-90 active:scale-[var(--motion-scale-press)] disabled:opacity-50"
                        >
                          <Minus weight="bold" className="size-3" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                    {resolved ? (
                      <Collapsible open={previewOpen} exitMs={200}>
                        <div className="border-t border-separator p-3">
                          <ExerciseGuideContent
                            guide={resolved.guide}
                            isFallback={resolved.isFallback}
                            subjectName={item.name}
                            compact
                            paused={!previewOpen}
                            onAction={() => onPick(item)}
                            actionLabel="Use exercise"
                          />
                        </div>
                      </Collapsible>
                    ) : null}
                  </div>
                );
              })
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
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void createCustomExercise();
                  }
                }}
                className="h-10 w-full rounded-xl bg-fill px-3 text-sub outline-none placeholder:text-secondary focus-visible:outline-2 focus-visible:outline-water"
              />
              <div className="flex flex-wrap gap-1.5">
                {EXERCISE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCustomCategory(cat)}
                    className={cn(
                      "h-7 rounded-full px-2.5 text-cap font-semibold transition duration-150 ease-ios active:scale-[var(--motion-scale-press)]",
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
                      "h-7 shrink-0 rounded-full px-2.5 text-cap font-semibold transition duration-150 ease-ios active:scale-[var(--motion-scale-press)]",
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
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void createCustomExercise();
                  }
                }}
                className="h-10 w-full rounded-xl bg-fill px-3 text-sub outline-none placeholder:text-secondary focus-visible:outline-2 focus-visible:outline-water"
              />
              <Collapsible open={Boolean(customError)}>
                {lastCustomError ? <ErrorNote>{lastCustomError}</ErrorNote> : null}
              </Collapsible>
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
                setCustomCategory(defaultCategory);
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
