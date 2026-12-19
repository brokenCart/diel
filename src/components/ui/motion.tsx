"use client";

import {
  ViewTransition,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

export type SwapDirection = "none" | "forward" | "back";

/** Route-level ViewTransition wrapper for authenticated and auth pages. */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="route-enter" exit="route-exit" default="none">
      {children}
    </ViewTransition>
  );
}

/** Shared-element morph wrapper pairing Today tiles with domain hero vessels. */
export function VesselTransition({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <ViewTransition name={name} share="vessel-morph" default="none">
      {children}
    </ViewTransition>
  );
}

/** Smooth vertical disclosure using CSS Grid row interpolation with delayed unmount. */
export function Collapsible({
  open,
  children,
  className,
  contentClassName,
  exitMs = 200,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  exitMs?: number;
}) {
  const [prevOpen, setPrevOpen] = useState(open);
  const [exiting, setExiting] = useState(false);
  const [expanded, setExpanded] = useState(open);
  const [settled, setSettled] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setExiting(false);
      setExpanded(false);
      setSettled(false);
    } else {
      setExiting(true);
      setExpanded(false);
      setSettled(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    let frame1 = 0;
    let frame2 = 0;
    frame1 = window.requestAnimationFrame(() => {
      frame2 = window.requestAnimationFrame(() => {
        setExpanded(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(frame1);
      window.cancelAnimationFrame(frame2);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !expanded || settled) return;
    const timer = window.setTimeout(() => setSettled(true), 350);
    return () => window.clearTimeout(timer);
  }, [open, expanded, settled]);

  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => {
      setExiting(false);
    }, exitMs);
    return () => window.clearTimeout(timer);
  }, [exiting, exitMs]);

  if (!open && !exiting) return null;

  return (
    <div
      data-state={open && expanded ? "open" : "closed"}
      aria-hidden={!open || undefined}
      inert={!open ? true : undefined}
      onTransitionEnd={(e) => {
        if (
          e.target === e.currentTarget &&
          open &&
          expanded &&
          (e.propertyName === "grid-template-rows" || e.propertyName === "opacity")
        ) {
          setSettled(true);
        }
      }}
      className={cn("collapsible", className)}
    >
      <div
        className={cn(
          "min-h-0",
          open && settled ? "overflow-visible" : "overflow-hidden",
          contentClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Keyed container for smooth directional or crossfade swaps between views. */
export function ViewSwap({
  swapKey,
  direction = "none",
  children,
  className,
}: {
  swapKey: string | number;
  direction?: SwapDirection;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      key={swapKey}
      className={cn(
        direction === "forward"
          ? "animate-slide-left"
          : direction === "back"
            ? "animate-slide-right"
            : "animate-view-in",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Sliding selection thumb for equal-sized horizontal or vertical nav/segmented tracks. */
export function SlidingIndicator({
  count,
  index,
  orientation = "horizontal",
  insetClassName = "inset-y-0 left-0",
  paddingRem = 0,
  itemSizeRem = 3,
  gapRem = 0,
  className,
}: {
  count: number;
  index: number;
  orientation?: "horizontal" | "vertical";
  insetClassName?: string;
  paddingRem?: number;
  itemSizeRem?: number;
  gapRem?: number;
  className?: string;
}) {
  const [lastIndex, setLastIndex] = useState(Math.max(0, index));

  if (index >= 0 && index !== lastIndex) {
    setLastIndex(index);
  }

  if (count <= 0) return null;

  const visible = index >= 0;
  const displayIndex = visible ? index : lastIndex;

  const style: CSSProperties =
    orientation === "vertical"
      ? {
          height: `${itemSizeRem}rem`,
          transform: `translateY(${displayIndex * (itemSizeRem + gapRem)}rem)`,
        }
      : {
          width:
            paddingRem > 0
              ? `calc((100% - ${paddingRem * 2}rem) / ${count})`
              : `calc(100% / ${count})`,
          transform: `translateX(${displayIndex * 100}%)`,
        };

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute transition-[transform,scale,opacity] duration-[var(--duration-flow)] ease-ios motion-reduce:transition-none",
        insetClassName,
        visible ? "opacity-100 scale-100" : "opacity-0 scale-95",
        className
      )}
      style={style}
    />
  );
}

/** Gentle entrance container for loaded surfaces replacing skeletons. */
export function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("animate-surface-in", className)}>{children}</div>;
}

/** Staggered flow wrapper for screen sections and cards across all browsers. */
export function FlowItem({
  index = 0,
  children,
  className,
}: {
  index?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("flow-item", className)}
      style={{ "--flow-index": Math.min(index, 6) } as CSSProperties}
    >
      {children}
    </div>
  );
}
