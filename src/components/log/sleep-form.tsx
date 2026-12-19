"use client";

import { useState } from "react";
import { addDays, toLocalDateTimeInput } from "@/lib/health/dates";
import {
  computeSleepDurationMinutes,
  SLEEP_TAG_LABELS,
  SLEEP_TAGS,
} from "@/lib/health/sleep";
import { formatDuration } from "@/lib/health/units";
import type { SleepLogDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDay } from "@/components/day/day-provider";
import { withSmallUnits } from "@/components/ui/figure";
import { Chip, FieldRow, Group, Segmented } from "@/components/ui/form";
import { CaretDown, Star } from "@/components/ui/icons";
import { Collapsible } from "@/components/ui/motion";
import { DateTimeRow, type DateTimePart } from "./date-time-row";
import { SheetForm } from "./sheet-form";

type SessionKind = "night" | "nap";

const SESSION_OPTIONS = [
  { value: "night", label: "Night" },
  { value: "nap", label: "Nap" },
] as const;

const TIME_FIELDS = [
  { key: "bedtime", label: "Bedtime" },
  { key: "wakeTime", label: "Wake time" },
] as const;

const DETAIL_FIELDS = [
  { key: "deepMinutes", label: "Deep", unit: "min", max: 1440 },
  { key: "lightMinutes", label: "Light", unit: "min", max: 1440 },
  { key: "remMinutes", label: "REM", unit: "min", max: 1440 },
  { key: "awakeMinutes", label: "Awake", unit: "min", max: 1440 },
  { key: "latencyMinutes", label: "Time to fall asleep", unit: "min", max: 600 },
  { key: "wakeUpsCount", label: "Wake-ups", unit: "", max: 100 },
] as const;

type DetailKey = (typeof DETAIL_FIELDS)[number]["key"];

const QUALITY_LABELS = ["Very poor", "Poor", "Fair", "Good", "Very good"];

function defaultTimes(kind: SessionKind, dateStr: string) {
  return kind === "nap"
    ? { bedtime: `${dateStr}T13:30`, wakeTime: `${dateStr}T14:00` }
    : { bedtime: `${addDays(dateStr, -1)}T23:00`, wakeTime: `${dateStr}T07:00` };
}

