"use client";

import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { computeDynamicWaterGoal } from "@/lib/health/hydration";
import { macroCalories } from "@/lib/health/nutrition";
import {
  displayVolumeValue,
  formatNumber,
  formatVolume,
  toCanonicalVolumeMl,
  volumeUnit,
} from "@/lib/health/units";
import type { UserPreferencesDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDay } from "@/components/day/day-provider";
import { SwitchRow } from "@/components/ui/form";
import { DOMAINS, IconTile, Minus, Plus, type Domain } from "@/components/ui/icons";
import { Collapsible, FlowItem } from "@/components/ui/motion";

export type PreferencesPatch = Partial<Omit<UserPreferencesDto, "userId">>;
/** Resolves to false when the change was not saved. */
export type SavePreferences = (patch: PreferencesPatch) => Promise<boolean>;

/** Steps are saved once the buttons have been still for a moment. */
const STEP_SAVE_DELAY_MS = 600;

interface GoalOptions {
  label: string;
  unit: string;
  /** The stored value, a whole number in canonical units. */
  value: number;
  /** Bounds and step are in the unit shown. */
  min: number;
  max: number;
  step: number;
  toShown?: (stored: number) => number;
  toStored?: (shown: number) => number;
  onSave: (stored: number) => Promise<boolean>;
}

const same = (value: number) => value;

/** A number that can be typed or stepped. Shows the new value while it is being saved. */
function useGoal({
  label,
  unit,
  value,
  min,
  max,
  step,
  toShown = same,
  toStored = Math.round,
  onSave,
}: GoalOptions) {
  const { notifyError } = useDay();
  const [typed, setTyped] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const pending = useRef<{ timer: number; run: () => void } | null>(null);
  if (picked !== null && picked === value) setPicked(null);

  const stored = picked ?? value;
  const shown = toShown(stored);

  useEffect(
    () => () => {
      // Leaving the page must not lose the last change.
      window.clearTimeout(pending.current?.timer);
      pending.current?.run();
    },
    []
  );

  function pick(next: number, delay: number) {
    window.clearTimeout(pending.current?.timer);
    setPicked(next);
    const run = () => {
      pending.current = null;
      void onSave(next).then((saved) => {
        if (!saved && !pending.current) setPicked(null);
      });
    };
    pending.current = { run, timer: window.setTimeout(run, delay) };
  }

  function stepBy(direction: 1 | -1) {
    const draft = parse(typed);
    const from = draft !== null && Number.isFinite(draft) ? draft : shown;
    // Moves to the next multiple, so 2,130 goes to 2,200 and not 2,230.
    const steps = from / step;
    const next =
      direction === 1
        ? (Math.floor(steps + 1e-6) + 1) * step
        : (Math.ceil(steps - 1e-6) - 1) * step;
    setTyped(null);
    const nextStored = toStored(Math.min(max, Math.max(min, next)));
    if (nextStored === stored) return;
    pick(nextStored, STEP_SAVE_DELAY_MS);
  }

  function commitTyped() {
    const next = parse(typed);
    setTyped(null);
    if (typed === null || next === shown) return;
    if (next === null || !(next >= min && next <= max)) {
      notifyError(
        `${label} must be ${formatNumber(min)} to ${formatNumber(max)} ${unit}`
      );
      return;
    }
    const nextStored = toStored(next);
    if (nextStored !== stored) pick(nextStored, 0);
  }

  const inputProps = {
    type: "text",
    inputMode: "decimal",
    autoComplete: "off",
    value: typed ?? formatNumber(shown),
    onChange: (e) => setTyped(e.target.value),
    onFocus: (e) => {
      const input = e.currentTarget;
      setTyped(String(shown));
      window.requestAnimationFrame(() => input.select());
    },
    onBlur: commitTyped,
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") e.currentTarget.blur();
      if (e.key === "Escape") setTyped(null);
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        stepBy(e.key === "ArrowUp" ? 1 : -1);
      }
    },
  } satisfies ComponentProps<"input">;

  return { shown, stepBy, inputProps, atMin: shown <= min, atMax: shown >= max };
}

function parse(typed: string | null): number | null {
  const text = typed?.replaceAll(",", "").trim();
  return text ? Number(text) : null;
}

const STEP_BUTTON_CLASS =
  "flex size-10 items-center justify-center rounded-full bg-fill transition duration-150 ease-ios hover:opacity-80 active:scale-90 disabled:opacity-40 disabled:active:scale-100";

