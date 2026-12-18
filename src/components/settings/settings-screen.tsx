"use client";

import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import {
  displayVolumeValue,
  formatNumber,
  toCanonicalVolumeMl,
  volumeUnit,
  type UnitSystem,
} from "@/lib/health/units";
import type { UserPreferencesDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { Avatar } from "@/components/day/screen-header";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldRow, Group, Segmented, SwitchRow } from "@/components/ui/form";
import { CaretRight } from "@/components/ui/icons";
import { FlowItem, PageTransition } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/sheet";
import { ThemeControl } from "@/components/ui/theme-control";

type PreferencesPatch = Partial<Omit<UserPreferencesDto, "userId">>;

const UNIT_OPTIONS = [
  { value: "metric", label: "Metric" },
  { value: "imperial", label: "Imperial" },
] as const;

function ControlRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 px-4 py-2">
      <span className="shrink-0 text-headline">{label}</span>
      <div className="w-56 min-w-0">{children}</div>
    </div>
  );
}

/** Number row that saves when the field loses focus or on Enter. */
function GoalRow({
  id,
  label,
  unit,
  value,
  min,
  max,
  step = "1",
  disabled,
  onCommit,
  onInvalid,
}: {
  id: string;
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: string;
  disabled?: boolean;
  onCommit: (next: number) => void;
  onInvalid: (message: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    setDraft(null);
    const next = Number(draft);
    if (draft.trim() !== "" && next === value) return;
    if (draft.trim() === "" || !(next >= min && next <= max)) {
      onInvalid(
        `${label} must be ${formatNumber(min)} to ${formatNumber(max)} ${unit}`
      );
      return;
    }
    onCommit(next);
  }

  return (
    <FieldRow
      id={id}
      label={label}
      unit={unit}
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      value={draft ?? String(value)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(null);
      }}
      className="disabled:opacity-40"
    />
  );
}

function timezoneOptions(current: string): string[] {
  const zones = Intl.supportedValuesOf("timeZone");
  return [...new Set(["UTC", current, ...zones])].sort();
}

function DeleteAccountForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      await sendJson("/api/account", "DELETE", "Could not delete account");
      router.push("/login");
      router.refresh();
    } catch (err) {
      setError(messageOf(err, "Could not delete account"));
      setDeleting(false);
    }
  }

  return (
    <form
      className="space-y-5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmation === "DELETE" && !deleting) void handleDelete();
      }}
    >
      <p className="text-sub text-secondary">
        This permanently deletes your account and every water, food, exercise, and
        sleep entry. It cannot be undone.
      </p>
      <Group>
        <FieldRow
          id="delete-confirm"
          label="Type DELETE"
          autoComplete="off"
          autoCapitalize="characters"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
      </Group>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="quiet" size="lg" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="destructive"
          size="lg"
          disabled={confirmation !== "DELETE" || deleting}
        >
          {deleting ? "Deleting" : "Delete"}
        </Button>
      </div>
    </form>
  );
}

function ExportRow({ format }: { format: "json" | "csv" }) {
  return (
    <a
      href={`/api/export?format=${format}`}
      download
      className="group flex h-12 items-center justify-between px-4 text-headline transition-colors duration-150 hover:bg-fill/60 active:bg-fill"
    >
      Export {format.toUpperCase()}
      <CaretRight
        weight="bold"
        className="size-4 text-secondary transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </a>
  );
}

