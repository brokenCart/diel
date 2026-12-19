import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

const WAVE =
  "M0 12 C 50 0, 100 0, 150 12 S 250 24, 300 12 S 400 0, 450 12 S 550 24, 600 12 V 40 H 0 Z";

/** A vessel that fills to `ratio`. The surface sloshes once whenever the level changes. */
export function Tank({
  ratio,
  children,
  className,
}: {
  ratio: number;
  children: ReactNode;
  className?: string;
}) {
  const level = Math.min(1, Math.max(0, ratio));
  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-card bg-sky-200 text-sky-950 dark:bg-[#0c2f45] dark:text-white",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="tank-fill absolute inset-0 -z-10"
        style={{ "--tank-offset": `${(1 - level) * 100}%` } as CSSProperties}
      >
        {level > 0 && level < 1 ? (
          <>
            <svg
              key={`back-${level}`}
              viewBox="0 0 600 40"
              preserveAspectRatio="none"
              className="absolute bottom-full left-0 h-6 w-[200%] translate-y-px animate-slosh text-sky-400/60 [animation-direction:reverse] dark:text-sky-600/50"
            >
              <path d={WAVE} fill="currentColor" />
            </svg>
            <svg
              key={`front-${level}`}
              viewBox="0 0 600 40"
              preserveAspectRatio="none"
              className="absolute bottom-full left-0 h-4 w-[200%] translate-y-px animate-slosh text-sky-400 dark:text-sky-700"
            >
              <path d={WAVE} fill="currentColor" />
            </svg>
          </>
        ) : null}
        <div className="h-full bg-sky-400 dark:bg-sky-700" />
      </div>
      {level >= 1 ? (
        <div
          key="goal-sheen"
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/3 -z-10 w-1/2 animate-goal-sheen bg-linear-to-r from-transparent via-white/30 to-transparent opacity-0 motion-reduce:hidden"
        />
      ) : null}
      {children}
    </div>
  );
}
