"use client";

import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatReadableDate, getTodayDateStr } from "@/lib/health/dates";
import { Button } from "./button";

export function DateNavigator({
  dateStr,
  onChange,
}: {
  dateStr: string;
  onChange: (nextDate: string) => void;
}) {
  const todayStr = getTodayDateStr(new Date().getTimezoneOffset());
  const isToday = dateStr === todayStr;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-white p-1 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange(addDays(dateStr, -1))}
          aria-label="Previous day"
          className="h-8 w-8 px-0"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <label className="relative flex cursor-pointer items-center gap-1.5 px-2.5 text-sm font-medium">
          <Calendar className="h-3.5 w-3.5 text-zinc-500" />
          <span>{isToday ? `Today, ${formatReadableDate(dateStr)}` : formatReadableDate(dateStr)}</span>
          <input
            type="date"
            value={dateStr}
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value);
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Select date"
          />
        </label>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange(addDays(dateStr, 1))}
          aria-label="Next day"
          className="h-8 w-8 px-0"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {!isToday ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onChange(todayStr)}
        >
          Jump to Today
        </Button>
      ) : null}
    </div>
  );
}
