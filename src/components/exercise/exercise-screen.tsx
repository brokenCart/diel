"use client";

import {
  formatDistance,
  formatDuration,
  formatNumber,
  formatWeight,
  type UnitSystem,
} from "@/lib/health/units";
import type { DashboardResponseDto, ExerciseLogDto, WorkoutSetDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { capitalize, exerciseEntry } from "@/components/day/entries";
import { EntryList } from "@/components/day/entry-list";
import { Screen } from "@/components/day/screen";
import { Streak } from "@/components/day/streak";
import { WeekBars } from "@/components/day/week-bars";
import { useLog } from "@/components/log/log-provider";
import { Figure, withSmallUnits } from "@/components/ui/figure";
import { PersonSimpleRun } from "@/components/ui/icons";
import { ratioOf, Rings } from "@/components/ui/rings";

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
    <section
      aria-label="Active time"
      className="flex flex-col justify-between gap-6 rounded-card bg-surface p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-hero font-bold text-exercise">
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
          className="w-28 max-[359px]:hidden"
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
      <dl className="grid grid-cols-3 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col-reverse">
            <dt className="text-foot font-medium text-secondary">{stat.label}</dt>
            <dd className="text-title font-bold tabular-nums">
              {withSmallUnits(stat.value)}
            </dd>
          </div>
        ))}
      </dl>
      {data.streaks.exercise >= 2 ? (
        <Streak days={data.streaks.exercise} className="self-start" />
      ) : null}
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
}: {
  log: ExerciseLogDto;
  unitSystem: UnitSystem;
}) {
  const facts = [
    `${capitalize(log.intensity)} intensity`,
    log.distanceMeters ? formatDistance(log.distanceMeters, unitSystem) : null,
    log.notes,
  ].filter(Boolean);
  return (
    <>
      <p className="text-foot text-secondary">{facts.join(" · ")}</p>
      {log.sets.length > 0 ? (
        <dl className="mt-3 space-y-3">
          {groupSets(log.sets).map(([name, sets]) => (
            <div key={name}>
              <dt className="text-sub font-semibold">{name}</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {sets.map((set) => (
                  <span
                    key={set.id}
                    className="rounded-lg bg-fill px-2.5 py-1 text-foot font-medium tabular-nums"
                  >
                    {set.reps} × {formatWeight(set.weightKg, unitSystem)}
                    {set.rpe ? (
                      <span className="text-secondary"> RPE {set.rpe}</span>
                    ) : null}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}

export function ExerciseScreen() {
  const { unitSystem } = useDay();
  const { openLog } = useLog();
  return (
    <Screen title="Exercise" domain="exercise">
      {(data) => {
        const { logs } = data.summary.exercise;
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
              <ExerciseHero data={data} />
              <WeekBars
                domain="exercise"
                values={data.week.map((day) => ({
                  date: day.date,
                  value: day.exerciseMinutes,
                }))}
                goal={data.summary.exercise.goalMinutes}
                format={formatDuration}
              />
            </div>
            <EntryList
              title="Workouts"
              entries={logs.map(exerciseEntry)}
              emptyText="No workouts logged"
              addLabel="Log workout"
              onAdd={() => openLog("exercise")}
              renderDetail={(entry) => {
                const log = logs.find((item) => item.id === entry.id);
                return log ? <WorkoutDetail log={log} unitSystem={unitSystem} /> : null;
              }}
            />
          </div>
        );
      }}
    </Screen>
  );
}