/** Card with a domain goal as its headline number. */
function GoalCard({
  domain,
  id,
  children,
  className,
  ...options
}: GoalOptions & {
  domain: Domain;
  id: string;
  children?: ReactNode;
  className?: string;
}) {
  const { label, unit, step } = options;
  const { stepBy, inputProps, atMin, atMax } = useGoal(options);
  return (
    <section className={cn("flex flex-col rounded-card bg-surface", className)}>
      <div className="p-5">
        <h3 className="flex items-center gap-2.5 text-headline font-semibold">
          <IconTile domain={domain} size="sm" />
          {DOMAINS[domain].label}
        </h3>
        <div className="mt-3 flex items-center justify-between gap-3">
          <label
            htmlFor={id}
            className={cn(
              "flex min-w-0 cursor-text items-baseline gap-1.5 rounded-lg",
              DOMAINS[domain].text
            )}
          >
            <span className="sr-only">{label} goal</span>
            {/* The hidden copy makes the field as wide as its number. */}
            <span className="relative text-large font-bold tabular-nums">
              <span aria-hidden="true" className="invisible whitespace-pre pr-0.5">
                {inputProps.value || " "}
              </span>
              <input
                id={id}
                {...inputProps}
                className="absolute inset-0 w-full bg-transparent outline-none"
              />
            </span>
            <span className="shrink-0 text-headline font-semibold">{unit}</span>
          </label>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => stepBy(-1)}
              disabled={atMin}
              aria-label={`Lower ${label.toLowerCase()} goal by ${step} ${unit}`}
              className={STEP_BUTTON_CLASS}
            >
              <Minus weight="bold" className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepBy(1)}
              disabled={atMax}
              aria-label={`Raise ${label.toLowerCase()} goal by ${step} ${unit}`}
              className={STEP_BUTTON_CLASS}
            >
              <Plus weight="bold" className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      {children}
    </section>
  );
}

/** Row with a number on the right, for values that support a goal. */
function NumberRow({
  id,
  dot,
  detail,
  ...options
}: GoalOptions & { id: string; dot?: string; detail?: string }) {
  const { inputProps } = useGoal(options);
  return (
    <label
      htmlFor={id}
      className="flex min-h-12 cursor-text items-center gap-2.5 px-5 transition-colors duration-150 focus-within:bg-fill"
    >
      {dot ? (
        <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", dot)} />
      ) : null}
      <span className="shrink-0 text-headline">{options.label}</span>
      {detail ? (
        <span className="shrink-0 text-sub tabular-nums text-secondary">{detail}</span>
      ) : null}
      <input
        id={id}
        {...inputProps}
        className="h-12 w-full min-w-0 flex-1 bg-transparent text-right text-headline tabular-nums outline-none"
      />
      <span className="shrink-0 text-sub text-secondary">{options.unit}</span>
    </label>
  );
}

interface GoalProps {
  prefs: UserPreferencesDto;
  save: SavePreferences;
}

function WaterGoal({ prefs, save }: GoalProps) {
  const { unitSystem, hydrationMlPerExerciseMin: rate, exerciseGoalMinutes } = prefs;
  const imperial = unitSystem === "imperial";
  const { effectiveGoalMl: raisedGoal } = computeDynamicWaterGoal(
    prefs.waterGoalMl,
    exerciseGoalMinutes,
    true,
    rate
  );
  return (
    <GoalCard
      id="pref-water"
      domain="water"
      label="Water"
      unit={volumeUnit(unitSystem)}
      value={prefs.waterGoalMl}
      {...(imperial ? { min: 7, max: 507, step: 4 } : { min: 200, max: 15000, step: 100 })}
      toShown={(ml) => displayVolumeValue(ml, unitSystem)}
      toStored={(amount) => toCanonicalVolumeMl(amount, unitSystem)}
      onSave={(waterGoalMl) => save({ waterGoalMl })}
    >
      <div className="border-t border-separator py-1">
        <div className="px-1">
          <SwitchRow
            label="Raise on exercise days"
            checked={prefs.dynamicHydrationEnabled}
            onChange={(next) => void save({ dynamicHydrationEnabled: next })}
          />
        </div>
        <Collapsible open={prefs.dynamicHydrationEnabled}>
          <div className="border-t border-separator">
            <NumberRow
              id="pref-hydration-rate"
              label="Extra water"
              unit={imperial ? "fl oz/hr" : "ml/min"}
              {...(imperial
                ? {
                    min: 0,
                    max: 203,
                    step: 2,
                    toShown: (ml: number) =>
                      Math.round(((ml * 60) / 29.5735) * 10) / 10,
                    toStored: (oz: number) => Math.round((oz * 29.5735) / 60),
                  }
                : { min: 0, max: 100, step: 1 })}
              value={rate}
              onSave={(next) => save({ hydrationMlPerExerciseMin: next })}
            />
            <p className="flex min-h-12 items-center justify-between gap-3 border-t border-separator px-5 text-headline tabular-nums">
              <span>Goal after {exerciseGoalMinutes} min</span>
              <span>{formatVolume(raisedGoal, unitSystem)}</span>
            </p>
          </div>
        </Collapsible>
      </div>
    </GoalCard>
  );
}

