import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { CSV_TEMPLATE } from "../diel-csv";
import { clampExternalId, MAX_EXTERNAL_ID_LENGTH, numberRepeats } from "../ids";
import { parseImportFile } from "../parse-file";
import { hourIn } from "../values";
import type { ImportRecord } from "../types";
import { APPLE_HEALTH_XML, makeZip } from "./fixtures";

const options = { timezone: "Asia/Kolkata" };
const parse = (content: string | Blob) =>
  parseImportFile(typeof content === "string" ? new Blob([content]) : content, options);
const only = <D extends ImportRecord["domain"]>(records: ImportRecord[], domain: D) =>
  records.filter((r): r is Extract<ImportRecord, { domain: D }> => r.domain === domain);

describe("Apple Health import", () => {
  it("reads water, meals, and workouts in canonical units", async () => {
    const result = await parse(APPLE_HEALTH_XML);
    expect(result.source).toBe("apple_health");
    expect(result.counts).toEqual({ water: 2, food: 1, exercise: 2, sleep: 2 });
    // Water inside the meal is not counted again.
    expect(only(result.records, "water").map((r) => r.data.amountMl)).toEqual([350, 237]);
    expect(only(result.records, "water")[0].data.loggedAt).toBe("2026-12-10T02:30:00.000Z");
    expect(only(result.records, "food")[0].data).toMatchObject({
      name: "Dal & rice",
      mealType: "lunch",
      calories: 510,
      proteinG: 18.3,
    });
    const [run, lift] = only(result.records, "exercise");
    expect(run.data).toMatchObject({
      title: "Running",
      category: "cardio",
      activityType: "running",
      durationMinutes: 32,
      caloriesBurned: 302,
      distanceMeters: 5210,
    });
    expect(lift.data).toMatchObject({
      title: "Traditional strength training",
      category: "strength",
      caloriesBurned: 215,
      distanceMeters: null,
    });
  });

  it("joins sleep stages into one night per source and leaves it unrated", async () => {
    const [night, nap] = only((await parse(APPLE_HEALTH_XML)).records, "sleep");
    // The watch wins over the phone's time in bed, because it has stages.
    expect(night.data).toMatchObject({
      bedtime: "2026-12-10T17:40:00.000Z",
      wakeTime: "2026-12-11T01:25:00.000Z",
      isNap: false,
      qualityRating: null,
      lightMinutes: 170,
      deepMinutes: 60,
      remMinutes: 225,
      awakeMinutes: 10,
      wakeUpsCount: 1,
    });
    expect(nap.data).toMatchObject({ isNap: true, deepMinutes: null, wakeUpsCount: null });
  });

  it("gives the same result from a zip, whatever the file is called", async () => {
    const direct = await parse(APPLE_HEALTH_XML);
    const zipped = await parse(
      makeZip([
        { name: "apple_health_export/export_cda.xml", content: "<ClinicalDocument/>" },
        { name: "apple_health_export/Exportación.xml", content: APPLE_HEALTH_XML },
      ])
    );
    expect(zipped).toEqual(direct);
  });

  it("reads the same entries however the stream is cut", async () => {
    const direct = await parse(APPLE_HEALTH_XML);
    const bytes = new TextEncoder().encode(APPLE_HEALTH_XML);
    for (const size of [1, 7, 64]) {
      const file = new Blob([bytes]);
      file.stream = () =>
        new ReadableStream({
          start(controller) {
            for (let i = 0; i < bytes.length; i += size) {
              controller.enqueue(bytes.slice(i, i + size));
            }
            controller.close();
          },
        });
      expect(await parse(file)).toEqual(direct);
    }
  });

  it("stops when canceled", async () => {
    await expect(
      parseImportFile(new Blob([APPLE_HEALTH_XML]), {
        ...options,
        signal: AbortSignal.abort(),
      })
    ).rejects.toThrow();
  });
});

