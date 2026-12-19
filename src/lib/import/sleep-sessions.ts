import { overlapsMost } from "./overlap";
import { hourIn, MINUTE_MS, minutesBetween } from "./values";
import type { ImportRecord } from "./types";

export type SleepStage = "in_bed" | "asleep" | "light" | "deep" | "rem" | "awake";

export interface SleepSegment {
  /** Device or app that recorded it. */
  source: string;
  start: number;
  end: number;
  stage: SleepStage;
}

/** A longer gap than this starts a new session. */
const SESSION_GAP_MS = 60 * MINUTE_MS;
const MIN_SESSION_MINUTES = 15;
const MAX_SESSION_MINUTES = 24 * 60;
const MAX_NAP_MINUTES = 180;

const ASLEEP: ReadonlySet<SleepStage> = new Set(["asleep", "light", "deep", "rem"]);

/** Up to three hours, started between 9:00 and 20:00. */
export function isNap(start: number, end: number, timezone: string): boolean {
  const hour = hourIn(timezone, start);
  return minutesBetween(start, end) <= MAX_NAP_MINUTES && hour >= 9 && hour < 20;
}

/** Minutes covered by the segments, counting overlapping ones once. */
function coveredMinutes(segments: SleepSegment[]): number {
  let total = 0;
  let until = -Infinity;
  for (const { start, end } of [...segments].sort((a, b) => a.start - b.start)) {
    if (!(end > start) || end <= until) continue;
    total += end - Math.max(start, until);
    until = end;
  }
  return Math.round(total / MINUTE_MS);
}

interface Session {
  start: number;
  end: number;
  asleepMinutes: number;
  hasStages: boolean;
  segments: SleepSegment[];
  firstAsleep: number | null;
}

function toSession(segments: SleepSegment[]): Session {
  const asleep = segments.filter((s) => ASLEEP.has(s.stage));
  const start = Math.min(...segments.map((s) => s.start));
  // Time in bed after the last sleep is not sleep.
  const end = Math.max(...(asleep.length > 0 ? asleep : segments).map((s) => s.end));
  return {
    start,
    end,
    segments,
    asleepMinutes: coveredMinutes(asleep),
    hasStages: asleep.some((s) => s.stage !== "asleep"),
    firstAsleep: asleep.length > 0 ? Math.min(...asleep.map((s) => s.start)) : null,
  };
}

function splitSessions(segments: SleepSegment[]): Session[] {
  const sessions: Session[] = [];
  let current: SleepSegment[] = [];
  let end = -Infinity;
  for (const segment of [...segments].sort((a, b) => a.start - b.start)) {
    if (current.length > 0 && segment.start - end > SESSION_GAP_MS) {
      sessions.push(toSession(current));
      current = [];
      end = -Infinity;
    }
    current.push(segment);
    end = Math.max(end, segment.end);
  }
  if (current.length > 0) sessions.push(toSession(current));
  return sessions;
}

/** Details the sleep form also has. Null when the source did not record them. */
export function sessionToRecord(
  session: Pick<Session, "start" | "end" | "segments" | "firstAsleep" | "hasStages">,
  timezone: string
): ImportRecord {
  const { start, end, segments, firstAsleep, hasStages } = session;
  const minutesIn = (stage: SleepStage) =>
    hasStages ? coveredMinutes(segments.filter((s) => s.stage === stage)) : null;
  const awake = segments.filter(
    (s) => s.stage === "awake" && firstAsleep !== null && s.start >= firstAsleep && s.end <= end
  );
  const latency = firstAsleep === null ? 0 : minutesBetween(start, firstAsleep);
  return {
    domain: "sleep",
    externalId: `sleep:${new Date(start).toISOString()}`,
    data: {
      bedtime: new Date(start).toISOString(),
      wakeTime: new Date(end).toISOString(),
      isNap: isNap(start, end, timezone),
      // Devices do not rate sleep, so leave it unrated rather than guess.
      qualityRating: null,
      latencyMinutes: latency > 0 && latency <= 600 ? latency : null,
      wakeUpsCount: hasStages ? Math.min(100, awake.length) : null,
      deepMinutes: minutesIn("deep"),
      remMinutes: minutesIn("rem"),
      lightMinutes: minutesIn("light"),
      awakeMinutes: hasStages ? coveredMinutes(awake) : null,
      timezone,
    },
  };
}

/**
 * Joins segments into nights and naps. A phone and a watch often record the same night,
 * so each night keeps the one source with stages, or else the most sleep.
 */
export function buildSleepRecords(segments: SleepSegment[], timezone: string): ImportRecord[] {
  const bySource = new Map<string, SleepSegment[]>();
  for (const segment of segments) {
    if (!(segment.end > segment.start)) continue;
    const list = bySource.get(segment.source);
    if (list) list.push(segment);
    else bySource.set(segment.source, [segment]);
  }

  const sessions = [...bySource.values()]
    .flatMap(splitSessions)
    .filter((session) => {
      if (!session.segments.some((s) => s.stage !== "awake")) return false;
      const minutes = minutesBetween(session.start, session.end);
      return minutes >= MIN_SESSION_MINUTES && minutes <= MAX_SESSION_MINUTES;
    })
    .sort((a, b) => a.start - b.start);

  const better = (a: Session, b: Session) =>
    Number(a.hasStages) - Number(b.hasStages) || a.asleepMinutes - b.asleepMinutes;

  const kept: Session[] = [];
  for (const session of sessions) {
    // Sessions last a day at most, so only the latest few kept can overlap this one.
    const rival = kept.slice(-4).find((other) => overlapsMost(session, other));
    if (!rival) kept.push(session);
    else if (better(session, rival) > 0) kept[kept.indexOf(rival)] = session;
  }
  return kept.map((session) => sessionToRecord(session, timezone));
}
