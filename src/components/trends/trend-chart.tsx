"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatReadableDate } from "@/lib/health/dates";
import { cn } from "@/lib/utils";
import type { Domain } from "@/components/ui/icons";

const fillSolid: Record<Domain, string> = {
  water: "fill-sky-500",
  food: "fill-emerald-500",
  exercise: "fill-orange-500",
  sleep: "fill-indigo-500 dark:fill-indigo-400",
};

const fillFaint: Record<Domain, string> = {
  water: "fill-sky-500/35",
  food: "fill-emerald-500/35",
  exercise: "fill-orange-500/35",
  sleep: "fill-indigo-500/35 dark:fill-indigo-400/35",
};

function shortDate(dateStr: string): string {
  const date = new Date(`${dateStr}T12:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function pickTickIndices(count: number): number[] {
  if (count <= 1) return count === 1 ? [0] : [];
  if (count <= 7) return Array.from({ length: count }, (_, i) => i);
  const mid = Math.floor((count - 1) / 2);
  return [0, mid, count - 1];
}

export function TrendChart({
  domain,
  values,
  goal,
  format,
  selectedIndex,
  onSelect,
  ariaLabel,
}: {
  domain: Domain;
  values: { date: string; value: number }[];
  goal: number;
  format: (value: number) => string;
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(360);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const next = Math.max(240, Math.round(entry.contentRect.width));
      setChartWidth((prev) => (prev === next ? prev : next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const count = values.length;
  const maxVal = Math.max(
    goal > 0 ? goal * 1.15 : 0,
    ...values.map((d) => d.value),
    1
  );

  const width = chartWidth;
  const height = 144;
  const padX = 4;
  const padTop = 8;
  const padBottom = 6;
  const plotHeight = height - padTop - padBottom;
  const plotWidth = width - padX * 2;

  const slot = count > 0 ? plotWidth / count : plotWidth;
  const gap =
    count <= 7
      ? Math.min(14, Math.max(8, slot * 0.22))
      : count <= 31
        ? Math.min(6, Math.max(2.5, slot * 0.24))
        : Math.min(3, Math.max(1, slot * 0.2));
  const barWidth = Math.max(1.8, slot - gap);
  const radius = Math.min(5, barWidth / 2);

  const goalY =
    goal > 0
      ? padTop + plotHeight - Math.min(1, goal / maxVal) * plotHeight
      : null;

  const displayIndex = hoveredIndex ?? selectedIndex;
  const active =
    displayIndex !== null && values[displayIndex] ? values[displayIndex] : null;

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (count === 0) return;
    if (e.key === "Escape") {
      if (selectedIndex !== null || hoveredIndex !== null) {
        e.preventDefault();
        setHoveredIndex(null);
        onSelect(null);
      }
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setHoveredIndex(null);
      onSelect(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      setHoveredIndex(null);
      onSelect(count - 1);
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setHoveredIndex(null);
    if (selectedIndex === null) {
      onSelect(e.key === "ArrowLeft" ? count - 1 : 0);
      return;
    }
    const next =
      e.key === "ArrowRight"
        ? Math.min(count - 1, selectedIndex + 1)
        : Math.max(0, selectedIndex - 1);
    onSelect(next);
  }

  const ticks = pickTickIndices(count);

  return (
    <div className="space-y-2">
      <div className="flex min-h-5 items-center justify-between text-foot text-secondary">
        <span aria-live="polite" aria-atomic="true">
          {active
            ? `${formatReadableDate(active.date)}: ${format(active.value)}`
            : "Tap a bar to inspect"}
        </span>
        {selectedIndex !== null ? (
          <button
            type="button"
            onClick={() => {
              setHoveredIndex(null);
              onSelect(null);
            }}
            className="font-semibold text-secondary hover:text-label"
          >
            Clear
          </button>
        ) : null}
      </div>

      <div
        ref={containerRef}
        role="group"
        tabIndex={0}
        aria-label={
          active
            ? `${ariaLabel}. Selected ${formatReadableDate(active.date)}, ${format(active.value)}`
            : `${ariaLabel}. Use left or right arrow keys to inspect days`
        }
        onKeyDown={handleKeyDown}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setHoveredIndex(null);
        }}
        className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-water"
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-36 w-full overflow-visible"
          role="img"
          aria-hidden="true"
        >
          {goalY !== null ? (
            <line
              x1={padX}
              y1={goalY}
              x2={width - padX}
              y2={goalY}
              stroke="currentColor"
              strokeWidth="1.25"
              strokeDasharray="4 4"
              className="text-secondary opacity-40"
            />
          ) : null}

          <g key={`${ariaLabel}-${count}-${values[0]?.date ?? ""}`}>
            {values.map((day, index) => {
              const x = padX + index * slot + (slot - barWidth) / 2;
              const ratio = Math.max(0, Math.min(1, day.value / maxVal));
              const rawBarHeight = ratio * plotHeight;
              const barHeight = day.value === 0 ? 3 : Math.max(4, rawBarHeight);
              const y = padTop + plotHeight - barHeight;
              const isSelected = displayIndex === index;
              const isPinned = selectedIndex === index;

              return (
                <g key={day.date}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={radius}
                    style={{
                      transformBox: "fill-box",
                      transformOrigin: "center bottom",
                      animationDelay: `calc(${((index / Math.max(1, count - 1)) * 5).toFixed(2)} * var(--motion-stagger))`,
                    }}
                    className={cn(
                      "animate-bar-rise transition-[opacity,fill] duration-150 ease-out",
                      day.value === 0
                        ? "fill-zinc-400/25 dark:fill-zinc-600/35"
                        : isSelected
                          ? fillSolid[domain]
                          : displayIndex === null
                            ? fillSolid[domain]
                            : fillFaint[domain]
                    )}
                  />
                  <rect
                    x={padX + index * slot}
                    y={0}
                    width={slot}
                    height={height}
                    fill="transparent"
                    className="cursor-pointer"
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse") setHoveredIndex(index);
                    }}
                    onClick={() => onSelect(isPinned ? null : index)}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div
        aria-hidden="true"
        className="flex items-center justify-between text-cap font-semibold text-secondary"
      >
        {ticks.map((idx) => (
          <span key={values[idx].date}>{shortDate(values[idx].date)}</span>
        ))}
      </div>
    </div>
  );
}
