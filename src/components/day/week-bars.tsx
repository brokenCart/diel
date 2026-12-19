"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { formatReadableDate } from "@/lib/health/dates";
import { cn } from "@/lib/utils";
import { withSmallUnits } from "@/components/ui/figure";
import { CaretRight, DOMAINS, type Domain } from "@/components/ui/icons";
import { useDay } from "./day-provider";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

const barFaint: Record<Domain, string> = {
  water: "bg-sky-500/30",
  food: "bg-emerald-500/30",
  exercise: "bg-orange-500/30",
  sleep: "bg-indigo-500/30 dark:bg-indigo-400/35",
};

const barSolid: Record<Domain, string> = {
  water: "bg-sky-500",
  food: "bg-emerald-500",
  exercise: "bg-orange-500",
  sleep: "bg-indigo-500 dark:bg-indigo-400",
};

/** Week bar chart with the goal line and the average of logged days. */
export function WeekBars({
  domain,
  values,
  goal,
  format,
  className,
}: {
  domain: Domain;
  values: { date: string; value: number }[];
  goal: number;
  format: (value: number) => string;
  className?: string;
}) {
  const { dateStr, setDate } = useDay();
  const logged = values.filter((day) => day.value > 0);
  const average =
    logged.length > 0
      ? logged.reduce((sum, day) => sum + day.value, 0) / logged.length
      : 0;
  const max = Math.max(goal * 1.15, ...values.map((day) => day.value), 1);

  return (
    <section
      aria-label="This week"
      className={cn("flex flex-col rounded-card bg-surface p-5", className)}
    >
      <dl className="flex flex-wrap justify-between gap-4">
        <div>
          <dt className="text-sub font-semibold text-secondary">Daily average</dt>
          <dd className={cn("text-figure font-bold tabular-nums max-[359px]:text-title", DOMAINS[domain].text)}>
            {logged.length > 0 ? withSmallUnits(format(average)) : "No data"}
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-sub font-semibold text-secondary">Goal</dt>
          <dd className="text-figure font-bold tabular-nums max-[359px]:text-title">
            {withSmallUnits(format(goal))}
          </dd>
        </div>
      </dl>
      <div className="relative mt-5 min-h-36 flex-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute inset-x-0 top-0 h-full border-t-2 border-dotted border-secondary/50 transition-transform duration-500 ease-ios motion-reduce:transition-none"
            style={{ transform: `translateY(${(1 - goal / max) * 100}%)` }}
          />
        </div>
        <ol className="absolute inset-0 grid grid-cols-7 gap-2 sm:gap-3">
          {values.map((day, index) => {
            const pct =
              day.value === 0
                ? 4
                : Math.max(4, Math.min(100, (day.value / max) * 100));
            return (
              <li key={day.date} className="flex h-full items-end">
                <button
                  type="button"
                  onClick={() => setDate(day.date)}
                  aria-label={`${formatReadableDate(day.date)}, ${format(day.value)}`}
                  aria-current={day.date === dateStr ? "date" : undefined}
                  className="group flex h-full w-full items-end rounded-lg transition duration-150 ease-ios active:scale-95"
                >
                  <span
                    className={cn(
                      "bar-clip block h-full w-full transition-opacity duration-150 group-hover:opacity-85",
                      day.value === 0
                        ? "bg-fill"
                        : day.date === dateStr
                          ? barSolid[domain]
                          : barFaint[domain]
                    )}
                    style={
                      {
                        "--bar-inset": `${(100 - pct).toFixed(2)}%`,
                        "--bar-radius": "0.5rem",
                        animationDelay: `calc(${index} * var(--motion-stagger))`,
                      } as CSSProperties
                    }
                  />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div
        aria-hidden="true"
        className="mt-2 grid grid-cols-7 gap-2 text-center text-cap font-semibold text-secondary sm:gap-3"
      >
        {values.map((day, index) => (
          <span key={day.date} className={day.date === dateStr ? "text-label" : ""}>
            {WEEKDAYS[index]}
          </span>
        ))}
      </div>
      <Link
        href="/trends"
        className="group mt-3 inline-flex items-center gap-1 self-end text-foot font-semibold text-secondary transition-colors duration-150 hover:text-label"
      >
        Trends
        <CaretRight
          weight="bold"
          className="size-3.5 transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </section>
  );
}
