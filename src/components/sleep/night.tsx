import type { ReactNode } from "react";
import type { SleepLogDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatTime } from "@/components/day/entries";

// Percent positions, kept clear of the text column on the left.
const STARS = [
  [58, 12, 2],
  [67, 30, 1.5],
  [74, 9, 1.5],
  [81, 22, 2.5],
  [88, 40, 1.5],
  [93, 14, 2],
  [96, 31, 1.5],
  [63, 46, 1.5],
] as const;

/** Night sky surface. Dark in both themes. */
export function NightSky({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-card bg-linear-to-b from-[#1a1752] to-[#4038a8] text-white",
        className
      )}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        {STARS.map(([left, top, size], index) => (
          <span
            key={`${left}-${top}`}
            className="absolute animate-star-in rounded-full bg-white/70"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: size,
              height: size,
              animationDelay: `calc(${index} * var(--motion-stagger))`,
            }}
          />
        ))}
      </div>
      {children}
    </div>
  );
}

export const STAGES = [
  { key: "deepMinutes", label: "Deep", className: "bg-indigo-300" },
  { key: "lightMinutes", label: "Light", className: "bg-sky-300" },
  { key: "remMinutes", label: "REM", className: "bg-fuchsia-300" },
  { key: "awakeMinutes", label: "Awake", className: "bg-orange-300" },
] as const;

/** Bedtime to wake time as one bar, split by stage when stages were logged. */
export function SleepSpan({
  log,
  compact = false,
}: {
  log: SleepLogDto;
  /** Drops the times, for narrow tiles. */
  compact?: boolean;
}) {
  const stages = STAGES.map((stage) => ({
    ...stage,
    minutes: log[stage.key] ?? 0,
  })).filter((stage) => stage.minutes > 0);
  const total = stages.reduce((sum, stage) => sum + stage.minutes, 0);

  return (
    <div>
      <div
        aria-hidden="true"
        className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-white/20"
      >
        {total > 0 ? (
          stages.map((stage) => (
            <span
              key={stage.key}
              className={cn(
                "origin-left animate-bar-x transition-[opacity] duration-500 ease-ios motion-reduce:transition-none",
                stage.className
              )}
              style={{ width: `${(stage.minutes / total) * 100}%` }}
            />
          ))
        ) : (
          <span className="w-full origin-left animate-bar-x bg-indigo-300" />
        )}
      </div>
      {compact ? null : (
        <div className="mt-2 flex justify-between gap-2 text-foot font-medium tabular-nums text-indigo-100">
          <span>{formatTime(log.bedtime)}</span>
          <span>{formatTime(log.wakeTime)}</span>
        </div>
      )}
    </div>
  );
}
