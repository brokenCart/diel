"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const DURATION_MS = 650;

/** Counts from the previous value to the next one. The first render is immediate. */
export function AnimatedNumber({
  value,
  format,
}: {
  value: number;
  format: (value: number) => ReactNode;
}) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    if (from === value) return;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = instant ? 1 : Math.max(0, Math.min(1, (now - startedAt) / DURATION_MS));
      const eased = 1 - Math.pow(1 - t, 4);
      const next = t === 1 ? value : from + (value - from) * eased;
      shownRef.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{format(shown)}</>;
}
