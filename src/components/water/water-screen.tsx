"use client";

import { useState } from "react";
import { messageOf } from "@/lib/api-client";
import {
  displayVolumeValue,
  formatNumber,
  formatVolume,
  volumeUnit,
} from "@/lib/health/units";
import type { DashboardResponseDto, WaterPresetDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDay } from "@/components/day/day-provider";
import { waterEntry } from "@/components/day/entries";
import { EntryList } from "@/components/day/entry-list";
import { Screen } from "@/components/day/screen";
import { WeekBars } from "@/components/day/week-bars";
import { useLog } from "@/components/log/log-provider";
import { useQuickLog } from "@/components/log/use-quick-log";
import { Figure } from "@/components/ui/figure";
import { BEVERAGE_ICONS, Fire, IconTile, Minus, Plus } from "@/components/ui/icons";
import { FlowItem, VesselTransition } from "@/components/ui/motion";
import { ratioOf } from "@/components/ui/rings";
import { Tank } from "./tank";

function WaterHero({
  data,
  className,
}: {
  data: DashboardResponseDto;
  className?: string;
}) {
  const { unitSystem } = useDay();
  const { water } = data.summary;
  const ratio = ratioOf(water.effectiveMl, water.effectiveGoalMl);
  const left = water.effectiveGoalMl - water.effectiveMl;
  return (
    <VesselTransition name="vessel-water">
      <Tank
        ratio={ratio}
        className={cn("flex min-h-72 flex-col p-6 sm:min-h-80", className)}
      >
        <div className="flex items-start justify-between gap-4">
          <p className="text-headline font-semibold">
            {left > 0 ? `${formatVolume(left, unitSystem)} left` : "Goal met"}
          </p>
          {data.streaks.water >= 2 ? (
            <p className="flex shrink-0 animate-pill-in items-center gap-1 whitespace-nowrap text-sub font-semibold tabular-nums">
              <Fire weight="fill" className="size-4.5" aria-hidden="true" />
              {data.streaks.water} days
            </p>
          ) : null}
        </div>
        <div className="mt-auto">
          <p className="text-large font-bold sm:text-hero xl:text-[3rem] 2xl:text-hero">
            <Figure
              value={displayVolumeValue(water.effectiveMl, unitSystem)}
              format={(v) =>
                `${formatNumber(
                  unitSystem === "imperial" ? Math.round(v * 10) / 10 : Math.round(v)
                )} ${volumeUnit(unitSystem)}`
              }
            />
          </p>
          <p className="mt-1 text-sub font-medium tabular-nums">
            of {formatVolume(water.effectiveGoalMl, unitSystem)}
            {water.exerciseBonusMl > 0
              ? `, ${formatVolume(water.exerciseBonusMl, unitSystem)} added for exercise`
              : ""}
          </p>
        </div>
      </Tank>
    </VesselTransition>
  );
}

function Presets({ presets }: { presets: WaterPresetDto[] }) {
  const { unitSystem, deletePreset, notifyError } = useDay();
  const { openLog } = useLog();
  const { busy, logPreset } = useQuickLog();
  const [editing, setEditing] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const isEditing = editing && presets.length > 0;

  async function removePreset(preset: WaterPresetDto) {
    if (deletingIds.has(preset.id)) return;
    if (presets.length <= 1) setEditing(false);
    setDeletingIds((prev) => new Set(prev).add(preset.id));
    try {
      await deletePreset(preset.id);
    } catch (err) {
      notifyError(messageOf(err, "Could not delete preset"));
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(preset.id);
        return next;
      });
    }
  }

  const tile =
    "card-interactive group relative flex min-h-28 w-full flex-col items-start justify-between gap-3 rounded-card bg-surface p-4 text-left hover:opacity-95 active:scale-[var(--motion-scale-press)]";

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-title font-bold">Quick add</h2>
        {presets.length > 0 ? (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            {isEditing ? "Done" : "Edit"}
          </button>
        ) : null}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-4 2xl:grid-cols-5">
        {presets.map((preset) => (
          <li key={preset.id}>
            <button
              type="button"
              disabled={isEditing ? deletingIds.has(preset.id) : busy}
              onClick={() => (isEditing ? removePreset(preset) : logPreset(preset))}
              aria-label={`${isEditing ? "Delete" : "Log"} ${preset.label}, ${formatVolume(preset.amountMl, unitSystem)}`}
              className={tile}
            >
              <span className="flex w-full items-start justify-between">
                <IconTile
                  domain="water"
                  icon={BEVERAGE_ICONS[preset.beverageType]}
                  className="transition-transform duration-200 ease-ios group-hover:scale-105"
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full transition duration-200 ease-ios",
                    isEditing ? "bg-red-500 text-white" : "bg-fill"
                  )}
                >
                  {isEditing ? (
                    <Minus weight="bold" className="size-3.5" />
                  ) : (
                    <Plus weight="bold" className="size-3.5" />
                  )}
                </span>
              </span>
              <span className="w-full min-w-0">
                <span className="block truncate text-sub font-medium text-secondary">
                  {preset.label}
                </span>
                <span className="block text-headline font-bold tabular-nums">
                  {formatVolume(preset.amountMl, unitSystem)}
                </span>
              </span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => openLog("preset")}
            className={cn(tile, "h-full items-center justify-center gap-2 bg-fill")}
          >
            <Plus weight="bold" className="size-5" aria-hidden="true" />
            <span className="text-sub font-semibold">New preset</span>
          </button>
        </li>
      </ul>
    </section>
  );
}

export function WaterScreen() {
  const { unitSystem } = useDay();
  const { openLog } = useLog();
  return (
    <Screen title="Water" domain="water">
      {(data) => (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20.5rem] xl:items-start xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-4">
              <WaterHero data={data} className="lg:col-span-6 2xl:col-span-5" />
              <FlowItem index={2} className="flex flex-col lg:col-span-6 2xl:col-span-7">
                <WeekBars
                  domain="water"
                  className="flex-1"
                  values={data.week.map((day) => ({ date: day.date, value: day.waterMl }))}
                  goal={data.summary.water.effectiveGoalMl}
                  format={(v) => formatVolume(v, unitSystem)}
                />
              </FlowItem>
            </div>
            <FlowItem index={3}>
              <Presets presets={data.presets} />
            </FlowItem>
          </div>
          <FlowItem index={4} className="xl:sticky xl:top-7">
            <EntryList
              title="Drinks"
              entries={data.summary.water.logs.map((log) => waterEntry(log, unitSystem))}
              emptyText="No drinks logged"
              addLabel="Log drink"
              onAdd={() => openLog("water")}
              onEdit={(entry) => {
                const log = data.summary.water.logs.find((item) => item.id === entry.id);
                if (log) openLog("water", { waterLog: log });
              }}
            />
          </FlowItem>
        </div>
      )}
    </Screen>
  );
}
