"use client";

import { formatClock } from "@/lib/health/clock";
import { Calendar } from "@/components/ui/calendar";
import { PickerPill } from "@/components/ui/form";
import { Collapsible } from "@/components/ui/motion";
import { TimeWheel } from "@/components/ui/time-wheel";

function shortDate(dateStr: string, todayStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: dateStr.slice(0, 4) === todayStr.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dateStr}T12:00:00.000Z`));
}

export type DateTimePart = "date" | "time";

/** Date and time on one row. Each opens its picker under the row. */
export function DateTimeRow({
  label,
  value,
  todayStr,
  open,
  onToggle,
  onChange,
}: {
  label: string;
  /** Local `YYYY-MM-DDTHH:mm`. */
  value: string;
  todayStr: string;
  open: DateTimePart | null;
  onToggle: (part: DateTimePart) => void;
  onChange: (next: string) => void;
}) {
  const [date, time] = value.split("T");
  return (
    <div>
      <div className="flex min-h-13 items-center gap-2 py-2 pl-4 pr-3 max-[359px]:gap-1.5">
        <span className="mr-auto whitespace-nowrap text-headline">{label}</span>
        <PickerPill
          open={open === "date"}
          aria-label={`${label} date, ${shortDate(date, todayStr)}`}
          onClick={() => onToggle("date")}
        >
          {shortDate(date, todayStr)}
        </PickerPill>
        <PickerPill
          open={open === "time"}
          aria-label={`${label} time, ${formatClock(time)}`}
          onClick={() => onToggle("time")}
        >
          {formatClock(time)}
        </PickerPill>
      </div>
      <Collapsible open={open === "date"}>
        <div className="px-3 pb-3 pl-4 pt-1">
          <Calendar
            value={date}
            todayStr={todayStr}
            onSelect={(next) => {
              onChange(`${next}T${time}`);
              onToggle("date");
            }}
          />
        </div>
      </Collapsible>
      <Collapsible open={open === "time"}>
        <div className="px-4 pb-3">
          <TimeWheel
            label={`${label} time`}
            value={time}
            onChange={(next) => onChange(`${date}T${next}`)}
          />
        </div>
      </Collapsible>
    </div>
  );
}
