"use client";

import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Collapsible } from "@/components/ui/motion";

function shortDate(dateStr: string, todayStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: dateStr.slice(0, 4) === todayStr.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dateStr}T12:00:00.000Z`));
}

/** Date and time on one row. The date opens a calendar under the row. */
export function DateTimeRow({
  id,
  label,
  value,
  todayStr,
  open,
  onToggle,
  onChange,
}: {
  id: string;
  label: string;
  /** Local `YYYY-MM-DDTHH:mm`. The time part is empty while it is being cleared. */
  value: string;
  todayStr: string;
  open: boolean;
  onToggle: () => void;
  onChange: (next: string) => void;
}) {
  const [date, time = ""] = value.split("T");
  return (
    <div>
      <div className="flex min-h-13 items-center gap-2 py-2 pl-4 pr-3 max-[359px]:gap-1.5">
        <span className="mr-auto whitespace-nowrap text-headline">{label}</span>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${label} date, ${shortDate(date, todayStr)}`}
          onClick={onToggle}
          className={cn(
            "h-9 shrink-0 whitespace-nowrap rounded-xl px-3 text-sub font-medium tabular-nums transition duration-150 ease-ios active:scale-95 max-[359px]:px-2",
            open ? "bg-label text-inverse" : "bg-fill hover:bg-fill/80"
          )}
        >
          {shortDate(date, todayStr)}
        </button>
        <input
          id={id}
          type="time"
          required
          aria-label={`${label} time`}
          value={time}
          onChange={(e) => onChange(`${date}T${e.target.value}`)}
          className="h-9 shrink-0 rounded-xl bg-fill px-3 text-sub font-medium tabular-nums max-[359px]:w-22 max-[359px]:px-1.5"
        />
      </div>
      <Collapsible open={open}>
        <div className="px-3 pb-3 pl-4 pt-1">
          <Calendar
            value={date}
            todayStr={todayStr}
            onSelect={(next) => {
              onChange(`${next}T${time}`);
              onToggle();
            }}
          />
        </div>
      </Collapsible>
    </div>
  );
}