function Preferences({ prefs }: { prefs: UserPreferencesDto }) {
  const { refresh, notify, notifyError } = useDay();
  const { unitSystem } = prefs;

  async function save(patch: PreferencesPatch) {
    try {
      await sendJson("/api/preferences", "PATCH", "Could not save settings", patch);
      await refresh();
      notify("Saved");
    } catch (err) {
      notifyError(messageOf(err, "Could not save settings"));
    }
  }

  const volumeBounds =
    unitSystem === "imperial" ? { min: 7, max: 507 } : { min: 200, max: 15000 };

  return (
    <>
      <Group title="Display" headingLevel="h2" className="bg-surface">
        <ControlRow label="Theme">
          <ThemeControl />
        </ControlRow>
        <ControlRow label="Units">
          <Segmented<UnitSystem>
            ariaLabel="Units"
            options={UNIT_OPTIONS}
            value={unitSystem}
            onChange={(next) => {
              if (next !== unitSystem) void save({ unitSystem: next });
            }}
          />
        </ControlRow>
        <label
          htmlFor="pref-timezone"
          className="flex min-h-12 items-center justify-between gap-4 px-4 focus-within:bg-fill"
        >
          <span className="text-headline">Timezone</span>
          <select
            id="pref-timezone"
            value={prefs.timezone}
            onChange={(e) => save({ timezone: e.target.value })}
            className="h-12 min-w-0 max-w-[60%] cursor-pointer appearance-none truncate bg-transparent text-right text-headline text-secondary outline-none [&>option]:bg-surface [&>option]:text-label"
          >
            {timezoneOptions(prefs.timezone).map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </Group>

      <Group title="Daily goals" headingLevel="h2" className="bg-surface">
        <GoalRow
          id="pref-water"
          label="Water"
          unit={volumeUnit(unitSystem)}
          step="any"
          {...volumeBounds}
          value={displayVolumeValue(prefs.waterGoalMl, unitSystem)}
          onCommit={(v) => save({ waterGoalMl: toCanonicalVolumeMl(v, unitSystem) })}
          onInvalid={notifyError}
        />
        <GoalRow
          id="pref-exercise"
          label="Exercise"
          unit="min"
          min={5}
          max={600}
          value={prefs.exerciseGoalMinutes}
          onCommit={(v) => save({ exerciseGoalMinutes: Math.round(v) })}
          onInvalid={notifyError}
        />
        <GoalRow
          id="pref-sleep"
          label="Sleep"
          unit="hr"
          min={1}
          max={16}
          step="any"
          value={Math.round((prefs.sleepGoalMinutes / 60) * 100) / 100}
          onCommit={(v) => save({ sleepGoalMinutes: Math.round(v * 60) })}
          onInvalid={notifyError}
        />
        <GoalRow
          id="pref-calories"
          label="Calories"
          unit="kcal"
          min={500}
          max={15000}
          value={prefs.calorieGoalKcal}
          onCommit={(v) => save({ calorieGoalKcal: Math.round(v) })}
          onInvalid={notifyError}
        />
        <GoalRow
          id="pref-protein"
          label="Protein"
          unit="g"
          min={10}
          max={1000}
          value={prefs.proteinGoalG}
          onCommit={(v) => save({ proteinGoalG: Math.round(v) })}
          onInvalid={notifyError}
        />
        <GoalRow
          id="pref-carbs"
          label="Carbs"
          unit="g"
          min={10}
          max={1500}
          value={prefs.carbsGoalG}
          onCommit={(v) => save({ carbsGoalG: Math.round(v) })}
          onInvalid={notifyError}
        />
        <GoalRow
          id="pref-fat"
          label="Fat"
          unit="g"
          min={10}
          max={500}
          value={prefs.fatGoalG}
          onCommit={(v) => save({ fatGoalG: Math.round(v) })}
          onInvalid={notifyError}
        />
      </Group>

      <Group
        title="Hydration"
        headingLevel="h2"
        className="bg-surface"
        footer="Adds water to the daily goal for each minute of exercise."
      >
        <SwitchRow
          label="Raise goal on exercise days"
          checked={prefs.dynamicHydrationEnabled}
          onChange={(next) => save({ dynamicHydrationEnabled: next })}
        />
        <GoalRow
          id="pref-hydration-rate"
          label="Extra water"
          unit="ml/min"
          min={0}
          max={100}
          disabled={!prefs.dynamicHydrationEnabled}
          value={prefs.hydrationMlPerExerciseMin}
          onCommit={(v) => save({ hydrationMlPerExerciseMin: Math.round(v) })}
          onInvalid={notifyError}
        />
      </Group>
    </>
  );
}

export function SettingsScreen() {
  const { user, data, error, refresh, notifyError } = useDay();
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      notifyError("Could not sign out");
      setSigningOut(false);
    }
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl space-y-7">
        <h1
          className="flow-item text-large font-bold"
          style={{ "--flow-index": 0 } as CSSProperties}
        >
          Settings
        </h1>
        {error ? (
          <ErrorNote onRetry={data ? undefined : refresh}>{error}</ErrorNote>
        ) : null}

        <div
          className="flow-item flex items-center gap-4 rounded-card bg-surface p-4"
          style={{ "--flow-index": 1 } as CSSProperties}
        >
          <Avatar name={user.name || user.email} className="size-14 text-title" />
          <div className="min-w-0">
            <p className="truncate text-headline font-semibold">{user.name}</p>
            <p className="truncate text-sub text-secondary">{user.email}</p>
          </div>
        </div>

        {data ? (
          <FlowItem index={2} className="space-y-7">
            <Preferences prefs={data.preferences} />
          </FlowItem>
        ) : error ? null : (
          <div aria-busy="true" aria-label="Loading settings" className="space-y-7">
            <div className="h-40 animate-pulse rounded-2xl bg-fill" />
            <div className="h-84 animate-pulse rounded-2xl bg-fill" />
          </div>
        )}

        <FlowItem index={3}>
          <Group title="Your data" headingLevel="h2" className="bg-surface">
            <ExportRow format="csv" />
            <ExportRow format="json" />
          </Group>
        </FlowItem>

        <FlowItem index={4}>
          <Group className="bg-surface">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex h-12 w-full items-center px-4 text-headline transition-colors duration-150 hover:bg-fill/60 active:bg-fill disabled:opacity-50"
            >
              {signingOut ? "Signing out" : "Sign out"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="flex h-12 w-full items-center px-4 text-headline text-destructive transition-colors duration-150 hover:bg-fill/60 active:bg-fill"
            >
              Delete account
            </button>
          </Group>
        </FlowItem>

        <Sheet
          open={confirmingDelete}
          onClose={() => setConfirmingDelete(false)}
          title="Delete account"
        >
          <DeleteAccountForm onCancel={() => setConfirmingDelete(false)} />
        </Sheet>
      </div>
    </PageTransition>
  );
}
