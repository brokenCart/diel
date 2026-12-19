import { classifyActivity } from "./activities";
import { clampExternalId } from "./ids";
import { buildSleepRecords, type SleepSegment, type SleepStage } from "./sleep-sessions";
import type { ImportRecord, ParserOutput } from "./types";
import { convert, mealTypeAt, minutesBetween, parseInstant, plus, roundOrNull } from "./values";
import { XmlReader, type XmlAttributes } from "./xml";

const QUANTITY = "HKQuantityTypeIdentifier";
const WATER_TYPE = `${QUANTITY}DietaryWater`;
const SLEEP_TYPE = "HKCategoryTypeIdentifierSleepAnalysis";
const FOOD_TYPE = "HKCorrelationTypeIdentifierFood";

const SLEEP_STAGES: Record<string, SleepStage> = {
  InBed: "in_bed",
  Asleep: "asleep",
  AsleepUnspecified: "asleep",
  AsleepCore: "light",
  AsleepDeep: "deep",
  AsleepREM: "rem",
  Awake: "awake",
};

const NUTRIENTS: Record<string, "proteinG" | "carbsG" | "fatG" | "fiberG"> = {
  [`${QUANTITY}DietaryProtein`]: "proteinG",
  [`${QUANTITY}DietaryCarbohydrates`]: "carbsG",
  [`${QUANTITY}DietaryFatTotal`]: "fatG",
  [`${QUANTITY}DietaryFiber`]: "fiberG",
};

interface OpenWorkout {
  attributes: XmlAttributes;
  kcal: number | null;
  meters: number | null;
}

interface OpenMeal {
  attributes: XmlAttributes;
  name: string | null;
  kcal: number | null;
  nutrients: Record<"proteinG" | "carbsG" | "fatG" | "fiberG", number>;
}

/** Reads water, meals, workouts, and sleep from an Apple Health export.xml. */
export class AppleHealthParser {
  private readonly records: ImportRecord[] = [];
  private readonly sleep: SleepSegment[] = [];
  private workout: OpenWorkout | null = null;
  private meal: OpenMeal | null = null;
  private recognized = false;
  private readonly reader = new XmlReader({
    open: (name, attributes) => this.open(name, attributes),
    close: (name) => this.close(name),
  });

  constructor(private readonly timezone: string) {}

  write(chunk: string): void {
    this.reader.write(chunk);
  }

  finish(): ParserOutput | null {
    if (!this.recognized) return null;
    return {
      source: "apple_health",
      records: [...this.records, ...buildSleepRecords(this.sleep, this.timezone)],
      issues: [],
    };
  }

