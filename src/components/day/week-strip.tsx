"use client";

import { useState } from "react";
import { addDays, formatReadableDate, getWeekDates } from "@/lib/health/dates";
import type { UserPreferencesDto, WeekDayDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CaretLeft, CaretRight, type Domain } from "@/components/ui/icons";
import { SlidingIndicator, type SwapDirection } from "@/components/ui/motion";
import { domainRings, ratioOf, Rings } from "@/components/ui/rings";
import { useDay } from "./day-provider";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function dayRatios(
  day: WeekDayDto | undefined,
  prefs: UserPreferencesDto
): Record<Domain, number> {
  return {
    water: day ? ratioOf(day.waterMl, day.waterGoalMl) : 0,
    food: day ? ratioOf(day.calories, prefs.calorieGoalKcal) : 0,
    exercise: day ? ratioOf(day.exerciseMinutes, prefs.exerciseGoalMinutes) : 0,
    sleep: day ? ratioOf(day.sleepMinutes, prefs.sleepGoalMinutes) : 0,
  };
}

/** Seven days of progress. Shows all four rings, or one domain's ring on its own screen. */
export function WeekStrip({ domain }: { domain?: Domain }) {
  const { dateStr, todayStr, setDate, data } = useDay();
  const weekDates = getWeekDates(dateStr);
  const weekStart = weekDates[0];
  const selectedIndex = weekDates.indexOf(dateStr);

  const [prevWeekStart, setPrevWeekStart] = useState(weekStart);
  const [weekDir, setWeekDir] = useState<SwapDirection>("none");

  if (weekStart !== prevWeekStart) {
    setPrevWeekStart(weekStart);
    setWeekDir(weekStart > prevWeekStart ? "forward" : "back");
  }

  if (!data) {
    return (
      <div
        className={cn(
          "animate-pulse rounded-card bg-fill",
          domain ? "h-[4.75rem] xl:h-[4.5rem]" : "h-[5.875rem] xl:h-[5.25rem]"
        )}
      />
    );
  }

  const weekSlideClass =
    weekDir === "forward"
      ? "animate-slide-left"
      : weekDir === "back"
        ? "animate-slide-right"
        : "";

  return (
    <nav aria-label="Week" className="-mx-2 flex items-center sm:mx-0">
      <button
        type="button"
        onClick={() => setDate(addDays(dateStr, -7))}
        aria-label="Previous week"
        className="relative flex h-14 w-8 shrink-0 items-center justify-center rounded-full text-secondary transition duration-150 ease-ios after:absolute after:-inset-x-1.5 after:inset-y-0 hover:bg-fill hover:text-label active:scale-[var(--motion-scale-press)] sm:w-9 xl:w-8"
      >
        <CaretLeft weight="bold" className="size-4" aria-hidden="true" />
      </button>
      <ol className="relative grid flex-1 grid-cols-7 overflow-hidden">
        <SlidingIndicator
          count={7}
          index={selectedIndex}
          insetClassName="inset-y-0 left-0"
          paddingRem={0}
          className="rounded-[1.25rem] bg-surface"
        />
        {weekDates.map((date, index) => {
          const ratios = dayRatios(
            data.week.find((d) => d.date === date),
            data.preferences
          );
          const rings = domainRings(ratios);
          const selected = date === dateStr;
          const future = date > todayStr;
          const dayNumber = Number(date.slice(8));
          return (
            <li key={date}>
              <button
                type="button"
                onClick={() => setDate(date)}
                aria-label={formatReadableDate(date)}
                aria-current={selected ? "date" : undefined}
                className={cn(
                  "relative z-10 flex w-full flex-col items-center rounded-[1.25rem] py-2 focus-visible:-outline-offset-2 xl:py-1.5 transition duration-200 ease-ios active:scale-[var(--motion-scale-press)]",
                  selected ? "" : "hover:bg-surface/45",
                  future ? "opacity-45" : ""
                )}
              >
                <span
                  key={weekStart}
                  className={cn("flex flex-col items-center gap-1.5 xl:gap-1", weekSlideClass)}
                >
                  <span
                    className={cn(
                      "text-cap font-semibold transition-colors duration-150",
                      selected ? "text-label" : "text-secondary"
                    )}
                  >
                    {WEEKDAYS[index]}
                  </span>
                  {domain ? (
                    <Rings
                      size={36}
                      stroke={3.5}
                      className="w-8 min-[360px]:w-9"
                      rings={rings.filter((ring) => ring.id === domain)}
                    >
                      <span className="text-foot font-semibold tabular-nums">
                        {dayNumber}
                      </span>
                    </Rings>
                  ) : (
                    <>
                      <Rings
                        size={36}
                        stroke={3.4}
                        gap={0.8}
                        rings={rings}
                        className="w-7 min-[360px]:w-8"
                      />
                      <span
                        className={cn(
                          "text-foot tabular-nums transition-colors duration-150",
                          selected ? "font-bold" : "font-medium text-secondary"
                        )}
                      >
                        {dayNumber}
                      </span>
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        onClick={() => setDate(addDays(dateStr, 7))}
        aria-label="Next week"
        className="relative flex h-14 w-8 shrink-0 items-center justify-center rounded-full text-secondary transition duration-150 ease-ios after:absolute after:-inset-x-1.5 after:inset-y-0 hover:bg-fill hover:text-label active:scale-[var(--motion-scale-press)] sm:w-9 xl:w-8"
      >
        <CaretRight weight="bold" className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