describe("Strava import", () => {
  const CSV = [
    "Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Elapsed Time,Moving Time,Distance,Calories",
    '111,"Dec 10, 2026, 6:30:00 PM",Evening Ride,Ride,"Wind, all the way",3700,20.5,3700.0,3480.0,20512.3,540.6',
    '112,"Dec 11, 2026, 12:05:00 AM",,Weight Training,,1800,0,1800.0,1800.0,0.0,',
    '113,not a date,Broken,Run,,60,1,60,60,1000,',
  ].join("\r\n");

  it("uses the exact columns and keeps the activity id", async () => {
    const result = await parse(makeZip([{ name: "activities.csv", content: CSV, stored: true }]));
    expect(result.source).toBe("strava");
    const [ride, lift] = only(result.records, "exercise");
    expect(ride).toMatchObject({
      externalId: "activity:111",
      data: {
        title: "Evening Ride",
        activityType: "cycling",
        durationMinutes: 58,
        distanceMeters: 20512,
        caloriesBurned: 541,
        startedAt: "2026-12-10T18:30:00.000Z",
        notes: "Wind, all the way",
      },
    });
    expect(lift.data).toMatchObject({
      title: "Weight training",
      category: "strength",
      startedAt: "2026-12-11T00:05:00.000Z",
      distanceMeters: null,
    });
    expect(result.issues).toEqual(["1 activity has no date or duration"]);
  });
});

describe("GPX and TCX import", () => {
  it("measures a GPX track and ignores the gap while paused", async () => {
    const point = (lon: number, time: string) =>
      `<trkpt lat="0" lon="${lon}"><ele>5</ele><time>2026-12-10T${time}Z</time></trkpt>`;
    const gpx = `<?xml version="1.0"?><gpx creator="StravaGPX"><metadata><time>2020-01-01T00:00:00Z</time></metadata>
      <trk><name>Morning Run</name><type>9</type>
      <trkseg>${point(0, "06:00:00")}${point(0.01, "06:06:00")}</trkseg>
      <trkseg>${point(0.5, "06:10:00")}${point(0.51, "06:16:00")}</trkseg></trk></gpx>`;
    const gz = new Blob([gzipSync(gpx)]);
    const result = await parse(gz);
    const [run] = only(result.records, "exercise");
    expect(run.data).toMatchObject({
      title: "Morning Run",
      activityType: "running",
      durationMinutes: 16,
      distanceMeters: 2224,
      startedAt: "2026-12-10T06:00:00.000Z",
    });
  });

  it("adds TCX laps without counting trackpoint distances", async () => {
    const lap = `<Lap StartTime="2026-12-10T06:00:00Z"><TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>2000</DistanceMeters><Calories>120</Calories><Track><Trackpoint><DistanceMeters>1999</DistanceMeters></Trackpoint></Track></Lap>`;
    const result = await parse(
      `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Biking"><Id>2026-12-10T06:00:00Z</Id>${lap}${lap}</Activity></Activities></TrainingCenterDatabase>`
    );
    expect(only(result.records, "exercise")[0].data).toMatchObject({
      activityType: "cycling",
      durationMinutes: 20,
      distanceMeters: 4000,
      caloriesBurned: 240,
    });
  });
});

