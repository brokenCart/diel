"use client";

import { useState } from "react";
import { toLocalDateTimeInput } from "@/lib/health/dates";
import {
  BEVERAGE_LABELS,
  BEVERAGE_TYPES,
  computeEffectiveMl,
  type BeverageType,
} from "@/lib/health/hydration";
import {
  displayVolumeValue,
  formatVolume,
  toCanonicalVolumeMl,
  volumeUnit,
} from "@/lib/health/units";
import type { WaterLogDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { Chip, FieldRow, Group, HeroNumberInput } from "@/components/ui/form";
import { BEVERAGE_ICONS, Minus, Plus } from "@/components/ui/icons";
import { DateTimeRow, type DateTimePart } from "./date-time-row";
import { ChipRow, SheetForm } from "./sheet-form";

function useDrink(initial?: WaterLogDto) {
  const { unitSystem } = useDay();
  const imperial = unitSystem === "imperial";
  const maxAmount = imperial ? 338 : 10000;
  const initialDisplay = initial
    ? String(displayVolumeValue(initial.amountMl, unitSystem))
    : imperial
      ? "8"
      : "250";
  const [amount, setAmount] = useState(initialDisplay);
  const [beverage, setBeverage] = useState<BeverageType>(
    (initial?.beverageType as BeverageType) ?? "water"
  );
  const amountMl =
    initial && amount === initialDisplay
      ? initial.amountMl
      : toCanonicalVolumeMl(Number(amount) || 0, unitSystem);
  return {
    unitSystem,
    step: imperial ? 2 : 50,
    maxAmount,
    amount,
    setAmount,
    beverage,
    setBeverage,
    amountMl,
  };
}

function DrinkFields({ drink }: { drink: ReturnType<typeof useDrink> }) {
  const { amount, setAmount, beverage, setBeverage, amountMl, step, maxAmount, unitSystem } = drink;
  const { hydrationFactor, effectiveMl } = computeEffectiveMl(amountMl, beverage);

  function nudge(delta: number) {
    const next = Math.max(0, Math.min(maxAmount, (Number(amount) || 0) + delta));
    setAmount(String(Math.round(next * 10) / 10));
  }

  const stepClass =
    "flex size-12 shrink-0 items-center justify-center rounded-full bg-group transition duration-150 ease-ios hover:bg-fill active:scale-[var(--motion-scale-press)]";

  return (
    <>
      <div className="pb-1 pt-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => nudge(-step)}
            aria-label={`Less, ${step} ${volumeUnit(unitSystem)}`}
            className={stepClass}
          >
            <Minus weight="bold" className="size-5" aria-hidden="true" />
          </button>
          <HeroNumberInput
            id="drink-amount"
            label="Amount"
            unit={volumeUnit(unitSystem)}
            min={unitSystem === "imperial" ? 0.1 : 1}
            max={maxAmount}
            value={amount}
            onChange={setAmount}
            className="text-water"
          />
          <button
            type="button"
            onClick={() => nudge(step)}
            aria-label={`More, ${step} ${volumeUnit(unitSystem)}`}
            className={stepClass}
          >
            <Plus weight="bold" className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p aria-live="polite" className="mt-1 min-h-5 text-center text-sub text-secondary">
          {hydrationFactor !== 1 && amountMl > 0
            ? `Counts as ${formatVolume(effectiveMl, unitSystem)}`
            : ""}
        </p>
      </div>
      <ChipRow label="Drink">
        {BEVERAGE_TYPES.map((type) => (
          <Chip
            key={type}
            selected={beverage === type}
            icon={BEVERAGE_ICONS[type]}
            onClick={() => setBeverage(type)}
          >
            {BEVERAGE_LABELS[type]}
          </Chip>
        ))}
      </ChipRow>
    </>
  );
}

function assertAmount(amountMl: number, unitSystem: "metric" | "imperial") {
  if (amountMl <= 0) throw new Error("Enter an amount above 0");
  if (amountMl > 10000) {
    throw new Error(
      `Enter an amount up to ${unitSystem === "imperial" ? "338 fl oz" : "10,000 ml"}`
    );
  }
}

export function WaterForm({
  onDone,
  initialLog,
}: {
  onDone: () => void;
  initialLog?: WaterLogDto;
}) {
  const { createLog, updateLog, logTimestamp, todayStr } = useDay();
  const drink = useDrink(initialLog);
  const [notes, setNotes] = useState(initialLog?.notes ?? "");
  const [loggedAt, setLoggedAt] = useState(() =>
    initialLog ? toLocalDateTimeInput(initialLog.loggedAt) : ""
  );
  const [openPicker, setOpenPicker] = useState<DateTimePart | null>(null);

  async function submit() {
    assertAmount(drink.amountMl, drink.unitSystem);
    if (initialLog) {
      const parsed = new Date(loggedAt);
      if (Number.isNaN(parsed.getTime())) throw new Error("Enter a valid time");
      await updateLog(
        "water",
        initialLog.id,
        {
          amountMl: drink.amountMl,
          beverageType: drink.beverage,
          loggedAt: parsed.toISOString(),
          notes: notes.trim() || null,
        },
        "Drink updated"
      );
    } else {
      await createLog(
        "water",
        {
          amountMl: drink.amountMl,
          beverageType: drink.beverage,
          loggedAt: logTimestamp(),
          notes: notes.trim() || null,
        },
        `${formatVolume(drink.amountMl, drink.unitSystem)} logged`
      );
    }
    onDone();
  }

  return (
    <SheetForm submitLabel={initialLog ? "Save changes" : "Log drink"} onSubmit={submit}>
      <DrinkFields drink={drink} />
      <Group>
        {initialLog ? (
          <DateTimeRow
            label="Time"
            value={loggedAt}
            todayStr={todayStr}
            open={openPicker}
            onToggle={(part) => setOpenPicker((prev) => (prev === part ? null : part))}
            onChange={setLoggedAt}
          />
        ) : null}
        <FieldRow
          id="drink-note"
          label="Note"
          placeholder="Optional"
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Group>
    </SheetForm>
  );
}

export function PresetForm({ onDone }: { onDone: () => void }) {
  const { savePreset, notify } = useDay();
  const drink = useDrink();
  const [label, setLabel] = useState("");

  async function submit() {
    assertAmount(drink.amountMl, drink.unitSystem);
    await savePreset({
      label: label.trim(),
      amountMl: drink.amountMl,
      beverageType: drink.beverage,
    });
    notify("Preset saved");
    onDone();
  }

  return (
    <SheetForm submitLabel="Save preset" onSubmit={submit}>
      <DrinkFields drink={drink} />
      <Group>
        <FieldRow
          id="preset-name"
          label="Name"
          placeholder="Gym bottle"
          required
          pattern=".*\S.*"
          maxLength={40}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </Group>
    </SheetForm>
  );
}