export function SleepForm({
  onDone,
  initialLog,
}: {
  onDone: () => void;
  initialLog?: SleepLogDto;
}) {
  const { createLog, updateLog, dateStr, todayStr } = useDay();
  const [kind, setKind] = useState<SessionKind>(
    initialLog ? (initialLog.isNap ? "nap" : "night") : "night"
  );
  const [times, setTimes] = useState(() =>
    initialLog
      ? {
          bedtime: toLocalDateTimeInput(initialLog.bedtime),
          wakeTime: toLocalDateTimeInput(initialLog.wakeTime),
        }
      : defaultTimes("night", dateStr)
  );
  const [openPicker, setOpenPicker] = useState<`${string}-${DateTimePart}` | null>(null);
  const [quality, setQuality] = useState<number | null>(
    initialLog ? initialLog.qualityRating : null
  );
  const [tags, setTags] = useState<string[]>(initialLog?.tags ?? []);
  const [showDetails, setShowDetails] = useState(() =>
    Boolean(
      initialLog &&
        DETAIL_FIELDS.some(({ key }) => initialLog[key] !== null)
    )
  );
  const [details, setDetails] = useState<Partial<Record<DetailKey, string>>>(() => {
    if (!initialLog) return {};
    return Object.fromEntries(
      DETAIL_FIELDS.filter(({ key }) => initialLog[key] !== null).map(({ key }) => [
        key,
        String(initialLog[key]),
      ])
    );
  });
  const [notes, setNotes] = useState(initialLog?.notes ?? "");

  const bedtime = new Date(times.bedtime);
  const wakeTime = new Date(times.wakeTime);
  const duration = computeSleepDurationMinutes(bedtime, wakeTime);

  async function submit() {
    if (Number.isNaN(bedtime.getTime()) || Number.isNaN(wakeTime.getTime())) {
      throw new Error("Enter a bedtime and a wake time");
    }
    if (wakeTime <= bedtime) throw new Error("Wake time must be after bedtime");
    if (duration > 1440) throw new Error("Sleep duration must be 24 hours or less");

    const parsedDetails: Record<DetailKey, number | null> = {
      deepMinutes: null,
      lightMinutes: null,
      remMinutes: null,
      awakeMinutes: null,
      latencyMinutes: null,
      wakeUpsCount: null,
    };
    for (const field of DETAIL_FIELDS) {
      const raw = details[field.key]?.trim() ?? "";
      if (!raw) continue;
      const num = Number(raw);
      if (!Number.isInteger(num) || num < 0 || num > field.max) {
        setShowDetails(true);
        throw new Error(`${field.label} must be a whole number from 0 to ${field.max}`);
      }
      parsedDetails[field.key] = num;
    }
    const stageTotal =
      (parsedDetails.deepMinutes ?? 0) +
      (parsedDetails.lightMinutes ?? 0) +
      (parsedDetails.remMinutes ?? 0) +
      (parsedDetails.awakeMinutes ?? 0);
    if (stageTotal > duration) {
      setShowDetails(true);
      throw new Error("Sleep stages cannot exceed total duration");
    }
    if (parsedDetails.latencyMinutes !== null && parsedDetails.latencyMinutes > duration) {
      setShowDetails(true);
      throw new Error("Fall-asleep time cannot exceed sleep duration");
    }

    const payload = {
      bedtime: bedtime.toISOString(),
      wakeTime: wakeTime.toISOString(),
      isNap: kind === "nap",
      qualityRating: quality,
      ...parsedDetails,
      tags,
      notes: notes.trim() || null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    };

    if (initialLog) {
      await updateLog("sleep", initialLog.id, payload, "Sleep updated");
    } else {
      await createLog(
        "sleep",
        payload,
        `${formatDuration(duration)} ${kind === "nap" ? "nap" : "sleep"} logged`
      );
    }
    onDone();
  }

  return (
    <SheetForm submitLabel={initialLog ? "Save changes" : "Log sleep"} onSubmit={submit}>
      <Segmented
        ariaLabel="Session"
        options={SESSION_OPTIONS}
        value={kind}
        onChange={(next) => {
          setKind(next);
          if (!initialLog) setTimes(defaultTimes(next, dateStr));
        }}
      />
      <div className="text-center" aria-live="polite">
        {duration > 0 ? (
          <p className="text-hero font-bold tabular-nums text-sleep">
            {withSmallUnits(formatDuration(duration))}
          </p>
        ) : (
          <p className="flex h-15 animate-view-in items-center justify-center text-headline font-semibold text-destructive">
            Wake time must be after bedtime
          </p>
        )}
      </div>
      <Group>
        {TIME_FIELDS.map(({ key, label }) => (
          <DateTimeRow
            key={key}
            label={label}
            value={times[key]}
            todayStr={todayStr}
            open={
              openPicker === `${key}-date`
                ? "date"
                : openPicker === `${key}-time`
                  ? "time"
                  : null
            }
            onToggle={(part) =>
              setOpenPicker((prev) => (prev === `${key}-${part}` ? null : `${key}-${part}`))
            }
            onChange={(next) => setTimes((prev) => ({ ...prev, [key]: next }))}
          />
        ))}
      </Group>
      <fieldset className="rounded-2xl bg-group px-4 py-3">
        <legend className="sr-only">Quality</legend>
        <div className="flex items-center justify-between gap-3">
          <span className="text-headline">Quality</span>
          <div className="flex items-center gap-2">
            <span className="text-sub text-secondary">
              {quality === null ? "Not rated" : QUALITY_LABELS[quality - 1]}
            </span>
            {quality !== null ? (
              <button
                type="button"
                onClick={() => setQuality(null)}
                className="rounded-full bg-fill px-2.5 py-0.5 text-cap font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
        <div className="mt-1 flex justify-between">
          {QUALITY_LABELS.map((label, index) => {
            const rating = index + 1;
            const selected = quality === rating;
            return (
              <button
                key={label}
                type="button"
                aria-label={label}
                aria-pressed={selected}
                onClick={() => setQuality(selected ? null : rating)}
                className="rounded-full p-2 transition-transform duration-150 ease-ios focus-visible:outline-2 focus-visible:outline-water active:scale-[var(--motion-scale-press)]"
              >
                <Star
                  weight="fill"
                  aria-hidden="true"
                  className={cn(
                    "size-8 transition duration-200 ease-ios",
                    index < (quality ?? 0) ? "text-sleep" : "text-fill",
                    selected ? "scale-110" : "scale-100"
                  )}
                />
              </button>
            );
          })}
        </div>
      </fieldset>
      <div>
        <h3 className="mb-2 px-1 text-headline font-semibold">Tags</h3>
        <div className="flex flex-wrap gap-2">
          {SLEEP_TAGS.map((tag) => (
            <Chip
              key={tag}
              selected={tags.includes(tag)}
              onClick={() =>
                setTags((prev) =>
                  prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                )
              }
            >
              {SLEEP_TAG_LABELS[tag]}
            </Chip>
          ))}
        </div>
      </div>
      <Group>
        <FieldRow
          id="sleep-note"
          label="Note"
          placeholder="Optional"
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails((v) => !v)}
          className="flex h-12 w-full items-center justify-between px-4 text-headline transition-colors duration-150 hover:bg-fill/50"
        >
          Sleep stages
          <CaretDown
            weight="bold"
            aria-hidden="true"
            className={cn(
              "size-4 text-secondary transition-transform duration-200 ease-ios",
              showDetails ? "rotate-180" : ""
            )}
          />
        </button>
        <Collapsible
          open={showDetails}
          contentClassName="divide-y divide-separator border-t border-separator"
        >
          {DETAIL_FIELDS.map((field) => (
            <FieldRow
              key={field.key}
              id={`sleep-${field.key}`}
              label={field.label}
              unit={field.unit}
              type="number"
              inputMode="numeric"
              min={0}
              max={field.max}
              step={1}
              placeholder="0"
              value={details[field.key] ?? ""}
              onChange={(e) =>
                setDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
            />
          ))}
        </Collapsible>
      </Group>
    </SheetForm>
  );
}
