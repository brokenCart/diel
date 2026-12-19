"use client";

import { useState } from "react";
import { EXERCISE_GUIDES, type ExerciseGuide } from "@/lib/health/exercise-guides";
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  type MuscleGroup,
} from "@/lib/health/exercises";
import { capitalize } from "@/components/day/entries";
import { ExerciseThumbnail } from "@/components/exercise/exercise-animation";
import { Button } from "@/components/ui/button";
import { Chip, SearchField } from "@/components/ui/form";
import { BookOpen } from "@/components/ui/icons";
import { ViewSwap } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

const FEATURED_SLUGS = new Set([
  "barbell-bench-press",
  "pull-up",
  "back-squat",
  "deadlift",
  "overhead-press",
  "plank",
]);

type GuideFilter = "featured" | "all" | MuscleGroup;

function GuideCard({
  guide,
  active,
  onHover,
  onSelect,
}: {
  guide: ExerciseGuide;
  active: boolean;
  onHover: (slug: string | null) => void;
  onSelect: (guide: ExerciseGuide) => void;
}) {
  const muscleLabel =
    MUSCLE_GROUP_LABELS[guide.muscleGroup] ?? capitalize(guide.muscleGroup);
  const subtitle = `${muscleLabel} · ${guide.equipment ?? "Bodyweight"}`;

  return (
    <button
      type="button"
      onClick={() => onSelect(guide)}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") onHover(guide.slug);
      }}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(guide.slug)}
      onBlur={() => onHover(null)}
      className="card-interactive group flex flex-col gap-2.5 rounded-card bg-surface p-3 text-left transition duration-150 ease-ios active:scale-[var(--motion-scale-press)]"
    >
      <ExerciseThumbnail guide={guide} active={active} />
      <div className="min-w-0 px-0.5 pb-0.5">
        <p className="truncate text-sub font-semibold">{guide.name}</p>
        <p className="truncate text-foot text-secondary">{subtitle}</p>
      </div>
    </button>
  );
}

export function ExerciseGuideSection({
  onSelect,
}: {
  onSelect: (guide: ExerciseGuide) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<GuideFilter>("featured");
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const trimmedQuery = query.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const visibleGuides = EXERCISE_GUIDES.filter((guide) => {
    if (isSearching) {
      if (filter !== "featured" && filter !== "all" && guide.muscleGroup !== filter) {
        return false;
      }
      return (
        guide.name.toLowerCase().includes(trimmedQuery) ||
        (MUSCLE_GROUP_LABELS[guide.muscleGroup] ?? guide.muscleGroup)
          .toLowerCase()
          .includes(trimmedQuery) ||
        (guide.equipment?.toLowerCase().includes(trimmedQuery) ?? false) ||
        guide.targetMuscles.some((m) => m.toLowerCase().includes(trimmedQuery))
      );
    }

    if (filter === "featured") {
      return FEATURED_SLUGS.has(guide.slug);
    }
    if (filter === "all") {
      return true;
    }
    return guide.muscleGroup === filter;
  });

  return (
    <section aria-label="Exercise guides">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-title font-bold">Exercise guides</h2>
        {isSearching ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("featured");
            }}
            className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            Reset
          </button>
        ) : filter === "all" ? (
          <button
            type="button"
            aria-expanded={true}
            onClick={() => setFilter("featured")}
            className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            Show less
          </button>
        ) : (
          <button
            type="button"
            aria-expanded={false}
            onClick={() => setFilter("all")}
            className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            All {EXERCISE_GUIDES.length}
          </button>
        )}
      </div>

      <div className="mb-3 space-y-2.5">
        <SearchField
          aria-label="Search exercise guides"
          placeholder="Search exercises or muscles"
          value={query}
          onValueChange={setQuery}
          className="rounded-2xl bg-surface lg:max-w-md"
        />

        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible">
          <Chip
            selected={!isSearching && filter === "featured"}
            onClick={() => setFilter("featured")}
            className={cn(
              "h-8 px-3 text-foot",
              (isSearching || filter !== "featured") && "bg-surface"
            )}
          >
            Featured
          </Chip>
          <Chip
            selected={filter === "all"}
            onClick={() => setFilter("all")}
            className={cn(
              "h-8 px-3 text-foot",
              filter !== "all" && "bg-surface"
            )}
          >
            All {EXERCISE_GUIDES.length}
          </Chip>
          {MUSCLE_GROUPS.map((group) => (
            <Chip
              key={group}
              selected={filter === group}
              onClick={() => setFilter(group)}
              className={cn(
                "h-8 px-3 text-foot",
                filter !== group && "bg-surface"
              )}
            >
              {MUSCLE_GROUP_LABELS[group]}
            </Chip>
          ))}
        </div>
      </div>

      <ViewSwap swapKey={`${filter}:${visibleGuides.length === 0 ? "empty" : "list"}`}>
        {visibleGuides.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-card bg-surface px-4 py-8 text-center">
            <BookOpen
              weight="fill"
              className="size-7 text-secondary"
              aria-hidden="true"
            />
            <p className="text-sub font-medium text-secondary">
              No matching exercise guides
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
              {visibleGuides.map((guide) => (
                <GuideCard
                  key={guide.slug}
                  guide={guide}
                  active={hoveredSlug === guide.slug}
                  onHover={setHoveredSlug}
                  onSelect={onSelect}
                />
              ))}
            </div>
            {!isSearching && filter === "featured" ? (
              <Button
                variant="quiet"
                onClick={() => setFilter("all")}
                className="w-full"
              >
                Show all {EXERCISE_GUIDES.length} exercises
              </Button>
            ) : null}
          </div>
        )}
      </ViewSwap>
    </section>
  );
}
