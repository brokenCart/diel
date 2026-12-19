import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Domain } from "./icons";

export interface RingValue {
  id: string;
  /** 0 to 1 and beyond; anything over 1 draws a full ring. */
  ratio: number;
  className: string;
}

const RING_STROKES: Record<Domain, string> = {
  water: "text-sky-500",
  food: "text-emerald-500",
  exercise: "text-orange-500",
  sleep: "text-indigo-500 dark:text-indigo-400",
};

export function ratioOf(value: number, goal: number): number {
  return goal > 0 ? Math.max(0, value / goal) : 0;
}

export function domainRings(ratios: Record<Domain, number>): RingValue[] {
  return (["water", "food", "exercise", "sleep"] as const).map((id) => ({
    id,
    ratio: ratios[id],
    className: RING_STROKES[id],
  }));
}

/** Concentric progress rings, outermost first. Decorative: pair with visible text. */
export function Rings({
  rings,
  size,
  stroke,
  gap = 2,
  animate = false,
  children,
  className,
}: {
  rings: RingValue[];
  size: number;
  stroke: number;
  gap?: number;
  animate?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  const center = size / 2;
  return (
    <div className={cn("relative aspect-square shrink-0", className)}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="size-full -rotate-90"
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        aria-hidden="true"
      >
        {rings.map((ring, index) => {
          const radius = center - stroke / 2 - index * (stroke + gap);
          const length = 2 * Math.PI * radius;
          const filled = Math.min(1, ring.ratio);
          return (
            <g key={ring.id} className={ring.className}>
              <circle
                cx={center}
                cy={center}
                r={radius}
                className="opacity-20 dark:opacity-25"
              />
              <circle
                cx={center}
                cy={center}
                r={radius}
                strokeLinecap="round"
                strokeDasharray={length}
                strokeDashoffset={length * (1 - filled)}
                style={
                  {
                    "--ring-length": length,
                    animationDelay: `${index * 70}ms`,
                  } as React.CSSProperties
                }
                className={cn(
                  "transition-[stroke-dashoffset,opacity] duration-[var(--duration-ring)] ease-ios",
                  filled > 0 ? "opacity-100" : "opacity-0",
                  animate && filled > 0 ? "animate-ring" : ""
                )}
              />
            </g>
          );
        })}
      </svg>
      {children ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      ) : null}
    </div>
  );
}
