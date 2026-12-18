import { classifyActivity } from "./activities";
import type { ImportRecord, ParserOutput } from "./types";
import { MINUTE_MS, parseInstant, roundOrNull } from "./values";
import { XmlReader } from "./xml";

const EARTH_RADIUS_METERS = 6_371_000;

/** Numbers that older Strava GPX files use in place of a name. */
const GPX_TYPE_CODES: Record<string, string> = {
  "1": "cycling",
  "4": "hiking",
  "9": "running",
  "10": "walking",
};

interface Point {
  latitude: number;
  longitude: number;
}

function distanceBetween(a: Point, b: Point): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const halfLatitude = Math.sin(radians(b.latitude - a.latitude) / 2);
  const halfLongitude = Math.sin(radians(b.longitude - a.longitude) / 2);
  const h =
    halfLatitude ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * halfLongitude ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Calls back with each element's path and text when it closes. */
function readElements(
  text: string,
  handlers: {
    open?: (path: string[], attributes: () => Record<string, string>) => void;
    close: (path: string[], text: string) => void;
  }
): void {
  const path: string[] = [];
  let content = "";
  new XmlReader({
    open: (name, attributes) => {
      path.push(name);
      content = "";
      handlers.open?.(path, attributes);
    },
    text: (value) => {
      content += value;
    },
    close: () => {
      handlers.close(path, content.trim());
      path.pop();
      content = "";
    },
  }).write(text);
}

/** One workout per track with recorded times. Planned routes have none. */
export function parseGpx(text: string): ParserOutput {
  const records: ImportRecord[] = [];
  let untimed = 0;
  let track = { name: "", type: "", start: NaN, end: NaN, meters: 0 };
  let previous: Point | null = null;

  readElements(text, {
    open: (path, attributes) => {
      const name = path[path.length - 1];
      if (name === "trk") {
        track = { name: "", type: "", start: NaN, end: NaN, meters: 0 };
      } else if (name === "trkseg") {
        // A new segment means recording was paused, so the gap is not distance covered.
        previous = null;
      } else if (name === "trkpt") {
        const { lat, lon } = attributes();
        const point = { latitude: Number(lat), longitude: Number(lon) };
        if (!lat || !lon || Number.isNaN(point.latitude) || Number.isNaN(point.longitude)) return;
        if (previous) track.meters += distanceBetween(previous, point);
        previous = point;
      }
    },
    close: (path, value) => {
      const name = path[path.length - 1];
      const parent = path[path.length - 2];
      if (parent === "trk" && name === "name") track.name = value;
      else if (parent === "trk" && name === "type") track.type = value;
      else if (parent === "trkpt" && name === "time") {
        const time = parseInstant(value);
        if (Number.isNaN(time)) return;
        if (Number.isNaN(track.start)) track.start = time;
        track.end = time;
      } else if (name === "trk") {
        if (!(track.end > track.start)) {
          untimed += 1;
          return;
        }
        const activity = classifyActivity(GPX_TYPE_CODES[track.type] ?? track.type);
        const startedAt = new Date(track.start).toISOString();
        records.push({
          domain: "exercise",
          externalId: `workout:${startedAt}`,
          data: {
            ...activity,
            title: track.name.slice(0, 120) || activity.title,
            durationMinutes: Math.round((track.end - track.start) / MINUTE_MS),
            distanceMeters: Math.round(track.meters) || null,
            startedAt,
            endedAt: new Date(track.end).toISOString(),
          },
        });
      }
    },
  });

  return {
    source: "gpx",
    records,
    issues:
      untimed > 0 ? [`${untimed} ${untimed === 1 ? "track has" : "tracks have"} no times`] : [],
  };
}

/** One workout per activity, with its laps added together. */
export function parseTcx(text: string): ParserOutput {
  const records: ImportRecord[] = [];
  const empty = () => ({ sport: "", id: "", start: "", notes: "", seconds: 0, meters: 0, kcal: 0 });
  let current = empty();
  let incomplete = 0;

  readElements(text, {
    open: (path, attributes) => {
      const name = path[path.length - 1];
      if (name === "Activity") current = { ...empty(), sport: attributes().Sport ?? "" };
      else if (name === "Lap") current.start ||= attributes().StartTime ?? "";
    },
    close: (path, value) => {
      const name = path[path.length - 1];
      const parent = path[path.length - 2];
      if (parent === "Lap") {
        // Trackpoints also have DistanceMeters, but as a running total.
        if (name === "TotalTimeSeconds") current.seconds += Number(value) || 0;
        else if (name === "DistanceMeters") current.meters += Number(value) || 0;
        else if (name === "Calories") current.kcal += Number(value) || 0;
      } else if (parent === "Activity" && name === "Id") {
        current.id = value;
      } else if (parent === "Activity" && name === "Notes") {
        current.notes = value;
      } else if (name === "Activity") {
        const start = parseInstant(current.start || current.id);
        if (Number.isNaN(start) || current.seconds <= 0) {
          incomplete += 1;
          return;
        }
        const startedAt = new Date(start).toISOString();
        records.push({
          domain: "exercise",
          externalId: `workout:${startedAt}`,
          data: {
            ...classifyActivity(/^other$/i.test(current.sport) ? "Workout" : current.sport),
            durationMinutes: Math.round(current.seconds / 60),
            distanceMeters: roundOrNull(current.meters) || null,
            caloriesBurned: Math.round(current.kcal) || null,
            startedAt,
            notes: current.notes.slice(0, 1000) || null,
          },
        });
      }
    },
  });

  return {
    source: "tcx",
    records,
    issues:
      incomplete > 0
        ? [`${incomplete} ${incomplete === 1 ? "activity has" : "activities have"} no start or duration`]
        : [],
  };
}
