"use client";

import { useEffect, useRef, useState } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { formatClock } from "@/lib/health/clock";
import { isValidTimezone, REMINDERS } from "@/lib/health/reminders";
import { currentZoneId } from "@/lib/health/timezones";
import {
  getPushSupport,
  subscribeToPush,
  unsubscribeFromPush,
  type PushSupport,
} from "@/lib/offline/service-worker";
import type { ReminderDto, RemindersResponseDto, UserPreferencesDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { ErrorNote } from "@/components/ui/alert";
import { Group, PickerPill, Switch, SwitchRow } from "@/components/ui/form";
import { CaretDown, IconTile, MEAL_ICONS } from "@/components/ui/icons";
import { Collapsible, Reveal } from "@/components/ui/motion";
import { SelectRow } from "@/components/ui/select";
import { TimeWheel } from "@/components/ui/time-wheel";
import { cn } from "@/lib/utils";

type ReminderPatch = Partial<Omit<ReminderDto, "slot">>;

const SAVE_DELAY_MS = 700;

const INTERVAL_OPTIONS = [
  { value: 60, label: "Every hour" },
  { value: 120, label: "Every 2 hours" },
  { value: 180, label: "Every 3 hours" },
  { value: 240, label: "Every 4 hours" },
];

const SUPPORT_NOTES: Partial<Record<PushSupport, string>> = {
  blocked: "Notifications are blocked. Allow them in your browser settings.",
  unsupported: "This browser cannot show notifications from Diel.",
  "needs-install": "Add Diel to your Home Screen to turn on notifications.",
};

/** Time row with wheels under it. Saves once the wheels have been still for a moment. */
function TimeRow({
  label,
  value,
  open,
  onToggle,
  onCommit,
}: {
  label: string;
  value: string;
  open: boolean;
  onToggle: () => void;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const pending = useRef<{ timer: number; run: () => void } | null>(null);
  const shown = draft ?? value;

  function change(next: string) {
    window.clearTimeout(pending.current?.timer);
    setDraft(next);
    const run = () => {
      pending.current = null;
      setDraft(null);
      if (next !== value) onCommit(next);
    };
    pending.current = { run, timer: window.setTimeout(run, SAVE_DELAY_MS) };
  }

  useEffect(
    () => () => {
      // Leaving the page must not lose the last change.
      window.clearTimeout(pending.current?.timer);
      pending.current?.run();
    },
    []
  );

  return (
    <div>
      <div className="flex min-h-12 items-center justify-between gap-4 py-1.5 pl-4 pr-3">
        <span className="text-headline">{label}</span>
        <PickerPill
          open={open}
          aria-label={`${label}, ${formatClock(shown)}`}
          onClick={onToggle}
        >
          {formatClock(shown)}
        </PickerPill>
      </div>
      <Collapsible open={open}>
        <div className="px-4 pb-3">
          <TimeWheel label={label} value={shown} onChange={change} />
        </div>
      </Collapsible>
    </div>
  );
}

/** "8:30 AM", or "Every 2 hours, 8 AM to 9 PM". */
function timingOf(reminder: ReminderDto): string {
  const { timeOfDay, intervalMinutes, quietHoursStart, quietHoursEnd } = reminder;
  if (timeOfDay) return formatClock(timeOfDay);
  const repeat = INTERVAL_OPTIONS.find((option) => option.value === intervalMinutes)?.label;
  const hours =
    quietHoursStart && quietHoursEnd
      ? `${formatClock(quietHoursEnd)} to ${formatClock(quietHoursStart)}`.replaceAll(":00", "")
      : null;
  return [repeat, hours].filter(Boolean).join(", ");
}

function ReminderRow({
  reminder,
  onChange,
}: {
  reminder: ReminderDto;
  onChange: (patch: ReminderPatch) => void;
}) {
  const { slot, enabled, timeOfDay, intervalMinutes, quietHoursStart, quietHoursEnd } =
    reminder;
  const { label, domain } = REMINDERS[slot];
  const [expanded, setExpanded] = useState(false);
  const [openField, setOpenField] = useState<keyof ReminderDto | null>(null);
  const toggle = (field: keyof ReminderDto) =>
    setOpenField((prev) => (prev === field ? null : field));
  const title = (
    <>
      <IconTile domain={domain} icon={MEAL_ICONS[slot]} size="sm" />
      <span className="min-w-0">
        <span className="block text-headline">{label}</span>
        <span className="block text-foot tabular-nums text-secondary">
          {enabled ? timingOf(reminder) : "Off"}
        </span>
      </span>
    </>
  );
  return (
    <div>
      <div className="flex min-h-14 items-center gap-3 pr-4">
        {enabled ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="group flex min-w-0 flex-1 items-center gap-3 self-stretch py-2 pl-4 text-left focus-visible:-outline-offset-2"
          >
            {title}
            <CaretDown
              weight="bold"
              aria-hidden="true"
              className={cn(
                "ml-auto size-4 shrink-0 text-secondary transition duration-200 ease-ios group-hover:text-label",
                expanded ? "rotate-180" : ""
              )}
            />
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-4">{title}</div>
        )}
        <Switch
          label={`${label} reminder`}
          checked={enabled}
          onChange={(next) => {
            setExpanded(next);
            onChange({ enabled: next });
          }}
        />
      </div>
      <Collapsible open={enabled && expanded}>
        <div className="divide-y divide-separator border-t border-separator pl-4">
          {intervalMinutes ? (
            <SelectRow
              label="Repeat"
              options={INTERVAL_OPTIONS}
              value={intervalMinutes}
              onChange={(next) => onChange({ intervalMinutes: next })}
            />
          ) : null}
          {timeOfDay ? (
            <TimeRow
              label="Time"
              value={timeOfDay}
              open={openField === "timeOfDay"}
              onToggle={() => toggle("timeOfDay")}
              onCommit={(next) => onChange({ timeOfDay: next })}
            />
          ) : null}
          {quietHoursEnd && quietHoursStart ? (
            <>
              <TimeRow
                label="From"
                value={quietHoursEnd}
                open={openField === "quietHoursEnd"}
                onToggle={() => toggle("quietHoursEnd")}
                onCommit={(next) => onChange({ quietHoursEnd: next })}
              />
              <TimeRow
                label="Until"
                value={quietHoursStart}
                open={openField === "quietHoursStart"}
                onToggle={() => toggle("quietHoursStart")}
                onCommit={(next) => onChange({ quietHoursStart: next })}
              />
            </>
          ) : null}
        </div>
      </Collapsible>
    </div>
  );
}

export function Reminders({ prefs }: { prefs: UserPreferencesDto }) {
  const { savePreferences, notify, notifyError } = useDay();
  const [settings, setSettings] = useState<RemindersResponseDto | null>(null);
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [switching, setSwitching] = useState(false);
  const requestSeqRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [res, push] = await Promise.all([
          fetch("/api/reminders", { cache: "no-store" }),
          getPushSupport(),
        ]);
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (active) setError(body.error || "Could not load reminders");
          return;
        }
        const body = (await res.json()) as RemindersResponseDto;
        if (!active) return;
        setSettings(body);
        setSupport(push);
        setError(null);
      } catch {
        if (active) setError("Could not load reminders. Check your connection.");
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function turnOn(publicKey: string) {
    const subscription = await subscribeToPush(publicKey);
    if (!subscription) {
      setSupport(await getPushSupport());
      return;
    }
    try {
      await sendJson("/api/push", "POST", "Could not turn on notifications", subscription);
    } catch (err) {
      await unsubscribeFromPush();
      throw err;
    }
    setSupport("on");
    notify("Notifications on");

    // UTC is the default for new accounts, so it usually means "never set".
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const timezone = detected ? currentZoneId(detected) : "";
    if (
      prefs.timezone === "UTC" &&
      timezone &&
      timezone !== "UTC" &&
      isValidTimezone(timezone)
    ) {
      await savePreferences({ timezone }).catch(() => undefined);
    }
  }

  async function turnOff() {
    const endpoint = await unsubscribeFromPush();
    setSupport("off");
    if (endpoint) {
      // If this fails, the push service reports the dead endpoint later.
      await sendJson("/api/push", "DELETE", "", { endpoint }).catch(() => undefined);
    }
  }

  async function toggleDevice(next: boolean) {
    if (switching || !settings?.publicKey) return;
    setSwitching(true);
    try {
      await (next ? turnOn(settings.publicKey) : turnOff());
    } catch (err) {
      notifyError(messageOf(err, "Could not change notifications"));
    } finally {
      setSwitching(false);
    }
  }

  async function save(reminder: ReminderDto, patch: ReminderPatch) {
    const update = (change: ReminderPatch) =>
      setSettings(
        (prev) =>
          prev && {
            ...prev,
            reminders: prev.reminders.map((item) =>
              item.slot === reminder.slot ? { ...item, ...change } : item
            ),
          }
      );
    const keys = Object.keys(patch) as (keyof ReminderPatch)[];
    const seqs = new Map<keyof ReminderPatch, number>();
    for (const key of keys) {
      const id = `${reminder.slot}:${key}`;
      const seq = (requestSeqRef.current.get(id) ?? 0) + 1;
      requestSeqRef.current.set(id, seq);
      seqs.set(key, seq);
    }
    update(patch);
    try {
      await sendJson("/api/reminders", "PATCH", "Could not save reminder", {
        slot: reminder.slot,
        ...patch,
      });
    } catch (err) {
      // Only revert fields that have not been overwritten by a newer edit.
      const revert: ReminderPatch = {};
      for (const key of keys) {
        if (requestSeqRef.current.get(`${reminder.slot}:${key}`) === seqs.get(key)) {
          (revert as Record<string, unknown>)[key] = reminder[key];
        }
      }
      if (Object.keys(revert).length > 0) update(revert);
      notifyError(messageOf(err, "Could not save reminder"));
    }
  }

  if (error) {
    return <ErrorNote onRetry={() => setReloadKey((key) => key + 1)}>{error}</ErrorNote>;
  }
  if (!settings || !support) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading reminders"
        className="h-40 animate-pulse rounded-2xl bg-fill"
      />
    );
  }
  // Reminders need Web Push keys on the server.
  if (!settings.publicKey) {
    return (
      <Group title="Reminders" headingLevel="h2" className="bg-surface">
        <p className="px-4 py-3 text-sub text-secondary">
          Reminders are not set up on this server.
        </p>
      </Group>
    );
  }

  const note = SUPPORT_NOTES[support];
  const hasEnabled = settings.reminders.some((reminder) => reminder.enabled);
  const timezone = prefs.timezone.replaceAll("_", " ");

  return (
    <Reveal>
      <Group
        title="Reminders"
        headingLevel="h2"
        className="bg-surface"
        footer={`Times are in ${timezone}. Meals and workouts already logged are skipped, and water once the goal is met.`}
      >
        {note ? (
          <p className="px-4 py-3 text-sub text-secondary">{note}</p>
        ) : (
          <div>
            <SwitchRow
              label="Notifications on this device"
              checked={support === "on"}
              onChange={(next) => void toggleDevice(next)}
            />
            <Collapsible open={support === "off" && hasEnabled}>
              <p className="px-4 pb-3 text-foot text-secondary">
                Turn on notifications above to receive these on this device.
              </p>
            </Collapsible>
          </div>
        )}
        {settings.reminders.map((reminder) => (
          <ReminderRow
            key={reminder.slot}
            reminder={reminder}
            onChange={(patch) => void save(reminder, patch)}
          />
        ))}
      </Group>
    </Reveal>
  );
}