describe("Health Connect import", () => {
  const records = [
    {
      recordType: "ExerciseSession",
      startTime: "2026-12-10T06:00:00Z",
      endTime: "2026-12-10T06:45:00Z",
      exerciseType: 56,
      metadata: { id: "ex-1" },
    },
    {
      recordType: "SleepSession",
      startTime: "2026-12-10T17:30:00Z",
      endTime: "2026-12-11T01:30:00Z",
      stages: [
        { startTime: "2026-12-10T17:45:00Z", endTime: "2026-12-10T20:45:00Z", stage: 4 },
        { startTime: "2026-12-10T20:45:00Z", endTime: "2026-12-10T21:45:00Z", stage: 5 },
      ],
      metadata: { id: "sl-1" },
    },
    { recordType: "Hydration", startTime: "2026-12-10T06:00:00Z", volume: { inLiters: 0.4 } },
    {
      recordType: "Nutrition",
      startTime: "2026-12-10T07:00:00Z",
      mealType: 1,
      name: "Idli",
      energy: { inKilocalories: 210 },
      protein: { inGrams: 6 },
    },
    { recordType: "Steps", startTime: "2026-12-10T06:00:00Z", count: 10 },
    { recordType: "Hydration", startTime: "2026-12-10T06:00:00Z" },
  ];

  it("reads a list of records and a list per type", async () => {
    const result = await parse(JSON.stringify(records));
    expect(result.counts).toEqual({ water: 1, food: 1, exercise: 1, sleep: 1 });
    expect(result.issues).toHaveLength(1);
    expect(only(result.records, "exercise")[0]).toMatchObject({
      externalId: "exercise:ex-1",
      data: { title: "Running", durationMinutes: 45 },
    });
    expect(only(result.records, "sleep")[0].data).toMatchObject({
      latencyMinutes: 15,
      lightMinutes: 180,
      deepMinutes: 60,
      isNap: false,
    });
    expect(only(result.records, "water")[0].data.amountMl).toBe(400);

    const grouped = await parse(
      JSON.stringify({ ExerciseSessionRecord: [records[0]], HydrationRecord: [records[2]] })
    );
    expect(grouped.counts).toEqual({ water: 1, food: 0, exercise: 1, sleep: 0 });
  });
});

describe("CSV import", () => {
  it("imports every row of its own template", async () => {
    const result = await parse(CSV_TEMPLATE);
    expect(result.counts).toEqual({ water: 1, food: 1, exercise: 1, sleep: 1 });
    expect(result.issues).toEqual([]);
    expect(only(result.records, "exercise")[0].data).toMatchObject({
      activityType: "running",
      distanceMeters: 5200,
      notes: "Easy pace",
    });
    expect(only(result.records, "sleep")[0].data.qualityRating).toBe(4);
  });

  it("keeps ids stable, numbers repeats, and explains bad rows", async () => {
    const csv = [
      "Type;Time;Amount ML;Name",
      "water;2026-12-10 08:00;250;",
      "water;2026-12-10 08:00;250;",
      'water;10/12/2026;250;"a ""quoted"" name"',
      "steps;2026-12-10 08:00;250;",
      "water;2026-12-10 08:00;lots;",
    ].join("\n");
    const first = await parse(csv);
    const ids = first.records.map((r) => r.externalId);
    expect(new Set(ids).size).toBe(2);
    expect((await parse(csv)).records.map((r) => r.externalId)).toEqual(ids);
    expect(first.issues).toEqual([
      "Row 4: start must look like 2026-01-15 08:00",
      "Row 5: type must be water, food, exercise, or sleep",
      "Row 6: amount_ml is not a number",
    ]);
  });
});

describe("unsupported files", () => {
  it.each([
    ["an empty file", "", "empty"],
    ["Diel's CSV export", "Domain,Timestamp,Title,Primary Value,Details,Notes\n", "summary"],
    ["another CSV", "a,b\n1,2", "template"],
    ["other JSON", '{"hello":1}', "Health Connect"],
    ["a web page", "<html></html>", "not supported"],
    ["a broken zip", "PK\u0003\u0004 nothing here", "damaged"],
  ])("explains %s", async (_, content, message) => {
    await expect(parse(content)).rejects.toThrow(message);
  });
});

