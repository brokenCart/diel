"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { currentZoneId, listTimezones, searchTimezones } from "@/lib/health/timezones";
import { cn } from "@/lib/utils";
import { SearchField, ValueRow } from "@/components/ui/form";
import { Check } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";

function TimezoneList({
  value,
  onPick,
}: {
  value: string;
  onPick: (zone: string) => void;
}) {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [deviceZone] = useState(() =>
    currentZoneId(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC")
  );
  const [zones] = useState(() => {
    const all = listTimezones(new Date(), [value, deviceZone]);
    const isDevice = (zone: { id: string }) => zone.id === deviceZone;
    return [...all.filter(isDevice), ...all.filter((zone) => !isDevice(zone))];
  });
  const [query, setQuery] = useState("");
  // UTC is the default for new accounts, so start at this device's zone instead.
  const [active, setActive] = useState(() =>
    value === "UTC" ? 0 : Math.max(0, zones.findIndex((zone) => zone.id === value))
  );
  const results = searchTimezones(zones, query);

  useEffect(() => {
    // The sheet opens after this effect, and hidden rows cannot be scrolled to.
    const frame = window.requestAnimationFrame(() => {
      listRef.current
        ?.querySelector('[data-active="true"]')
        ?.scrollIntoView({ block: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active, query]);

  function search(next: string) {
    setQuery(next);
    setActive(0);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((prev) => Math.max(0, Math.min(results.length - 1, prev + step)));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[active]) onPick(results[active].id);
    }
  }

  return (
    <div className="flex h-[72dvh] min-h-0 flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:h-[32rem]">
      <SearchField
        ref={(node) => {
          // Dialogs focus the element carrying this attribute. On phones that
          // would open the keyboard over the list.
          if (window.matchMedia("(pointer: fine)").matches) {
            node?.setAttribute("autofocus", "");
          }
        }}
        role="combobox"
        aria-label="Search timezones"
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-activedescendant={results[active] ? `${id}-${active}` : undefined}
        placeholder="City, country, or offset"
        value={query}
        onValueChange={search}
        onKeyDown={handleKeyDown}
        className="mb-3 shrink-0 bg-group"
      />
      <div
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label="Timezones"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-2xl bg-group"
      >
        {results.length === 0 ? (
          <p className="animate-view-in px-4 py-8 text-center text-sub text-secondary">
            No matching timezones
          </p>
        ) : null}
        {results.map((zone, index) => (
          <div
            key={zone.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={zone.id === value}
            data-active={index === active}
            onClick={() => onPick(zone.id)}
            className={cn(
              "flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-fill/60 active:bg-fill",
              index === active ? "bg-fill" : ""
            )}
          >
            <span className="min-w-0 flex-1">
              <span
                className={cn(
                  "block truncate text-headline",
                  zone.id === value ? "font-semibold" : ""
                )}
              >
                {zone.city}
              </span>
              <span className="block truncate text-foot text-secondary">
                {zone.id === deviceZone
                  ? "This device"
                  : [zone.region, zone.name].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="shrink-0 text-sub tabular-nums text-secondary">
              {zone.offset}
            </span>
            {zone.id === value ? (
              <Check weight="bold" className="size-4 shrink-0" aria-hidden="true" />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Timezone setting. Opens a searchable list in a sheet. */
export function TimezoneRow({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  // The key starts each visit with an empty search. Zero means never opened.
  const [sheet, setSheet] = useState({ open: false, key: 0 });
  const zone = currentZoneId(value);
  const close = () => setSheet((prev) => ({ ...prev, open: false }));

  return (
    <div>
      <ValueRow
        label="Timezone"
        value={zone.replaceAll("_", " ")}
        aria-haspopup="dialog"
        onClick={() => setSheet((prev) => ({ open: true, key: prev.key + 1 }))}
      />
      <Sheet open={sheet.open} onClose={close} title="Timezone">
        {sheet.key > 0 ? (
          <TimezoneList
            key={sheet.key}
            value={zone}
            onPick={(next) => {
              close();
              if (next !== zone) onChange(next);
            }}
          />
        ) : null}
      </Sheet>
    </div>
  );
}
