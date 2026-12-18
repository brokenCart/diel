import { crc32, deflateRawSync } from "node:zlib";

/** Builds a zip in memory. `stored` entries are not compressed. */
export function makeZip(files: { name: string; content: string; stored?: boolean }[]): Blob {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name);
    const raw = Buffer.from(file.content);
    const packed = file.stored ? raw : deflateRawSync(raw);
    const method = file.stored ? 0 : 8;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(name.length, 26);
    parts.push(local, name, packed);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(crc32(raw), 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(raw.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    directory.push(entry, name);
    offset += 30 + name.length + packed.length;
  }
  const directorySize = directory.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directorySize, 12);
  end.writeUInt32LE(offset, 16);
  return new Blob([Buffer.concat([...parts, ...directory, end])]);
}

const sleep = (source: string, stage: string, start: string, end: string) =>
  `<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="${source}" ` +
  `startDate="2026-12-${start} +0530" endDate="2026-12-${end} +0530" ` +
  `value="HKCategoryValueSleepAnalysis${stage}"/>`;

/** A small export with the quirks of real ones: a DTD, escaped names, and two sleep sources. */
export const APPLE_HEALTH_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [
<!-- HealthKit Export Version: 14 -->
<!ELEMENT HealthData (ExportDate,Me,(Record|Correlation|Workout)*)>
<!ATTLIST HealthData
  locale CDATA #REQUIRED
>
]>
<HealthData locale="en_IN">
 <ExportDate value="2026-12-18 09:00:00 +0530"/>
 <Record type="HKQuantityTypeIdentifierStepCount" unit="count" value="120" startDate="2026-12-10 07:30:00 +0530" endDate="2026-12-10 07:31:00 +0530"/>
 <Record type="HKQuantityTypeIdentifierDietaryWater" sourceName="Sam&apos;s &lt;Bottle&gt; > App" unit="mL" value="350.4" startDate="2026-12-10 08:00:00 +0530" endDate="2026-12-10 08:00:00 +0530"/>
 <Record type="HKQuantityTypeIdentifierDietaryWater" sourceName="Bottle" unit="fl_oz_us" value="8" startDate="2026-12-10 09:00:00 +0530" endDate="2026-12-10 09:00:00 +0530">
  <MetadataEntry key="HKWasUserEntered" value="1"/>
 </Record>
 <Correlation type="HKCorrelationTypeIdentifierFood" sourceName="Food App" startDate="2026-12-10 13:00:00 +0530" endDate="2026-12-10 13:00:00 +0530">
  <MetadataEntry key="HKFoodType" value="Dal &amp; rice"/>
  <Record type="HKQuantityTypeIdentifierDietaryEnergyConsumed" unit="Cal" value="510.4" startDate="2026-12-10 13:00:00 +0530"/>
  <Record type="HKQuantityTypeIdentifierDietaryProtein" unit="g" value="18.26" startDate="2026-12-10 13:00:00 +0530"/>
  <Record type="HKQuantityTypeIdentifierDietaryWater" unit="mL" value="100" startDate="2026-12-10 13:00:00 +0530"/>
 </Correlation>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="31.6" durationUnit="min" sourceName="Watch" startDate="2026-12-10 18:00:00 +0530" endDate="2026-12-10 18:32:00 +0530">
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="301.7" unit="Cal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="5.21" unit="km"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="45" durationUnit="min" totalDistance="0" totalDistanceUnit="km" totalEnergyBurned="900" totalEnergyBurnedUnit="kJ" startDate="2026-12-11 07:00:00 +0530" endDate="2026-12-11 07:45:00 +0530"/>
 ${sleep("iPhone", "InBed", "10 22:50:00", "11 07:10:00")}
 ${sleep("Watch", "AsleepCore", "10 23:10:00", "11 02:00:00")}
 ${sleep("Watch", "AsleepDeep", "11 02:00:00", "11 03:00:00")}
 ${sleep("Watch", "Awake", "11 03:00:00", "11 03:10:00")}
 ${sleep("Watch", "AsleepREM", "11 03:10:00", "11 06:55:00")}
 ${sleep("Watch", "AsleepUnspecified", "11 14:00:00", "11 14:40:00")}
</HealthData>`;