describe("import edge cases", () => {
  it("reads Windows backslash paths in zip archives", async () => {
    const csv = [
      "Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Moving Time,Distance,Calories",
      '901,"Dec 10, 2026, 6:30:00 PM",Run,Run,0,1800,5,320',
    ].join("\r\n");
    const result = await parse(
      makeZip([
        { name: "export\\", content: "", stored: true },
        { name: "export\\activities.csv", content: csv, stored: true },
      ])
    );
    const [run] = only(result.records, "exercise");
    expect(run.data.durationMinutes).toBe(30);
    expect(run.data.distanceMeters).toBe(5000);
    expect(run.data.endedAt).toBe("2026-12-10T19:00:00.000Z");
  });

  it("handles Unix seconds, out-of-range timestamps, bad stages, and awake-only sleep", async () => {
    const startSec = Math.floor(Date.parse("2026-12-10T17:30:00Z") / 1000);
    const endSec = Math.floor(Date.parse("2026-12-11T01:30:00Z") / 1000);
    const result = await parse(
      JSON.stringify([
        {
          recordType: "Hydration",
          startTime: startSec,
          volume: { inMilliliters: 300 },
        },
        {
          recordType: "Hydration",
          startTime: 1e20,
          volume: { inMilliliters: 300 },
        },
        {
          recordType: "SleepSession",
          startTime: startSec,
          endTime: endSec,
          stages: [
            { startTime: "bad", endTime: endSec, stage: 4 },
            { startTime: endSec, endTime: startSec, stage: 5 },
            {
              startTime: "2026-12-10T18:00:00Z",
              endTime: "2026-12-10T22:00:00Z",
              stage: 4,
            },
          ],
        },
      ])
    );
    expect(only(result.records, "water")).toHaveLength(1);
    expect(only(result.records, "sleep")[0].data.lightMinutes).toBe(240);
    expect(only(result.records, "sleep")[0].data.deepMinutes).toBe(0);

    const awakeOnlyXml = `<!DOCTYPE HealthData><HealthData>
      <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch"
        value="HKCategoryValueSleepAnalysisAwake"
        startDate="2026-12-10 01:00:00 +0530" endDate="2026-12-10 02:00:00 +0530" />
    </HealthData>`;
    expect((await parse(awakeOnlyXml)).counts.sleep).toBe(0);
  });

  it("falls back to timestamps when Apple Health workout duration is 0", async () => {
    const xml = `<!DOCTYPE HealthData><HealthData>
      <Workout workoutActivityType="HKWorkoutActivityTypeRunning"
        duration="0" durationUnit="min"
        startDate="2026-12-10 06:00:00 +0530" endDate="2026-12-10 06:45:00 +0530" />
    </HealthData>`;
    const [workout] = only((await parse(xml)).records, "exercise");
    expect(workout.data.durationMinutes).toBe(45);
  });

  it("clamps external IDs over 200 characters and falls back cleanly on invalid timezones", async () => {
    const longId = `activity:${"x".repeat(260)}`;
    const clamped = clampExternalId(longId);
    expect(clamped.length).toBeLessThanOrEqual(MAX_EXTERNAL_ID_LENGTH);
    const repeated = numberRepeats([
      { domain: "water", externalId: longId, data: { amountMl: 250 } },
      { domain: "water", externalId: longId, data: { amountMl: 250 } },
    ]);
    expect(repeated[0].externalId.length).toBeLessThanOrEqual(MAX_EXTERNAL_ID_LENGTH);
    expect(repeated[1].externalId.length).toBeLessThanOrEqual(MAX_EXTERNAL_ID_LENGTH);
    expect(repeated[0].externalId).not.toBe(repeated[1].externalId);

    expect(hourIn("Invalid/Zone", Date.parse("2026-12-10T09:00:00.000Z"))).toBe(9);
    const badZone = await parseImportFile(new Blob([CSV_TEMPLATE]), {
      timezone: "Invalid/Zone",
    });
    // Sleep validator rejects invalid timezones while hourIn falls back to UTC without throwing.
    expect(badZone.counts).toEqual({ water: 1, food: 1, exercise: 1, sleep: 0 });
    expect(badZone.issues[0]).toContain("timezone");
  });
});
