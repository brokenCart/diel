"use client";

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { messageOf } from "@/lib/api-client";
import { readPersonalRecords } from "@/lib/offline/analytics";
import {
  resolveExerciseGuide,
  type ExerciseGuide,
} from "@/lib/health/exercise-guides";
import { formatReadableDate, getLocalDateStrFromTimestamp } from "@/lib/health/dates";
import {
  formatDistance,
  formatDuration,
  formatNumber,
  formatWeight,
  type UnitSystem,
} from "@/lib/health/units";
import { computeWorkoutVolumeKg } from "@/lib/health/workouts";
import type {
  DashboardResponseDto,
  ExerciseLogDto,
  PersonalRecordDto,
  WorkoutSetDto,
  WorkoutTemplateDto,
} from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { capitalize, exerciseEntry } from "@/components/day/entries";
import { EntryList } from "@/components/day/entry-list";
import { Screen } from "@/components/day/screen";
import { Streak } from "@/components/day/streak";
import { WeekBars } from "@/components/day/week-bars";
import { useLog } from "@/components/log/log-provider";
import { ExerciseGuideSection } from "@/components/exercise/exercise-guide-section";
import {
  ExerciseGuideSheet,
  type GuideSheetEntry,
} from "@/components/exercise/exercise-guide-sheet";
import { Figure, withSmallUnits } from "@/components/ui/figure";
import {
  CATEGORY_ICONS,
  IconTile,
  Minus,
  PencilSimple,
  PersonSimpleRun,
  PlayCircle,
  Plus,
  Trophy,
} from "@/components/ui/icons";
import { Collapsible, FlowItem, VesselTransition } from "@/components/ui/motion";
import { ratioOf, Rings } from "@/components/ui/rings";
import { cn } from "@/lib/utils";

function ExerciseHero({ data }: { data: DashboardResponseDto }) {
  const { unitSystem } = useDay();
  const { exercise } = data.summary;
  const distance = exercise.logs.reduce(
    (sum, log) => sum + (log.distanceMeters ?? 0),
    0
  );
  const stats = [
    { label: "Workouts", value: String(exercise.sessionCount) },
    { label: "Burned", value: `${formatNumber(exercise.totalCaloriesBurned)} kcal` },
    { label: "Distance", value: formatDistance(distance, unitSystem) },
  ];
  return (
    <VesselTransition name="vessel-exercise">
      <section
        aria-label="Active time"
        className="flex flex-col justify-between gap-6 rounded-card bg-surface p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-large font-bold text-exercise sm:text-hero xl:text-[2.75rem] 2xl:text-hero">
              <Figure value={exercise.totalMinutes} format={formatDuration} />
            </p>
            <p className="mt-1 text-sub font-medium text-secondary">
              of {formatDuration(exercise.goalMinutes)} active
            </p>
          </div>
          <Rings
            size={120}
            stroke={13}
            animate
            className="w-28 max-[359px]:hidden xl:w-24 2xl:w-28"
            rings={[
              {
                id: "exercise",
                ratio: ratioOf(exercise.totalMinutes, exercise.goalMinutes),
                className: "text-orange-500",
              },
            ]}
          >
            <PersonSimpleRun
              weight="fill"
              className="size-10 text-exercise"
              aria-hidden="true"
            />
          </Rings>
        </div>
        <dl className="grid grid-cols-3 gap-2 2xl:gap-3">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse">
              <dt className="text-foot font-medium text-secondary">{stat.label}</dt>
              <dd className="text-title font-bold tabular-nums xl:text-headline 2xl:text-title">
                {withSmallUnits(stat.value)}
              </dd>
            </div>
          ))}
        </dl>
        {data.streaks.exercise >= 2 ? (
          <Streak days={data.streaks.exercise} className="self-start" />
        ) : null}
      </section>
    </VesselTransition>
  );
}

