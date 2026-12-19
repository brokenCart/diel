"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { parseClock, toClock, type ClockParts } from "@/lib/health/clock";
import { cn } from "@/lib/utils";

const ROW_PX = 36;
const SETTLE_MS = 120;
const TYPING_MS = 1200;

const HOURS = Array.from({ length: 12 }, (_, hour) => String(hour || 12));
const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0"));
const PERIODS = ["AM", "PM"];

/** One scrolling column. Scroll, tap a row, use the arrow keys, or type. */
function Wheel({
  label,
  items,
  index,
  onChange,
  loop = false,
  className,
}: {
  label: string;
  items: string[];
  index: number;
  onChange: (next: number) => void;
  /** Repeats the list so it can be scrolled past either end. */
  loop?: boolean;
  className?: string;
}) {
  const count = items.length;
  const ref = useRef<HTMLDivElement>(null);
  const byUser = useRef(false);
  const touching = useRef(false);
  const settleTimerRef = useRef(0);
  const typed = useRef({ text: "", at: 0 });
  const [centered, setCentered] = useState(index);
  const rows = loop ? [...items, ...items, ...items] : items;

  const wrap = (row: number) => ((row % count) + count) % count;

  useLayoutEffect(() => {
    // Only the first position. Later changes scroll there below.
    ref.current!.scrollTop = ((loop ? count : 0) + index) * ROW_PX;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = ref.current!;
    let row = Math.round(el.scrollTop / ROW_PX);
    if (loop && Math.floor(row / count) !== 1) {
      row = count + wrap(row);
      el.scrollTop = row * ROW_PX;
    }
    let delta = index - wrap(row);
    if (delta === 0) {
      setCentered(index);
      return;
    }
    if (loop && Math.abs(delta) > count / 2) delta -= Math.sign(delta) * count;
    const targetRow = loop
      ? Math.max(0, Math.min(rows.length - 1, row + delta))
      : Math.max(0, Math.min(count - 1, index));
    byUser.current = false;
    setCentered(index);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: targetRow * ROW_PX, behavior: still ? "auto" : "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, count, loop, rows.length]);

  const track = useEffectEvent(() => {
    const el = ref.current;
    if (el) setCentered(wrap(Math.round(el.scrollTop / ROW_PX)));
  });

  const settleNow = () => {
    const el = ref.current;
    // The panel can close while the wheel is still moving.
    if (!el) return;
    const row = Math.round(el.scrollTop / ROW_PX);
    // Back to the middle copy, where there is room to scroll both ways.
    if (loop && Math.floor(row / count) !== 1) {
      el.scrollTop = (count + wrap(row)) * ROW_PX;
    }
    if (byUser.current && wrap(row) !== index) onChange(wrap(row));
  };

  const settle = useEffectEvent(settleNow);

  useEffect(() => {
    const el = ref.current!;
    const wait = () => {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(
        () => (touching.current ? wait() : settle()),
        SETTLE_MS
      );
    };
    const handleScroll = () => {
      track();
      wait();
    };
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (settleTimerRef.current) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = 0;
        settle();
      }
      el.removeEventListener("scroll", handleScroll);
    };
  }, []);

  /** Moves on once no further digit could follow, so "1130p" types a whole time. */
  function type(key: string, now: number, column: HTMLElement) {
    const next = column.parentElement?.nextElementSibling?.querySelector<HTMLElement>(
      '[role="spinbutton"]'
    );
    if (!/\d/.test(items[0])) {
      const match = items.findIndex((item) => item[0].toLowerCase() === key.toLowerCase());
      if (match >= 0) onChange(match);
      return;
    }
    if (!/^\d$/.test(key)) return;
    const fresh = now - typed.current.at > TYPING_MS;
    const find = (text: string) => items.findIndex((item) => Number(item) === Number(text));
    let text = fresh ? key : typed.current.text + key;
    if (text.length > 2 || find(text) < 0) text = key;
    typed.current = { text, at: now };
    const match = find(text);
    if (match >= 0) onChange(match);
    const canGrow =
      text.length === 1 &&
      items.some((item) => item.length === 2 && Number(item[0]) === Number(text));
    if (!canGrow && match >= 0) {
      typed.current = { text: "", at: 0 };
      next?.focus();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const numeric = /\d/.test(items[0]);
    const steps: Record<string, number> = {
      ArrowUp: numeric ? 1 : -1,
      ArrowDown: numeric ? -1 : 1,
      PageUp: numeric ? 10 : -1,
      PageDown: numeric ? -10 : 1,
    };
    const step = steps[e.key];
    if (step !== undefined) {
      e.preventDefault();
      const next = index + step;
      onChange(loop ? wrap(next) : Math.max(0, Math.min(count - 1, next)));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChange(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onChange(count - 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const cell = e.currentTarget.parentElement;
      const sibling =
        e.key === "ArrowLeft" ? cell?.previousElementSibling : cell?.nextElementSibling;
      sibling?.querySelector<HTMLElement>('[role="spinbutton"]')?.focus();
    } else if (e.key === " ") {
      e.preventDefault();
    } else if (e.key.length === 1) {
      type(e.key, e.timeStamp, e.currentTarget);
    }
  }

  return (
    <div className={cn("relative", className)}>
      <div
        ref={ref}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={count - 1}
        aria-valuenow={index}
        aria-valuetext={items[index]}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (settleTimerRef.current) {
            window.clearTimeout(settleTimerRef.current);
            settleTimerRef.current = 0;
            settleNow();
          }
        }}
        onWheel={() => {
          byUser.current = true;
        }}
        onPointerDown={() => {
          byUser.current = true;
        }}
        onTouchStart={() => {
          byUser.current = true;
          touching.current = true;
        }}
        onTouchEnd={(e) => {
          if (e.touches.length === 0) touching.current = false;
        }}
        onTouchCancel={() => {
          touching.current = false;
        }}
        className="wheel no-scrollbar peer outline-none"
      >
        {rows.map((item, row) => (
          <div
            key={row}
            aria-hidden="true"
            onClick={() => {
              const target = row % count;
              byUser.current = false;
              if (settleTimerRef.current) {
                window.clearTimeout(settleTimerRef.current);
                settleTimerRef.current = 0;
              }
              const el = ref.current;
              if (el) {
                const still = window.matchMedia(
                  "(prefers-reduced-motion: reduce)"
                ).matches;
                const centerRow = (loop ? count : 0) + target;
                el.scrollTo({
                  top: centerRow * ROW_PX,
                  behavior: still ? "auto" : "smooth",
                });
              }
              setCentered(target);
              if (target !== index) onChange(target);
            }}
            className={cn(
              "flex h-9 cursor-pointer snap-center items-center justify-center text-title tabular-nums transition-colors duration-150",
              row % count === centered ? "font-semibold text-label" : "font-medium text-secondary"
            )}
          >
            {item}
          </div>
        ))}
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0.5 top-1/2 h-9 -translate-y-1/2 rounded-xl outline-water peer-focus-visible:outline-2"
      />
    </div>
  );
}

/** Hour, minute, and AM/PM wheels for an `HH:mm` time. */
export function TimeWheel({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const parts = parseClock(value);
  const update = (patch: Partial<ClockParts>) => onChange(toClock({ ...parts, ...patch }));

  return (
    <div role="group" aria-label={label} className="relative mx-auto flex w-60 select-none">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-1/2 h-9 -translate-y-1/2 rounded-xl bg-fill"
      />
      <Wheel
        label="Hour"
        items={HOURS}
        index={parts.hour}
        onChange={(hour) => update({ hour })}
        loop
        className="flex-1"
      />
      <Wheel
        label="Minute"
        items={MINUTES}
        index={parts.minute}
        onChange={(minute) => update({ minute })}
        loop
        className="flex-1"
      />
      <Wheel
        label="AM or PM"
        items={PERIODS}
        index={parts.period}
        onChange={(period) => update({ period })}
        className="flex-1"
      />
    </div>
  );
}