  private open(name: string, attributes: () => XmlAttributes): void {
    switch (name) {
      case "HealthData":
        this.recognized = true;
        return;
      case "Record":
        this.readRecord(attributes());
        return;
      case "Workout":
        this.workout = { attributes: attributes(), kcal: null, meters: null };
        return;
      case "WorkoutStatistics":
        if (this.workout) this.readStatistics(this.workout, attributes());
        return;
      case "Correlation": {
        const values = attributes();
        if (values.type !== FOOD_TYPE) return;
        this.meal = {
          attributes: values,
          name: null,
          kcal: null,
          nutrients: { proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
        };
        return;
      }
      case "MetadataEntry":
        if (this.meal) {
          const { key, value } = attributes();
          if (key === "HKFoodType" && value) this.meal.name = value;
        }
    }
  }

  private close(name: string): void {
    if (name === "Workout" && this.workout) {
      this.addWorkout(this.workout);
      this.workout = null;
    } else if (name === "Correlation" && this.meal) {
      this.addMeal(this.meal);
      this.meal = null;
    }
  }

  private readRecord(record: XmlAttributes): void {
    if (this.meal) {
      // Records inside a meal are repeated at the top level, so water here is not counted.
      const nutrient = NUTRIENTS[record.type];
      if (nutrient) {
        this.meal.nutrients[nutrient] += convert("mass", record.value, record.unit) ?? 0;
      } else if (record.type === `${QUANTITY}DietaryEnergyConsumed`) {
        this.meal.kcal = plus(this.meal.kcal, convert("energy", record.value, record.unit));
      }
      return;
    }
    if (record.type === WATER_TYPE) this.addWater(record);
    else if (record.type === SLEEP_TYPE) this.addSleep(record);
  }

  private addWater(record: XmlAttributes): void {
    const ml = convert("volume", record.value, record.unit);
    const time = parseInstant(record.startDate);
    if (ml === null || Number.isNaN(time) || Math.round(ml) < 1) return;
    const loggedAt = new Date(time).toISOString();
    this.records.push({
      domain: "water",
      externalId: `water:${loggedAt}:${Math.round(ml)}`,
      data: { amountMl: Math.round(ml), beverageType: "water", loggedAt },
    });
  }

  private addSleep(record: XmlAttributes): void {
    const stage = SLEEP_STAGES[record.value?.replace("HKCategoryValueSleepAnalysis", "")];
    const start = parseInstant(record.startDate);
    const end = parseInstant(record.endDate);
    if (!stage || Number.isNaN(start) || Number.isNaN(end)) return;
    this.sleep.push({ source: record.sourceName ?? "", start, end, stage });
  }

  /** Newer exports list totals as child elements instead of attributes. */
  private readStatistics(workout: OpenWorkout, statistic: XmlAttributes): void {
    const type = statistic.type ?? "";
    if (type === `${QUANTITY}ActiveEnergyBurned`) {
      workout.kcal = plus(workout.kcal, convert("energy", statistic.sum, statistic.unit));
    } else if (type.startsWith(`${QUANTITY}Distance`)) {
      workout.meters = plus(workout.meters, convert("distance", statistic.sum, statistic.unit));
    }
  }

  private addWorkout({ attributes, kcal, meters }: OpenWorkout): void {
    const start = parseInstant(attributes.startDate);
    const end = parseInstant(attributes.endDate);
    if (Number.isNaN(start)) return;
    const rawDuration = convert("duration", attributes.duration, attributes.durationUnit);
    const minutes =
      rawDuration !== null && rawDuration > 0 ? rawDuration : minutesBetween(start, end);
    const type = (attributes.workoutActivityType ?? "").replace("HKWorkoutActivityType", "");
    const startedAt = new Date(start).toISOString();
    this.records.push({
      domain: "exercise",
      externalId: clampExternalId(`workout:${type}:${startedAt}`),
      data: {
        ...classifyActivity(type === "Other" ? "Workout" : type),
        durationMinutes: Math.round(minutes),
        caloriesBurned: roundOrNull(
          kcal ?? convert("energy", attributes.totalEnergyBurned, attributes.totalEnergyBurnedUnit)
        ),
        // Workouts without a route report a distance of 0.
        distanceMeters:
          roundOrNull(
            meters ?? convert("distance", attributes.totalDistance, attributes.totalDistanceUnit)
          ) || null,
        startedAt,
        endedAt: Number.isNaN(end) ? null : new Date(end).toISOString(),
      },
    });
  }

  private addMeal({ attributes, name, kcal, nutrients }: OpenMeal): void {
    const time = parseInstant(attributes.startDate);
    if (Number.isNaN(time)) return;
    const loggedAt = new Date(time).toISOString();
    const title = (name ?? attributes.sourceName ?? "Meal").trim().slice(0, 120) || "Meal";
    this.records.push({
      domain: "food",
      externalId: `food:${loggedAt}:${title.slice(0, 80)}`,
      data: {
        name: title,
        mealType: mealTypeAt(time, this.timezone),
        calories: Math.round(kcal ?? 0),
        proteinG: roundOrNull(nutrients.proteinG, 1) ?? 0,
        carbsG: roundOrNull(nutrients.carbsG, 1) ?? 0,
        fatG: roundOrNull(nutrients.fatG, 1) ?? 0,
        fiberG: roundOrNull(nutrients.fiberG, 1) ?? 0,
        loggedAt,
      },
    });
  }
}
