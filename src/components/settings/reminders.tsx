"use client";

import { useEffect, useRef, useState } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { formatClock } from "@/lib/health/clock";
import { REMINDERS } from "@/lib/health/reminders";
import {
  getPushSupport,
  subscribeToPush,
  unsubscribeFromPush,
  type PushSupport,
} from "@/lib/offline/service-worker";
import type { ReminderDto, RemindersResponseDto, UserPreferencesDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { ErrorNote } from "@/components/ui/alert";
import { Group, PickerPill, SwitchRow } from "@/components/ui/form";
import { Collapsible, Reveal } from "@/components/ui/motion";
import { SelectRow } from "@/components/ui/select";
import { TimeWheel } from "@/components/ui/time-wheel";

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

function ReminderRow({
  reminder,
  onChange,
}: {
  reminder: ReminderDto;
  onChange: (patch: ReminderPatch) => void;
}) {
  const { slot, enabled, timeOfDay, intervalMinutes, quietHoursStart, quietHoursEnd } =
    reminder;
  const [openField, setOpenField] = useState<keyof ReminderDto | null>(null);
  const toggle = (field: keyof ReminderDto) =>
    setOpenField((prev) => (prev === field ? null : field));
  return (
    <div>
      <SwitchRow
        label={REMINDERS[slot].label}
        checked={enabled}
        onChange={(next) => onChange({ enabled: next })}
      />
      <Collapsible open={enabled}>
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
  const { refresh, notify, notifyError } = useDay();
  const [settings, setSettings] = useState<RemindersResponseDto | null>(null);
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [res, push] = await Promise.all([
          fetch("/api/reminders", { cache: "no-store" }),
          getPushSupport(),
        ]);
        if (!res.ok) throw new Error();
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
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (prefs.timezone === "UTC" && timezone && timezone !== "UTC") {
      await sendJson("/api/preferences", "PATCH", "Could not save timezone", { timezone });
      await refresh();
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
    update(patch);
    try {
      await sendJson("/api/reminders", "PATCH", "Could not save reminder", {
        slot: reminder.slot,
        ...patch,
      });
    } catch (err) {
      // Only the fields of this change go back. Others may have changed since.
      const keys = Object.keys(patch) as (keyof ReminderPatch)[];
      update(Object.fromEntries(keys.map((key) => [key, reminder[key]])));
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
  if (!settings.publicKey) return null;

  const note = SUPPORT_NOTES[support];
  const timezone = prefs.timezone.replaceAll("_", " ");

  return (
    <Reveal className="space-y-3">
      <Group title="Reminders" headingLevel="h2" className="bg-surface">
        {note ? (
          <p className="px-4 py-3 text-sub text-secondary">{note}</p>
        ) : (
          <SwitchRow
            label="Notifications on this device"
            checked={support === "on"}
            onChange={(next) => void toggleDevice(next)}
          />
        )}
      </Group>
      <Group
        className="bg-surface"
        footer={`Times are in ${timezone}. Meals and workouts already logged are skipped, and water once the goal is met.`}
      >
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
