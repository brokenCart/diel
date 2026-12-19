"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatReadableDate } from "@/lib/health/dates";
import {
  formatDuration,
  formatVolume,
  formatWeight,
  type UnitSystem,
} from "@/lib/health/units";
import type { CorrelationInsight, CorrelationMetricKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const ACCENT_DOT: Record<CorrelationInsight["id"], string> = {
  sleep_vs_workout: "fill-indigo-500 dark:fill-indigo-400",
  sleep_quality_vs_exercise: "fill-orange-500",
  hydration_vs_exercise: "fill-sky-500",
};

const ACCENT_TEXT: Record<CorrelationInsight["id"], string> = {
  sleep_vs_workout: "text-sleep",
  sleep_quality_vs_exercise: "text-exercise",
  hydration_vs_exercise: "text-water",
};

function formatMetric(
  value: number,
  metric: CorrelationMetricKind,
  unitSystem: UnitSystem
): string {
  switch (metric) {
    case "sleep_hours":
      return formatDuration(Math.round(value * 60));
    case "sleep_quality":
      return `${Math.round(value * 10) / 10}/5`;
    case "minutes":
      return formatDuration(Math.round(value));
    case "volume_kg":
      return formatWeight(value, unitSystem);
    case "volume_ml":
      return formatVolume(value, unitSystem);
  }
}

function formatAxisValue(
  value: number,
  metric: CorrelationMetricKind,
  unitSystem: UnitSystem
): string {
  switch (metric) {
    case "sleep_hours":
      return `${Math.round(value * 10) / 10}h`;
    case "sleep_quality":
      return `${Math.round(value * 10) / 10}`;
    case "minutes":
      return `${Math.round(value)}m`;
    case "volume_kg":
      return formatWeight(Math.round(value), unitSystem);
    case "volume_ml":
      return formatVolume(Math.round(value), unitSystem);
  }
}

function buildTakeaway(
  insight: CorrelationInsight,
  unitSystem: UnitSystem
): string {
  const [first, second] = insight.buckets;
  if (
    first &&
    second &&
    first.averageY !== null &&
    second.averageY !== null &&
    first.count > 0 &&
    second.count > 0
  ) {
    const firstVal = formatMetric(first.averageY, insight.yMetric, unitSystem);
    const secondVal = formatMetric(second.averageY, insight.yMetric, unitSystem);
    return `${first.label}: ${firstVal} avg vs. ${secondVal} (${second.label.toLowerCase()}).`;
  }
  if (insight.stats.r !== null) {
    return `Pearson r = ${insight.stats.r.toFixed(2)} across ${insight.stats.sampleSize} paired days.`;
  }
  return `Logged across ${insight.stats.sampleSize} paired days.`;
}

export function CorrelationChart({
  insight,
  unitSystem,
}: {
  insight: CorrelationInsight;
  unitSystem: UnitSystem;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(360);
  const [pinnedDate, setPinnedDate] = useState<string | null>(null);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const { points, stats, buckets } = insight;
  const hasPlot = points.length >= 3;

  useEffect(() => {
    const el = plotRef.current;
    if (!hasPlot || !el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const next = Math.max(240, Math.round(entry.contentRect.width));
      setChartWidth((prev) => (prev === next ? prev : next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasPlot]);

  const width = chartWidth;
  const height = 176;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 14;
  const padBottom = 14;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xValues = points.map((p) => p.x);
  const yValues = points.map((p) => p.y);
  const rawMinX = xValues.length > 0 ? Math.min(...xValues) : 0;
  const rawMaxX = xValues.length > 0 ? Math.max(...xValues) : 1;
  const rawMinY = yValues.length > 0 ? Math.min(...yValues) : 0;
  const rawMaxY = yValues.length > 0 ? Math.max(...yValues) : 1;

  const spanX = rawMaxX - rawMinX;
  const minX = spanX > 0 ? rawMinX - spanX * 0.08 : rawMinX - 1;
  const maxX = spanX > 0 ? rawMaxX + spanX * 0.08 : rawMaxX + 1;

  const spanY = rawMaxY - rawMinY;
  const minY = Math.max(0, spanY > 0 ? rawMinY - spanY * 0.12 : rawMinY * 0.8);
  const maxY = spanY > 0 ? rawMaxY + spanY * 0.12 : Math.max(1, rawMaxY * 1.2);

  const toSvgX = (x: number) =>
    padLeft + ((x - minX) / Math.max(1e-6, maxX - minX)) * plotW;
  const toSvgY = (y: number) =>
    padTop + plotH - ((y - minY) / Math.max(1e-6, maxY - minY)) * plotH;

  let trendLine: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (
    stats.sampleSize >= 3 &&
    stats.slope !== null &&
    stats.intercept !== null &&
    stats.r !== null &&
    Math.abs(stats.r) >= 0.2
  ) {
    const slope = stats.slope;
    const intercept = stats.intercept;
    // Clip line segment mathematically to [minX, maxX] x [minY, maxY] to preserve slope.
    let x1 = minX;
    let y1 = slope * x1 + intercept;
    let x2 = maxX;
    let y2 = slope * x2 + intercept;
    if (slope !== 0) {
      if (y1 < minY) {
        y1 = minY;
        x1 = (minY - intercept) / slope;
      } else if (y1 > maxY) {
        y1 = maxY;
        x1 = (maxY - intercept) / slope;
      }
      if (y2 < minY) {
        y2 = minY;
        x2 = (minY - intercept) / slope;
      } else if (y2 > maxY) {
        y2 = maxY;
        x2 = (maxY - intercept) / slope;
      }
    }
    const valid =
      Number.isFinite(x1) &&
      Number.isFinite(x2) &&
      x1 >= minX - 1e-6 &&
      x1 <= maxX + 1e-6 &&
      x2 >= minX - 1e-6 &&
      x2 <= maxX + 1e-6 &&
      y1 >= minY - 1e-6 &&
      y1 <= maxY + 1e-6 &&
      y2 >= minY - 1e-6 &&
      y2 <= maxY + 1e-6;
    if (valid) {
      trendLine = {
        x1: toSvgX(x1),
        y1: toSvgY(y1),
        x2: toSvgX(x2),
        y2: toSvgY(y2),
      };
    }
  }

  const resolvedPinnedIdx = pinnedDate
    ? points.findIndex((p) => p.date === pinnedDate)
    : -1;
  const effectivePinnedDate = resolvedPinnedIdx >= 0 ? pinnedDate : null;
  const activeDate = hoveredDate ?? effectivePinnedDate;
  const activeIdx = activeDate ? points.findIndex((p) => p.date === activeDate) : -1;
  const activePoint = activeIdx >= 0 ? points[activeIdx] : null;

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (points.length === 0) return;
    if (e.key === "Escape") {
      if (activeDate !== null) {
        e.preventDefault();
        setHoveredDate(null);
        setPinnedDate(null);
      }
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setHoveredDate(null);
      setPinnedDate(points[0].date);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      setHoveredDate(null);
      setPinnedDate(points[points.length - 1].date);
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setHoveredDate(null);
    const baseIdx = resolvedPinnedIdx >= 0 ? resolvedPinnedIdx : activeIdx;
    if (baseIdx < 0) {
      setPinnedDate(e.key === "ArrowLeft" ? points[points.length - 1].date : points[0].date);
      return;
    }
    const nextIdx =
      e.key === "ArrowRight"
        ? Math.min(points.length - 1, baseIdx + 1)
        : Math.max(0, baseIdx - 1);
    setPinnedDate(points[nextIdx].date);
  }

  return (
    <section className="flex flex-col justify-between gap-4 rounded-card bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-headline font-semibold">{insight.title}</h3>
          <p
            aria-live="polite"
            aria-atomic="true"
            className="mt-0.5 text-foot text-secondary"
          >
            {activePoint
              ? `${formatReadableDate(activePoint.date)}: ${formatMetric(
                  activePoint.x,
                  insight.xMetric,
                  unitSystem
                )} · ${formatMetric(activePoint.y, insight.yMetric, unitSystem)}`
              : `${stats.sampleSize} paired ${stats.sampleSize === 1 ? "day" : "days"}`}
          </p>
        </div>
        {stats.r !== null ? (
          <span
            className={cn(
              "shrink-0 rounded-full bg-fill px-2.5 py-1 text-cap font-semibold tabular-nums",
              ACCENT_TEXT[insight.id]
            )}
          >
            r = {stats.r.toFixed(2)}
          </span>
        ) : null}
      </div>

      {points.length < 3 ? (
        <div className="flex min-h-40 items-center justify-center rounded-2xl bg-fill p-4 text-center">
          <p className="max-w-xs text-sub text-secondary">
            Log at least 3 paired days to see this pattern ({points.length} of 3
            logged).
          </p>
        </div>
      ) : (
        <div ref={plotRef} className="space-y-1.5">
          <div
            role="group"
            tabIndex={0}
            aria-label={
              activePoint
                ? `${insight.title}. Selected ${formatReadableDate(activePoint.date)}`
                : `${insight.title} scatter plot across ${points.length} days. Use arrow keys to inspect points`
            }
            onKeyDown={handleKeyDown}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setHoveredDate(null);
            }}
            className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-water"
          >
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-44 w-full overflow-visible"
              role="img"
              aria-hidden="true"
            >
              {[0.25, 0.5, 0.75].map((tick) => {
                const y = padTop + plotH * tick;
                return (
                  <line
                    key={tick}
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="currentColor"
                    strokeWidth="1"
                    className="text-separator"
                  />
                );
              })}

              {trendLine ? (
                <line
                  x1={trendLine.x1}
                  y1={trendLine.y1}
                  x2={trendLine.x2}
                  y2={trendLine.y2}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  className="animate-view-in text-secondary opacity-60"
                />
              ) : null}

              {points.map((pt, idx) => {
                const cx = toSvgX(pt.x);
                const cy = toSvgY(pt.y);
                const isSelected = activeDate === pt.date;
                const isPinned = effectivePinnedDate === pt.date;
                return (
                  <g key={pt.date}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 6.5 : 4.5}
                      style={{
                        transformBox: "fill-box",
                        transformOrigin: "center",
                        animationDelay: `calc(${((idx / Math.max(1, points.length - 1)) * 5).toFixed(2)} * var(--motion-stagger))`,
                      }}
                      className={cn(
                        "animate-dot-in transition-[r,opacity] duration-200 ease-ios",
                        ACCENT_DOT[insight.id],
                        activeDate !== null && !isSelected
                          ? "opacity-35"
                          : "opacity-90"
                      )}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={11}
                      fill="transparent"
                      className="cursor-pointer"
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") setHoveredDate(pt.date);
                      }}
                      onClick={() => setPinnedDate(isPinned ? null : pt.date)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex items-center justify-between text-cap font-medium tabular-nums text-secondary">
            <span>
              {insight.xLabel}: {formatAxisValue(rawMinX, insight.xMetric, unitSystem)}{" "}
              to {formatAxisValue(rawMaxX, insight.xMetric, unitSystem)}
            </span>
            <span>
              {insight.yLabel}: {formatAxisValue(rawMinY, insight.yMetric, unitSystem)}{" "}
              to {formatAxisValue(rawMaxY, insight.yMetric, unitSystem)}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {buckets.map((bucket) => (
          <div key={bucket.label} className="rounded-2xl bg-fill p-3">
            <p className="text-cap font-semibold text-secondary">{bucket.label}</p>
            <p className="mt-1 text-headline font-bold tabular-nums">
              {bucket.averageY !== null
                ? formatMetric(bucket.averageY, insight.yMetric, unitSystem)
                : "No data"}
            </p>
            <p className="text-cap text-secondary">
              {bucket.count} {bucket.count === 1 ? "day" : "days"}
            </p>
          </div>
        ))}
      </div>

      {points.length >= 3 ? (
        <p className="text-foot text-secondary">
          {buildTakeaway(insight, unitSystem)}
        </p>
      ) : null}
    </section>
  );
}
