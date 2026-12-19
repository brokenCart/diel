import { classifyActivity } from "./activities";
import { clampExternalId } from "./ids";
import type { ImportRecord, ParserOutput } from "./types";
import { MINUTE_MS, roundOrNull } from "./values";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Strava writes UTC times as "Dec 10, 2026, 6:30:00 AM". */
export function parseStravaDate(value: string): number {
  const match =
    /^([A-Za-z]{3})[a-z]* (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?$/i.exec(
      value.replace(/\s+/g, " ").trim()
    );
  if (!match) return NaN;
  const month = MONTHS.indexOf(match[1].toLowerCase());
  if (month === -1) return NaN;
  const meridiem = match[7]?.toUpperCase();
  const hour = meridiem
    ? (Number(match[4]) % 12) + (meridiem === "PM" ? 12 : 0)
    : Number(match[4]);
  return Date.UTC(
    Number(match[3]),
    month,
    Number(match[2]),
    hour,
    Number(match[5]),
    Number(match[6])
  );
}

export function isStravaCsv(header: string[]): boolean {
  return header.includes("Activity ID") && header.includes("Activity Date");
}

/** Reads activities.csv from a Strava account export. */
export function parseStravaCsv([header, ...rows]: string[][]): ParserOutput {
  // Some columns appear twice. The later one is exact: seconds and meters, not display units.
  const column = (name: string) => header.lastIndexOf(name);
  const columns = {
    id: column("Activity ID"),
    date: column("Activity Date"),
    name: column("Activity Name"),
    type: column("Activity Type"),
    description: column("Activity Description"),
    elapsed: column("Elapsed Time"),
    moving: column("Moving Time"),
    distance: column("Distance"),
    calories: column("Calories"),
  };
  const distanceFactor = header.indexOf("Distance") === columns.distance ? 1000 : 1;

  const records: ImportRecord[] = [];
  let unreadable = 0;
  for (const row of rows) {
    const cell = (key: keyof typeof columns) => row[columns[key]]?.trim() ?? "";
    const number = (key: keyof typeof columns) => {
      const value = cell(key).replace(/,/g, "");
      return value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
    };
    const id = cell("id");
    const start = parseStravaDate(cell("date"));
    const elapsed = number("elapsed");
    const moving = number("moving");
    const seconds = moving && moving > 0 ? moving : elapsed;
    if (!id || Number.isNaN(start) || seconds === null || !(seconds > 0)) {
      unreadable += 1;
      continue;
    }
    const spanSeconds = elapsed && elapsed > 0 ? elapsed : seconds;
    const activity = classifyActivity(cell("type"));
    const distance = number("distance");
    records.push({
      domain: "exercise",
      externalId: clampExternalId(`activity:${id}`),
      data: {
        ...activity,
        title: cell("name").slice(0, 120) || activity.title,
        durationMinutes: Math.round((seconds * 1000) / MINUTE_MS),
        distanceMeters: distance ? roundOrNull(distance * distanceFactor) : null,
        caloriesBurned: roundOrNull(number("calories")),
        startedAt: new Date(start).toISOString(),
        endedAt: new Date(start + spanSeconds * 1000).toISOString(),
        notes: cell("description").slice(0, 1000) || null,
      },
    });
  }
  return {
    source: "strava",
    records,
    issues:
      unreadable > 0
        ? [`${unreadable} ${unreadable === 1 ? "activity has" : "activities have"} no date or duration`]
        : [],
  };
}
