"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { addDays, addMonths, getMonthWeeks } from "@/lib/health/dates";
import { cn } from "@/lib/utils";
import { ViewSwap, type SwapDirection } from "./motion";
import { CaretDown, CaretLeft, CaretRight } from "./icons";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function format(dateStr: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
    new Date(`${dateStr}T12:00:00.000Z`)
  );
}

/** The date a key moves to, or null when the key is not a calendar key. */
function dateForKey(key: string, date: string): string | null {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  switch (key) {
    case "ArrowLeft":
      return addDays(date, -1);
    case "ArrowRight":
      return addDays(date, 1);
    case "ArrowUp":
      return addDays(date, -7);
    case "ArrowDown":
      return addDays(date, 7);
    case "Home":
      return addDays(date, -weekday);
    case "End":
      return addDays(date, 6 - weekday);
    case "PageUp":
      return addMonths(date, -1);
    case "PageDown":
      return addMonths(date, 1);
    default:
      return null;
  }
}

/** Month calendar. Tap the month name to jump to another month or year. */
export function Calendar({
  value,
  todayStr,
  onSelect,
  focusOnOpen = false,
}: {
  value: string;
  todayStr: string;
  onSelect: (date: string) => void;
  /** Gives the selected day focus when the surrounding dialog opens. */
  focusOnOpen?: boolean;
}) {
  // The day that holds keyboard focus. Its month is the one on screen.
  const [cursor, setCursor] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setCursor(value);
  }
  const [pickingMonth, setPickingMonth] = useState(false);
  const [navDir, setNavDir] = useState<SwapDirection>("none");
  const gridRef = useRef<HTMLTableElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (!moveFocus.current || pickingMonth) return;
    moveFocus.current = false;
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-date="${cursor}"]`)
      ?.focus();
  }, [cursor, pickingMonth]);

  function handleKeyDown(e: KeyboardEvent<HTMLTableElement>) {
    const next = dateForKey(e.key, cursor);
    if (!next) return;
    e.preventDefault();
    moveFocus.current = true;
    const nextMonth = next.slice(0, 7);
    const currMonth = cursor.slice(0, 7);
    setNavDir(
      nextMonth === currMonth
        ? "none"
        : nextMonth > currMonth
          ? "forward"
          : "back"
    );
    setCursor(next);
  }

  const step = pickingMonth ? 12 : 1;
  const unit = pickingMonth ? "year" : "month";
  const arrowClass =
    "flex size-10 items-center justify-center rounded-full bg-fill transition duration-150 ease-ios hover:bg-fill/75 active:scale-[var(--motion-scale-press)]";

  return (
    <div
      onKeyDown={(e) => {
        if (pickingMonth && e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          moveFocus.current = true;
          setNavDir("none");
          setPickingMonth(false);
        }
      }}
    >
      <div className="flex items-center gap-2 pb-3">
        <button
          type="button"
          aria-expanded={pickingMonth}
          onClick={() => {
            setNavDir("none");
            setPickingMonth((prev) => {
              if (prev) moveFocus.current = true;
              return !prev;
            });
          }}
          className="-ml-2 mr-auto flex h-10 items-center gap-1.5 rounded-full px-2 text-headline font-semibold transition duration-150 ease-ios hover:bg-fill active:scale-[var(--motion-scale-press)]"
        >
          <span aria-live="polite">
            {format(
              cursor,
              pickingMonth ? { year: "numeric" } : { month: "long", year: "numeric" }
            )}
          </span>
          <CaretDown
            weight="bold"
            aria-hidden="true"
            className={cn(
              "size-3.5 text-secondary transition-transform duration-200 ease-ios",
              pickingMonth ? "rotate-180" : ""
            )}
          />
        </button>
        <button
          type="button"
          aria-label={`Previous ${unit}`}
          onClick={() => {
            setNavDir("back");
            setCursor((prev) => addMonths(prev, -step));
          }}
          className={arrowClass}
        >
          <CaretLeft weight="bold" className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Next ${unit}`}
          onClick={() => {
            setNavDir("forward");
            setCursor((prev) => addMonths(prev, step));
          }}
          className={arrowClass}
        >
          <CaretRight weight="bold" className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* Both views share one height, so switching does not move the sheet. */}
      <div className="-m-1 h-[19rem] overflow-hidden p-1">
        <ViewSwap
          swapKey={
            pickingMonth ? `months-${cursor.slice(0, 4)}` : `days-${cursor.slice(0, 7)}`
          }
          direction={navDir}
          className="h-full"
        >
          {pickingMonth ? (
            <div className="grid h-full grid-cols-3 gap-2">
              {Array.from({ length: 12 }, (_, index) => {
                const offset = index + 1 - Number(cursor.slice(5, 7));
                const month = addMonths(cursor, offset);
                const selected = month.slice(0, 7) === value.slice(0, 7);
                const isCurrentMonth = month.slice(0, 7) === todayStr.slice(0, 7);
                return (
                  <button
                    key={index}
                    type="button"
                    aria-label={format(month, { month: "long", year: "numeric" })}
                    aria-pressed={selected}
                    aria-current={isCurrentMonth ? "date" : undefined}
                    onClick={() => {
                      moveFocus.current = true;
                      setNavDir("none");
                      setCursor(month);
                      setPickingMonth(false);
                    }}
                    className={cn(
                      "rounded-2xl text-headline transition duration-150 ease-ios active:scale-[var(--motion-scale-press)]",
                      selected
                        ? "bg-label font-semibold text-inverse"
                        : "bg-fill font-medium hover:bg-fill/80"
                    )}
                  >
                    {format(month, { month: "short" })}
                  </button>
                );
              })}
            </div>
          ) : (
            <table
              ref={gridRef}
              role="grid"
              aria-label={format(cursor, { month: "long", year: "numeric" })}
              onKeyDown={handleKeyDown}
              className="w-full table-fixed"
            >
              <thead>
                <tr>
                  {WEEKDAYS.map((day) => (
                    <th
                      key={day}
                      scope="col"
                      className="h-8 text-cap font-semibold text-secondary"
                    >
                      <span aria-hidden="true">{day[0]}</span>
                      <span className="sr-only">{day}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {getMonthWeeks(cursor).map((week, index) => (
                  <tr key={index}>
                    {week.map((date, weekday) => (
                      <td
                        key={weekday}
                        aria-selected={date ? date === value : undefined}
                        className="h-11 p-0 text-center"
                      >
                        {date ? (
                          <button
                            type="button"
                            ref={(node) => {
                              if (!node) return;
                              // Dialogs focus the element carrying this attribute.
                              if (focusOnOpen && date === value) {
                                node.setAttribute("autofocus", "");
                              } else {
                                node.removeAttribute("autofocus");
                              }
                            }}
                            data-date={date}
                            tabIndex={date === cursor ? 0 : -1}
                            aria-label={format(date, {
                              weekday: "long",
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            })}
                            aria-current={date === todayStr ? "date" : undefined}
                            onClick={() => {
                              setCursor(date);
                              onSelect(date);
                            }}
                            className={cn(
                              "inline-flex size-9 items-center justify-center rounded-full text-headline tabular-nums transition duration-150 ease-ios active:scale-[var(--motion-scale-press)] min-[360px]:size-10",
                              date === value
                                ? "bg-label font-semibold text-inverse"
                                : date === todayStr
                                  ? "bg-fill font-semibold"
                                  : date > todayStr
                                    ? "text-secondary hover:bg-fill"
                                    : "hover:bg-fill"
                            )}
                          >
                            {Number(date.slice(8))}
                          </button>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ViewSwap>
      </div>
    </div>
  );
}
