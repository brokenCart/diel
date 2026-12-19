"use client";

import { SLEEP_TAG_LABELS } from "@/lib/health/sleep";
import { formatDuration } from "@/lib/health/units";
import type { DashboardResponseDto, SleepLogDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { sleepEntry } from "@/components/day/entries";
import { EntryList } from "@/components/day/entry-list";
import { Screen } from "@/components/day/screen";
import { WeekBars } from "@/components/day/week-bars";
import { useLog } from "@/components/log/log-provider";
import { Figure } from "@/components/ui/figure";
import { Fire, Star } from "@/components/ui/icons";
import { FlowItem, VesselTransition } from "@/components/ui/motion";
import { NightSky, SleepSpan, STAGES } from "./night";

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span role="img" aria-label={`Quality ${rating} of 5`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          weight="fill"
          aria-hidden="true"
          className={cn("size-4", star <= rating ? "" : "opacity-25", className)}
        />
      ))}
    </span>
  );
}

function SleepHero({ data }: { data: DashboardResponseDto }) {
  const { sleep } = data.summary;
  const night = sleep.logs.find((log) => !log.isNap);
  const stages = night
    ? STAGES.map((stage) => ({ ...stage, minutes: night[stage.key] ?? 0 })).filter(
        (stage) => stage.minutes > 0
      )
    : [];
  return (
    <VesselTransition name="vessel-sleep">
      <NightSky className="flex min-h-72 flex-col gap-6 p-6 sm:min-h-80">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-large font-bold sm:text-hero xl:text-[3rem] 2xl:text-hero">
              <Figure value={sleep.mainSleepMinutes} format={formatDuration} />
            </p>
            <p className="mt-1 text-sub font-medium text-indigo-100">
              of {formatDuration(sleep.goalMinutes)}
              {sleep.napMinutes > 0
                ? `, plus ${formatDuration(sleep.napMinutes)} nap`
                : ""}
            </p>
          </div>
          {data.streaks.sleep >= 2 ? (
            <p className="flex shrink-0 animate-pill-in items-center gap-1 whitespace-nowrap text-sub font-semibold tabular-nums">
              <Fire weight="fill" className="size-4.5" aria-hidden="true" />
              {data.streaks.sleep} days
            </p>
          ) : null}
        </div>
        {night ? (
          <div className="mt-auto space-y-5">
            <SleepSpan log={night} />
            {stages.length > 0 ? (
              <dl className="grid grid-cols-4 gap-2 max-[359px]:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-4">
                {stages.map((stage) => (
                  <div key={stage.key}>
                    <dt className="flex items-center gap-1.5 text-foot font-medium text-indigo-100">
                      <span
                        aria-hidden="true"
                        className={cn("size-2 rounded-full", stage.className)}
                      />
                      {stage.label}
                    </dt>
                    <dd className="text-headline font-bold tabular-nums">
                      {formatDuration(stage.minutes)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        ) : (
          <p className="mt-auto text-sub font-medium text-indigo-100">
            No night sleep logged
          </p>
        )}
      </NightSky>
    </VesselTransition>
  );
}

function SessionDetail({ log }: { log: SleepLogDto }) {
  const facts = [
    log.latencyMinutes ? `${log.latencyMinutes}m to fall asleep` : null,
    log.wakeUpsCount
      ? `${log.wakeUpsCount} ${log.wakeUpsCount === 1 ? "wake-up" : "wake-ups"}`
      : null,
    log.notes,
  ].filter(Boolean);
  return (
    <div className="mt-2 space-y-2">
      {log.qualityRating === null ? null : (
        <Stars rating={log.qualityRating} className="text-sleep" />
      )}
      {facts.length > 0 ? (
        <p className="break-words text-foot text-secondary">{facts.join(" · ")}</p>
      ) : null}
      {log.tags.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {log.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-lg bg-fill px-2.5 py-1 text-foot font-medium"
            >
              {SLEEP_TAG_LABELS[tag] ?? tag}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SleepScreen() {
  const { openLog } = useLog();
  return (
    <Screen title="Sleep" domain="sleep">
      {(data) => {
        const { logs } = data.summary.sleep;
        return (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_25rem]">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
              <SleepHero data={data} />
              <FlowItem index={2} className="flex flex-col">
                <WeekBars
                  domain="sleep"
                  className="flex-1"
                  values={data.week.map((day) => ({
                    date: day.date,
                    value: day.sleepMinutes,
                  }))}
                  goal={data.summary.sleep.goalMinutes}
                  format={formatDuration}
                />
              </FlowItem>
            </div>
            <FlowItem index={3} className="xl:sticky xl:top-7">
              <EntryList
                title="Sessions"
                entries={logs.map(sleepEntry)}
                emptyText="No sleep logged"
                addLabel="Log sleep"
                onAdd={() => openLog("sleep")}
                onEdit={(entry) => {
                  const log = logs.find((item) => item.id === entry.id);
                  if (log) openLog("sleep", { sleepLog: log });
                }}
                renderDetail={(entry) => {
                  const log = logs.find((item) => item.id === entry.id);
                  return log ? <SessionDetail log={log} /> : null;
                }}
              />
            </FlowItem>
          </div>
        );
      }}
    </Screen>
  );
}
