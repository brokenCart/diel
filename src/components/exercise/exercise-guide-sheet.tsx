"use client";

import { useState } from "react";
import type { ExerciseGuide } from "@/lib/health/exercise-guides";
import { MUSCLE_GROUP_LABELS } from "@/lib/health/exercises";
import { capitalize } from "@/components/day/entries";
import { ExerciseAnimation } from "@/components/exercise/exercise-animation";
import { Button } from "@/components/ui/button";
import { Info, Plus, WarningCircle } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function ExerciseGuideContent({
  guide,
  isFallback = false,
  subjectName,
  compact = false,
  paused = false,
  onAction,
  actionLabel = "Use exercise",
}: {
  guide: ExerciseGuide;
  isFallback?: boolean;
  subjectName?: string;
  compact?: boolean;
  paused?: boolean;
  onAction?: () => void;
  actionLabel?: string;
}) {
  const muscleLabel =
    MUSCLE_GROUP_LABELS[guide.muscleGroup] ?? capitalize(guide.muscleGroup);

  return (
    <div className={cn(compact ? "space-y-3" : "space-y-5")}>
      {isFallback ? (
        <div className="flex items-center gap-2 rounded-xl bg-fill px-3 py-2 text-foot text-secondary">
          <Info weight="fill" className="size-4 shrink-0 text-exercise" aria-hidden="true" />
          <span>
            General {muscleLabel} form guide
            {subjectName && subjectName.toLowerCase() !== guide.name.toLowerCase()
              ? ` (${guide.name})`
              : ""}
          </span>
        </div>
      ) : null}

      <ExerciseAnimation guide={guide} compact={compact} paused={paused} />

      <div className="flex flex-wrap gap-1.5">
        {guide.targetMuscles.map((muscle) => (
          <span
            key={muscle}
            className="rounded-full bg-orange-500/15 px-2.5 py-1 text-cap font-semibold text-exercise"
          >
            {muscle}
          </span>
        ))}
        <span className="rounded-full bg-fill px-2.5 py-1 text-cap font-medium text-secondary">
          {guide.equipment ?? "Bodyweight"}
        </span>
      </div>

      <section aria-label="How to do it">
        <h3
          className={cn(
            "mb-2 font-semibold",
            compact ? "text-sub" : "text-headline"
          )}
        >
          How to do it
        </h3>
        <ol className={cn(compact ? "space-y-2" : "space-y-2.5")}>
          {guide.steps.map((step, index) => (
            <li key={index} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-cap font-bold tabular-nums text-exercise"
              >
                {index + 1}
              </span>
              <span
                className={cn(
                  "leading-snug",
                  compact ? "text-foot" : "text-sub"
                )}
              >
                {step}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {guide.mistakes.length > 0 ? (
        <section aria-label="Watch out for">
          <h3
            className={cn(
              "mb-2 font-semibold",
              compact ? "text-sub" : "text-headline"
            )}
          >
            Watch out for
          </h3>
          <ul className={cn(compact ? "space-y-1.5" : "space-y-2")}>
            {guide.mistakes.map((mistake, index) => (
              <li
                key={index}
                className="flex items-start gap-2 text-secondary"
              >
                <WarningCircle
                  weight="fill"
                  className="mt-0.5 size-4 shrink-0 text-exercise"
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    "leading-snug",
                    compact ? "text-foot" : "text-sub"
                  )}
                >
                  {mistake}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {onAction ? (
        <Button onClick={onAction} className="w-full">
          <Plus weight="bold" className="size-4" aria-hidden="true" />
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export interface GuideSheetEntry {
  guide: ExerciseGuide;
  isFallback?: boolean;
  title?: string;
}

export function ExerciseGuideSheet({
  entry,
  onClose,
  onLogExercise,
}: {
  entry: GuideSheetEntry | null;
  onClose: () => void;
  onLogExercise?: (guide: ExerciseGuide) => void;
}) {
  // Retain the last selected guide while the sheet slides shut.
  const [lastEntry, setLastEntry] = useState<GuideSheetEntry | null>(entry);
  if (
    entry &&
    (entry.guide.slug !== lastEntry?.guide.slug ||
      entry.isFallback !== lastEntry?.isFallback ||
      entry.title !== lastEntry?.title)
  ) {
    setLastEntry(entry);
  }

  const display = entry ?? lastEntry;
  const title = display ? display.title ?? display.guide.name : "Exercise guide";

  return (
    <Sheet open={Boolean(entry)} onClose={onClose} title={title}>
      {display ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-1">
            <ExerciseGuideContent
              guide={display.guide}
              isFallback={display.isFallback}
              subjectName={display.title}
              paused={!entry}
            />
          </div>
          {onLogExercise ? (
            <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
              <Button
                size="lg"
                onClick={() => onLogExercise(display.guide)}
                className="w-full"
              >
                <Plus weight="bold" className="size-4" aria-hidden="true" />
                Log workout
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </Sheet>
  );
}
