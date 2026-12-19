"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { formatRelativeDay } from "@/lib/health/dates";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { CalendarBlank, ChartLineUp } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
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

/** Large title, the selected day, a calendar jump, optional week strip, and the account avatar on phones. */
export function ScreenHeader({
  title,
  strip,
}: {
  title?: string;
  strip?: ReactNode;
}) {
  const { dateStr, todayStr, setDate, data, user } = useDay();
  // A new key on each opening starts the calendar at the selected month.
  const [calendar, setCalendar] = useState({ open: false, key: 0 });
  const openCalendar = () =>
    setCalendar((prev) => ({ open: true, key: prev.key + 1 }));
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

  const showTodayJump = Boolean(data && dateStr !== todayStr);

  return (
    <header
      className="flow-item grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 sm:gap-x-4 sm:gap-y-4 xl:grid-cols-[minmax(0,1fr)_auto_auto]"
      style={{ "--flow-index": 0 } as CSSProperties}
    >
      <div className="min-w-0">
        <h1
          className={cn(
            "truncate font-bold",
            showTodayJump ? "text-figure sm:text-large" : "text-large"
          )}
        >
          {title ?? day}
        </h1>
        {/* The date depends on the viewer's clock, so it waits for client data. */}
        <p
          key={data ? dateStr : "empty"}
          className={cn(
            "min-h-5 truncate text-sub font-medium text-secondary",
            data ? "animate-view-in" : ""
          )}
        >
          {data ? subtitle : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-2.5">
        {showTodayJump ? (
          <button
            type="button"
            onClick={() => setDate(todayStr)}
            className="h-10 animate-pill-in rounded-full bg-surface px-3 text-foot font-semibold transition duration-150 ease-ios hover:bg-surface/80 active:scale-[var(--motion-scale-press)] sm:px-4 sm:text-sub"
          >
            Today
          </button>
        ) : null}
        <button
          type="button"
          onClick={openCalendar}
          aria-label="Pick a date"
          aria-haspopup="dialog"
          className="flex size-10 items-center justify-center rounded-full bg-surface transition duration-150 ease-ios hover:bg-surface/80 active:scale-90"
        >
          <CalendarBlank weight="bold" className="size-5" aria-hidden="true" />
        </button>
        <Link
          href="/trends"
          aria-label="Trends"
          className="flex size-10 items-center justify-center rounded-full bg-surface transition duration-150 ease-ios hover:bg-surface/80 active:scale-90 md:hidden"
        >
          <ChartLineUp weight="bold" className="size-5" aria-hidden="true" />
        </Link>
        <Link
          href="/settings"
          aria-label="Settings"
          className="rounded-full transition duration-150 ease-ios active:scale-[var(--motion-scale-press)] md:hidden"
        >
          <Avatar name={user.name || user.email} />
        </Link>
      </div>
      {strip ? (
        <div className="col-span-2 xl:col-span-1 xl:w-[27.5rem] 2xl:w-[30rem]">
          {strip}
        </div>
      ) : null}
      <Sheet
        open={calendar.open}
        onClose={() => setCalendar((prev) => ({ ...prev, open: false }))}
        title="Pick a date"
      >
        <div className="overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {calendar.key > 0 ? (
            <Calendar
              key={calendar.key}
              value={dateStr}
              todayStr={todayStr}
              focusOnOpen
              onSelect={(date) => {
                setDate(date);
                setCalendar((prev) => ({ ...prev, open: false }));
              }}
            />
          ) : null}
        </div>
      </Sheet>
    </header>
  );
}