const MACROS = [
  { key: "proteinGoalG", id: "pref-protein", label: "Protein", max: 1000, fill: "bg-rose-500" },
  { key: "carbsGoalG", id: "pref-carbs", label: "Carbs", max: 1500, fill: "bg-amber-500" },
  { key: "fatGoalG", id: "pref-fat", label: "Fat", max: 500, fill: "bg-teal-500" },
] as const;

function FoodGoal({ prefs, save }: GoalProps) {
  const kcal = macroCalories(prefs.proteinGoalG, prefs.carbsGoalG, prefs.fatGoalG);
  const parts = [kcal.protein, kcal.carbs, kcal.fat];
  const proteinShare = Math.round((kcal.protein / (kcal.total || 1)) * 100);
  const carbsShare = Math.round((kcal.carbs / (kcal.total || 1)) * 100);
  // The last share is what is left, so the three always add up to 100.
  const shares = [proteinShare, carbsShare, 100 - proteinShare - carbsShare];
  const difference = kcal.total - prefs.calorieGoalKcal;
  return (
    <GoalCard
      id="pref-calories"
      domain="food"
      label="Calories"
      unit="kcal"
      min={500}
      max={15000}
      step={50}
      value={prefs.calorieGoalKcal}
      onSave={(calorieGoalKcal) => save({ calorieGoalKcal })}
    >
      <div className="px-5 pb-3">
        {/* Each layer ends where its macro ends, so only the scale has to move. */}
        <div aria-hidden="true" className="relative h-2.5 overflow-hidden rounded-full bg-fill">
          {MACROS.map((macro, index) => {
            const end = parts.slice(0, index + 1).reduce((sum, part) => sum + part, 0);
            return (
              <span
                key={macro.key}
                className={cn(
                  "absolute inset-0 origin-left transition-transform duration-500 ease-ios",
                  macro.fill
                )}
                style={{
                  transform: `scaleX(${kcal.total > 0 ? end / kcal.total : 0})`,
                  zIndex: MACROS.length - index,
                }}
              />
            );
          })}
        </div>
        <p className="mt-2 text-foot tabular-nums text-secondary">
          Macros total {formatNumber(kcal.total)} kcal
          {difference === 0
            ? ""
            : `, ${formatNumber(Math.abs(difference))} ${difference > 0 ? "over" : "under"} goal`}
        </p>
      </div>
      <div className="divide-y divide-separator border-t border-separator py-1">
        {MACROS.map((macro, index) => (
          <NumberRow
            key={macro.key}
            id={macro.id}
            label={macro.label}
            dot={macro.fill}
            detail={`${shares[index]}%`}
            unit="g"
            min={10}
            max={macro.max}
            step={5}
            value={prefs[macro.key]}
            onSave={(next) => save({ [macro.key]: next })}
          />
        ))}
      </div>
    </GoalCard>
  );
}

export function Goals({ prefs, save }: GoalProps) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-headline font-semibold">Daily goals</h2>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 xl:gap-5">
        <FlowItem index={1} className="grid">
          <WaterGoal prefs={prefs} save={save} />
        </FlowItem>
        <FlowItem index={2} className="grid">
          <FoodGoal prefs={prefs} save={save} />
        </FlowItem>
        <FlowItem
          index={3}
          className="grid gap-3 sm:grid-cols-2 lg:col-span-2 lg:gap-4 xl:col-span-1 xl:grid-cols-1 xl:gap-5"
        >
          <GoalCard
            id="pref-exercise"
            domain="exercise"
            label="Exercise"
            unit="min"
            min={5}
            max={600}
            step={5}
            value={prefs.exerciseGoalMinutes}
            onSave={(exerciseGoalMinutes) => save({ exerciseGoalMinutes })}
            className="justify-center"
          />
          <GoalCard
            id="pref-sleep"
            domain="sleep"
            label="Sleep"
            unit="hr"
            min={1}
            max={16}
            step={0.5}
            value={prefs.sleepGoalMinutes}
            toShown={(minutes) => Math.round((minutes / 60) * 100) / 100}
            toStored={(hours) => Math.round(hours * 60)}
            onSave={(sleepGoalMinutes) => save({ sleepGoalMinutes })}
            className="justify-center"
          />
        </FlowItem>
      </div>
    </section>
  );
}