function Templates({ templates }: { templates: WorkoutTemplateDto[] }) {
  const { deleteTemplate, notifyError } = useDay();
  const { openLog } = useLog();
  const [editing, setEditing] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const isEditing = editing && templates.length > 0;

  async function removeTemplate(template: WorkoutTemplateDto) {
    if (deletingIds.has(template.id)) return;
    if (templates.length <= 1) setEditing(false);
    setDeletingIds((prev) => new Set(prev).add(template.id));
    try {
      await deleteTemplate(template.id);
    } catch (err) {
      notifyError(messageOf(err, "Could not delete template"));
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(template.id);
        return next;
      });
    }
  }

  const cardBase =
    "card-interactive group flex h-full min-h-28 w-full flex-col justify-between gap-4 rounded-card bg-surface p-4 text-left";

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-title font-bold">Templates</h2>
        {templates.length > 0 ? (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
          >
            {isEditing ? "Done" : "Edit"}
          </button>
        ) : null}
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible 2xl:grid-cols-4">
        {templates.map((template) => (
          <li key={template.id} className="w-48 shrink-0 snap-start lg:w-auto lg:min-w-0">
            {isEditing ? (
              <div className={cardBase}>
                <div className="flex w-full items-start justify-between gap-2">
                  <IconTile
                    domain="exercise"
                    icon={CATEGORY_ICONS[template.category]}
                    className="transition-transform duration-200 ease-ios group-hover:scale-105 motion-reduce:group-hover:scale-100"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Edit ${template.name}`}
                      onClick={() => openLog("template", { template })}
                      className="flex size-7 items-center justify-center rounded-full bg-fill text-label transition duration-150 ease-ios hover:bg-fill/80 active:scale-[var(--motion-scale-press)]"
                    >
                      <PencilSimple
                        weight="bold"
                        className="size-3.5"
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      disabled={deletingIds.has(template.id)}
                      aria-label={`Delete ${template.name}`}
                      onClick={() => void removeTemplate(template)}
                      className="relative flex size-7 items-center justify-center rounded-full bg-red-500 text-white transition duration-150 ease-ios after:absolute after:-inset-1.5 hover:opacity-90 active:scale-[var(--motion-scale-press)] disabled:opacity-50"
                    >
                      <Minus weight="bold" className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openLog("template", { template })}
                  className="w-full text-left transition duration-150 ease-ios hover:opacity-80 active:scale-[var(--motion-scale-press)]"
                >
                  <span className="line-clamp-2 block text-sub font-semibold">
                    {template.name}
                  </span>
                  <span className="mt-0.5 block text-foot tabular-nums text-secondary">
                    {template.exercises.length}{" "}
                    {template.exercises.length === 1 ? "exercise" : "exercises"}
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openLog("exercise", { template })}
                className={cn(cardBase, "hover:opacity-95 active:scale-[var(--motion-scale-press)]")}
              >
                <span className="flex w-full items-start justify-between gap-2">
                  <IconTile
                    domain="exercise"
                    icon={CATEGORY_ICONS[template.category]}
                    className="transition-transform duration-200 ease-ios group-hover:scale-105 motion-reduce:group-hover:scale-100"
                  />
                  <span
                    aria-hidden="true"
                    className="flex size-7 items-center justify-center rounded-full bg-fill transition duration-150 ease-ios"
                  >
                    <Plus weight="bold" className="size-3.5" />
                  </span>
                </span>
                <span className="w-full">
                  <span className="line-clamp-2 block text-sub font-semibold">
                    {template.name}
                  </span>
                  <span className="mt-0.5 block text-foot tabular-nums text-secondary">
                    {template.exercises.length}{" "}
                    {template.exercises.length === 1 ? "exercise" : "exercises"}
                  </span>
                </span>
              </button>
            )}
          </li>
        ))}
        <li className="w-40 shrink-0 snap-start lg:w-auto lg:min-w-0">
          <button
            type="button"
            onClick={() => openLog("template")}
            className={cn(
              cardBase,
              "items-center justify-center gap-2 bg-fill hover:opacity-90 active:scale-[var(--motion-scale-press)]"
            )}
          >
            <Plus weight="bold" className="size-5" aria-hidden="true" />
            <span className="text-sub font-semibold">New template</span>
          </button>
        </li>
      </ul>
    </section>
  );
}

function RecordRow({
  record,
  unitSystem,
  onOpenGuide,
}: {
  record: PersonalRecordDto;
  unitSystem: UnitSystem;
  onOpenGuide: (name: string) => void;
}) {
  const hasGuide = Boolean(
    resolveExerciseGuide(record.exerciseName, { category: "strength" })
  );
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <IconTile domain="exercise" icon={Trophy} size="md" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-headline font-semibold">
              {record.exerciseName}
            </p>
            {hasGuide ? (
              <button
                type="button"
                aria-label={`Form guide for ${record.exerciseName}`}
                onClick={() => onOpenGuide(record.exerciseName)}
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios hover:text-exercise active:scale-90"
              >
                <PlayCircle weight="fill" className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <p className="text-foot text-secondary">
            {formatReadableDate(
              getLocalDateStrFromTimestamp(
                new Date(record.achievedAt),
                new Date().getTimezoneOffset()
              )
            )}{" "}
            · {record.totalSets} {record.totalSets === 1 ? "set" : "sets"}
          </p>
        </div>
      </div>
      <div className="shrink-0 text-right tabular-nums">
        <p className="text-headline font-semibold">
          {record.bestWeightKg > 0
            ? `${record.bestReps} × ${formatWeight(record.bestWeightKg, unitSystem)}`
            : `${record.bestReps} reps`}
        </p>
        {record.estimated1RmKg > 0 ? (
          <p className="text-foot text-exercise">
            Est. 1RM {formatWeight(record.estimated1RmKg, unitSystem)}
          </p>
        ) : null}
      </div>
    </li>
  );
}

function PersonalRecords({
  records,
  unitSystem,
  onOpenGuide,
}: {
  records: PersonalRecordDto[];
  unitSystem: UnitSystem;
  onOpenGuide: (name: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  if (records.length === 0) return null;

  const initial = records.slice(0, 6);
  const extra = records.slice(6);

  return (
    <section className="animate-view-in">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-title font-bold">Personal records</h2>
        {extra.length > 0 ? (
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
            className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            {showAll ? "Show less" : `All ${records.length}`}
          </button>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-card bg-surface">
        <ul className="divide-y divide-separator">
          {initial.map((record) => (
            <RecordRow
              key={record.exerciseName}
              record={record}
              unitSystem={unitSystem}
              onOpenGuide={onOpenGuide}
            />
          ))}
        </ul>
        {extra.length > 0 ? (
          <Collapsible open={showAll} contentClassName="border-t border-separator">
            <ul className="divide-y divide-separator">
              {extra.map((record) => (
                <RecordRow
                  key={record.exerciseName}
                  record={record}
                  unitSystem={unitSystem}
                  onOpenGuide={onOpenGuide}
                />
              ))}
            </ul>
          </Collapsible>
        ) : null}
      </div>
    </section>
  );
}

function groupSets(sets: WorkoutSetDto[]): [string, WorkoutSetDto[]][] {
  const groups = new Map<string, WorkoutSetDto[]>();
  for (const set of sets) {
    groups.set(set.exerciseName, [...(groups.get(set.exerciseName) ?? []), set]);
  }
  return [...groups];
}

function WorkoutDetail({
  log,
  unitSystem,
  onOpenGuide,
}: {
  log: ExerciseLogDto;
  unitSystem: UnitSystem;
  onOpenGuide: (name: string, category?: string) => void;
}) {
  const volumeKg = computeWorkoutVolumeKg(log.sets);
  const facts = [
    `${capitalize(log.intensity)} intensity`,
    log.distanceMeters ? formatDistance(log.distanceMeters, unitSystem) : null,
    volumeKg > 0 ? `Volume ${formatWeight(volumeKg, unitSystem)}` : null,
    log.notes,
  ].filter(Boolean);
  return (
    <>
      <p className="break-words text-foot text-secondary">{facts.join(" · ")}</p>
      {log.sets.length > 0 ? (
        <dl className="mt-3 space-y-3">
          {groupSets(log.sets).map(([name, sets]) => {
            const hasGuide = Boolean(
              resolveExerciseGuide(name, { category: log.category })
            );
            return (
              <div key={name}>
                <dt className="flex items-center gap-1.5 text-sub font-semibold">
                  <span>{name}</span>
                  {hasGuide ? (
                    <button
                      type="button"
                      aria-label={`Form guide for ${name}`}
                      onClick={() => onOpenGuide(name, log.category)}
                      className="relative flex size-5 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios after:absolute after:-inset-2 hover:text-exercise active:scale-[var(--motion-scale-press)]"
                    >
                      <PlayCircle
                        weight="fill"
                        className="size-3.5"
                        aria-hidden="true"
                      />
                    </button>
                  ) : null}
                </dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {sets.map((set) => (
                  <span
                    key={set.id}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-foot font-medium tabular-nums",
                      set.isPr
                        ? "bg-orange-500/15 font-semibold text-exercise"
                        : "bg-fill"
                    )}
                  >
                    {set.isWarmup ? (
                      <span className="text-secondary">W ·</span>
                    ) : null}
                    {set.weightKg > 0
                      ? `${set.reps} × ${formatWeight(set.weightKg, unitSystem)}`
                      : `${set.reps} reps`}
                    {set.rpe ? (
                      <span className="text-secondary"> RPE {set.rpe}</span>
                    ) : null}
                    {set.isPr ? (
                      <span className="inline-flex items-center gap-0.5 pl-0.5">
                        <Trophy
                          weight="fill"
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        PR
                      </span>
                    ) : null}
                  </span>
                ))}
              </dd>
            </div>
            );
          })}
        </dl>
      ) : null}
    </>
  );
}

export function ExerciseScreen() {
  const { unitSystem, templates, data, offlineDb } = useDay();
  const { openLog } = useLog();
  const [records, setRecords] = useState<PersonalRecordDto[]>([]);
  const [activeGuide, setActiveGuide] = useState<GuideSheetEntry | null>(null);

  function openGuideByName(name: string, category?: string) {
    const resolved = resolveExerciseGuide(name, { category });
    if (!resolved) return;
    setActiveGuide({
      guide: resolved.guide,
      isFallback: resolved.isFallback,
      title: resolved.isFallback ? name : resolved.guide.name,
    });
  }

  function logFromGuide(guide: ExerciseGuide) {
    setActiveGuide(null);
    openLog("exercise", {
      exercise: { name: guide.name, category: guide.category },
    });
  }

  useEffect(() => {
    if (offlineDb) {
      const subscription = liveQuery(() => readPersonalRecords(offlineDb)).subscribe({
        next: (next) => {
          if (next) setRecords(next);
        },
      });
      return () => subscription.unsubscribe();
    }
    if (!data) return;
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/exercise/prs", { cache: "no-store" });
        if (!res.ok) return;
        const body = (await res.json()) as { records?: PersonalRecordDto[] };
        if (active) {
          setRecords(body.records ?? []);
        }
      } catch {
        // Keep previous records if background fetch fails.
      }
    })();
    return () => {
      active = false;
    };
  }, [offlineDb, data]);

  return (
    <>
      <Screen title="Exercise" domain="exercise">
        {(dayData) => {
          const { logs } = dayData.summary.exercise;
          return (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_25rem]">
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
                  <ExerciseHero data={dayData} />
                  <FlowItem index={2} className="flex flex-col">
                    <WeekBars
                      domain="exercise"
                      className="flex-1"
                      values={dayData.week.map((day) => ({
                        date: day.date,
                        value: day.exerciseMinutes,
                      }))}
                      goal={dayData.summary.exercise.goalMinutes}
                      format={formatDuration}
                    />
                  </FlowItem>
                </div>
                <FlowItem index={3}>
                  <Templates templates={templates} />
                </FlowItem>
                <FlowItem index={5}>
                  <ExerciseGuideSection
                    onSelect={(guide) =>
                      setActiveGuide({ guide, isFallback: false })
                    }
                  />
                </FlowItem>
              </div>
              <div className="space-y-6 xl:sticky xl:top-7">
                <FlowItem index={4}>
                  <EntryList
                    title="Workouts"
                    entries={logs.map(exerciseEntry)}
                    emptyText="No workouts logged"
                    addLabel="Log workout"
                    onAdd={() => openLog("exercise")}
                    onEdit={(entry) => {
                      const log = logs.find((item) => item.id === entry.id);
                      if (log) openLog("exercise", { exerciseLog: log });
                    }}
                    renderDetail={(entry) => {
                      const log = logs.find((item) => item.id === entry.id);
                      return log ? (
                        <WorkoutDetail
                          log={log}
                          unitSystem={unitSystem}
                          onOpenGuide={openGuideByName}
                        />
                      ) : null;
                    }}
                  />
                </FlowItem>
                <FlowItem index={6}>
                  <PersonalRecords
                    records={records}
                    unitSystem={unitSystem}
                    onOpenGuide={(name) => openGuideByName(name, "strength")}
                  />
                </FlowItem>
              </div>
            </div>
          );
        }}
      </Screen>
      <ExerciseGuideSheet
        entry={activeGuide}
        onClose={() => setActiveGuide(null)}
        onLogExercise={logFromGuide}
      />
    </>
  );
}
