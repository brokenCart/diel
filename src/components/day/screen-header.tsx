"use client";

import Link from "next/link";
import { useRef } from "react";
import { formatRelativeDay } from "@/lib/health/dates";
import { CalendarBlank } from "@/components/ui/icons";
import { useDay } from "./day-provider";

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-b from-zinc-400 to-zinc-500 text-headline font-semibold text-white dark:from-zinc-500 dark:to-zinc-600 ${className ?? ""}`}
    >
      {(name.trim().charAt(0) || "D").toUpperCase()}
    </span>
  );
}

function formatDate(dateStr: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
    new Date(`${dateStr}T12:00:00.000Z`)
  );
}

/** Large title, the selected day, a calendar jump, and the account avatar on phones. */
export function ScreenHeader({ title }: { title?: string }) {
  const { dateStr, todayStr, setDate, data, user } = useDay();
  const inputRef = useRef<HTMLInputElement>(null);
  const relative = formatRelativeDay(dateStr, todayStr);
  const isNamedDay = /^(Today|Yesterday|Tomorrow)$/.test(relative);
  const day = isNamedDay
    ? relative
    : formatDate(dateStr, { month: "short", day: "numeric" });
  const longDate = formatDate(dateStr, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const subtitle = title
    ? dateStr === todayStr
      ? `Today, ${formatDate(dateStr, { month: "long", day: "numeric" })}`
      : longDate
    : isNamedDay
      ? longDate
      : formatDate(dateStr, { weekday: "long" });

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  return (
    <header className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="truncate text-large font-bold">{title ?? day}</h1>
        {/* The date depends on the viewer's clock, so it waits for client data. */}
        <p className="min-h-5 truncate text-sub font-medium text-secondary">
          {data ? subtitle : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        {data && dateStr !== todayStr ? (
          <button
            type="button"
            onClick={() => setDate(todayStr)}
            className="h-10 rounded-full bg-surface px-4 text-sub font-semibold transition-transform active:scale-95"
          >
            Today
          </button>
        ) : null}
        <span className="relative">
          <button
            type="button"
            onClick={openPicker}
            aria-label="Pick a date"
            className="flex size-10 items-center justify-center rounded-full bg-surface transition-transform active:scale-90"
          >
            <CalendarBlank weight="bold" className="size-5" aria-hidden="true" />
          </button>
          <input
            ref={inputRef}
            type="date"
            tabIndex={-1}
            aria-hidden="true"
            value={dateStr}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
            suppressHydrationWarning
            className="pointer-events-none absolute inset-0 opacity-0"
          />
        </span>
        <Link href="/settings" aria-label="Settings" className="rounded-full md:hidden">
          <Avatar name={user.name || user.email} />
        </Link>
      </div>
    </header>
  );
}
