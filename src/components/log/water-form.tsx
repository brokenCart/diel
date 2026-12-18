"use client";

import { useState } from "react";
import { sendJson } from "@/lib/api-client";
import {
  BEVERAGE_LABELS,
  BEVERAGE_TYPES,
  computeEffectiveMl,
  type BeverageType,
} from "@/lib/health/hydration";
import { formatVolume, toCanonicalVolumeMl, volumeUnit } from "@/lib/health/units";
import { useDay } from "@/components/day/day-provider";
import { Chip, FieldRow, Group, HeroNumberInput } from "@/components/ui/form";
import { BEVERAGE_ICONS, Minus, Plus } from "@/components/ui/icons";
import { ChipRow, SheetForm } from "./sheet-form";

function useDrink() {
  const { unitSystem } = useDay();
  const imperial = unitSystem === "imperial";
  const [amount, setAmount] = useState(imperial ? "8" : "250");
  const [beverage, setBeverage] = useState<BeverageType>("water");
  const amountMl = toCanonicalVolumeMl(Number(amount) || 0, unitSystem);
  return {
    unitSystem,
    step: imperial ? 2 : 50,
    amount,
    setAmount,
    beverage,
    setBeverage,
    amountMl,
  };
}

function DrinkFields({ drink }: { drink: ReturnType<typeof useDrink> }) {
  const { amount, setAmount, beverage, setBeverage, amountMl, step, unitSystem } = drink;
  const { hydrationFactor, effectiveMl } = computeEffectiveMl(amountMl, beverage);

  function nudge(delta: number) {
    const next = Math.max(0, (Number(amount) || 0) + delta);
    setAmount(String(Math.round(next * 10) / 10));
  }

  const stepClass =
    "flex size-12 shrink-0 items-center justify-center rounded-full bg-group transition duration-150 ease-ios hover:bg-fill active:scale-90";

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

function assertAmount(amountMl: number) {
  if (amountMl <= 0) throw new Error("Enter an amount above 0");
}

export function WaterForm({ onDone }: { onDone: () => void }) {
  const { createLog, logTimestamp } = useDay();
  const drink = useDrink();
  const [notes, setNotes] = useState("");

  async function submit() {
    assertAmount(drink.amountMl);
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
    onDone();
  }

  return (
    <SheetForm submitLabel="Log drink" onSubmit={submit}>
      <DrinkFields drink={drink} />
      <Group>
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
  const { refresh, notify } = useDay();
  const drink = useDrink();
  const [label, setLabel] = useState("");

  async function submit() {
    assertAmount(drink.amountMl);
    await sendJson("/api/water/presets", "POST", "Could not save preset", {
      label: label.trim(),
      amountMl: drink.amountMl,
      beverageType: drink.beverage,
    });
    await refresh();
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
