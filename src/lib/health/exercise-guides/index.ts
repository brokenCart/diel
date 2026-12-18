import { CARDIO_MOBILITY_SPORTS_GUIDES } from "./cardio-mobility-sports";
import { CORE_FULL_GUIDES } from "./core-full";
import { LOWER_BODY_GUIDES } from "./lower-body";
import type { ExerciseGuide, ExercisePhase } from "./types";
import { UPPER_PULL_ARMS_GUIDES } from "./upper-pull-arms";
import { UPPER_PUSH_GUIDES } from "./upper-push";

export type { ExerciseGuide, ExercisePhase };

export const EXERCISE_GUIDES: readonly ExerciseGuide[] = [
  ...UPPER_PUSH_GUIDES,
  ...UPPER_PULL_ARMS_GUIDES,
  ...LOWER_BODY_GUIDES,
  ...CORE_FULL_GUIDES,
  ...CARDIO_MOBILITY_SPORTS_GUIDES,
];

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ");
}

const GUIDE_BY_KEY = new Map<string, ExerciseGuide>();
const GUIDE_BY_SLUG = new Map<string, ExerciseGuide>();

for (const guide of EXERCISE_GUIDES) {
  GUIDE_BY_SLUG.set(guide.slug, guide);
  GUIDE_BY_KEY.set(normalizeKey(guide.name), guide);
  GUIDE_BY_KEY.set(normalizeKey(guide.name).replace(/\s+/g, ""), guide);
}

const ALIAS_TARGETS: Record<string, string> = {
  pushup: "Push-Up",
  "push up": "Push-Up",
  "push ups": "Push-Up",
  pushups: "Push-Up",
  pullup: "Pull-Up",
  "pull up": "Pull-Up",
  "pull ups": "Pull-Up",
  pullups: "Pull-Up",
  chinup: "Chin-Up",
  "chin up": "Chin-Up",
  "chin ups": "Chin-Up",
  chinups: "Chin-Up",
  rdl: "Romanian Deadlift",
  ohp: "Overhead Press",
  "shoulder press": "Dumbbell Shoulder Press",
  "military press": "Overhead Press",
  squat: "Back Squat",
  squats: "Back Squat",
  "barbell squat": "Back Squat",
  "barbell back squat": "Back Squat",
  bench: "Barbell Bench Press",
  "bench press": "Barbell Bench Press",
  "flat bench": "Barbell Bench Press",
  "incline press": "Incline Dumbbell Press",
  "incline bench": "Incline Dumbbell Press",
  "db bench": "Dumbbell Bench Press",
  "bicep curl": "Dumbbell Curl",
  "bicep curls": "Dumbbell Curl",
  "biceps curl": "Dumbbell Curl",
  curl: "Barbell Curl",
  curls: "Dumbbell Curl",
  "tricep dip": "Dip",
  "tricep dips": "Dip",
  "triceps dip": "Dip",
  dips: "Dip",
  "triceps pushdown": "Tricep Pushdown",
  "rope pushdown": "Tricep Pushdown",
  "cable pushdown": "Tricep Pushdown",
  "skull crushers": "Skull Crusher",
  "ez bar curl": "Barbell Curl",
  "bent over row": "Barbell Row",
  "cable row": "Seated Cable Row",
  "pulldown": "Lat Pulldown",
  "lat pull down": "Lat Pulldown",
  lunge: "Walking Lunge",
  lunges: "Walking Lunge",
  "split squat": "Bulgarian Split Squat",
  "calf raise": "Standing Calf Raise",
  "calf raises": "Standing Calf Raise",
  deadlifts: "Deadlift",
  planks: "Plank",
  "leg raise": "Hanging Leg Raise",
  "ab wheel": "Ab Wheel Rollout",
  "kb swing": "Kettlebell Swing",
  "farmers walk": "Farmer Carry",
  "farmers carry": "Farmer Carry",
  burpees: "Burpee",
  run: "Running",
  jog: "Running",
  jogging: "Running",
  cycle: "Cycling",
  biking: "Cycling",
  spin: "Cycling",
  row: "Rowing",
  erg: "Rowing",
  swim: "Swimming",
  walk: "Walking",
  skipping: "Jump Rope",
  hiit: "HIIT Circuit",
  "jumping jacks": "HIIT Circuit",
  yoga: "Yoga Flow",
  stretch: "Static Stretching",
  stretching: "Dynamic Stretching",
  "foam roll": "Foam Rolling",
  hike: "Hiking",
  climb: "Climbing",
  bouldering: "Climbing",
};

const KEYWORD_TARGETS: readonly (readonly [string, string])[] = [
  ["bench", "Barbell Bench Press"],
  ["incline", "Incline Dumbbell Press"],
  ["push up", "Push-Up"],
  ["fly", "Dumbbell Fly"],
  ["crossover", "Cable Crossover"],
  ["dip", "Dip"],
  ["overhead press", "Overhead Press"],
  ["shoulder press", "Dumbbell Shoulder Press"],
  ["lateral raise", "Lateral Raise"],
  ["rear delt", "Rear Delt Fly"],
  ["pull up", "Pull-Up"],
  ["chin up", "Chin-Up"],
  ["pulldown", "Lat Pulldown"],
  ["row", "Barbell Row"],
  ["romanian", "Romanian Deadlift"],
  ["deadlift", "Deadlift"],
  ["face pull", "Face Pull"],
  ["hammer curl", "Hammer Curl"],
  ["curl", "Dumbbell Curl"],
  ["skull crusher", "Skull Crusher"],
  ["pushdown", "Tricep Pushdown"],
  ["tricep", "Overhead Tricep Extension"],
  ["front squat", "Front Squat"],
  ["goblet", "Goblet Squat"],
  ["split squat", "Bulgarian Split Squat"],
  ["squat", "Back Squat"],
  ["leg press", "Leg Press"],
  ["lunge", "Walking Lunge"],
  ["leg curl", "Leg Curl"],
  ["leg extension", "Leg Extension"],
  ["hip thrust", "Hip Thrust"],
  ["calf", "Standing Calf Raise"],
  ["plank", "Plank"],
  ["leg raise", "Hanging Leg Raise"],
  ["crunch", "Cable Crunch"],
  ["twist", "Russian Twist"],
  ["rollout", "Ab Wheel Rollout"],
  ["swing", "Kettlebell Swing"],
  ["carry", "Farmer Carry"],
  ["clean", "Clean and Press"],
  ["burpee", "Burpee"],
  ["run", "Running"],
  ["cycl", "Cycling"],
  ["bike", "Cycling"],
  ["swim", "Swimming"],
  ["walk", "Walking"],
  ["rope", "Jump Rope"],
  ["stair", "Stair Climber"],
  ["hiit", "HIIT Circuit"],
  ["yoga", "Yoga Flow"],
  ["foam", "Foam Rolling"],
  ["pilates", "Pilates"],
  ["stretch", "Dynamic Stretching"],
  ["basketball", "Basketball"],
  ["soccer", "Soccer"],
  ["football", "Soccer"],
  ["tennis", "Tennis"],
  ["climb", "Climbing"],
  ["hik", "Hiking"],
];

const MUSCLE_GROUP_FALLBACK: Record<string, string> = {
  chest: "Push-Up",
  back: "Barbell Row",
  shoulders: "Overhead Press",
  legs: "Back Squat",
  arms: "Dumbbell Curl",
  core: "Plank",
  full_body: "Burpee",
  cardio: "Running",
  mobility: "Yoga Flow",
};

const CATEGORY_FALLBACK: Record<string, string> = {
  strength: "Back Squat",
  cardio: "Running",
  flexibility: "Yoga Flow",
  sports: "Running",
  other: "Plank",
};

export function findExerciseGuide(nameOrSlug: string): ExerciseGuide | null {
  const key = normalizeKey(nameOrSlug);
  if (!key) return null;

  const bySlug = GUIDE_BY_SLUG.get(nameOrSlug.trim().toLowerCase());
  if (bySlug) return bySlug;

  const direct = GUIDE_BY_KEY.get(key) ?? GUIDE_BY_KEY.get(key.replace(/\s+/g, ""));
  if (direct) return direct;

  const aliasTarget =
    ALIAS_TARGETS[key] ?? ALIAS_TARGETS[key.replace(/\s+/g, "")];
  if (aliasTarget) {
    return GUIDE_BY_KEY.get(normalizeKey(aliasTarget)) ?? null;
  }

  return null;
}

export interface ResolvedExerciseGuide {
  guide: ExerciseGuide;
  isFallback: boolean;
}

export function resolveExerciseGuide(
  name: string,
  fallback?: { muscleGroup?: string | null; category?: string | null }
): ResolvedExerciseGuide | null {
  const trimmed = name.trim();
  if (!trimmed) return null;

  const exact = findExerciseGuide(trimmed);
  if (exact) {
    return { guide: exact, isFallback: false };
  }

  const key = normalizeKey(trimmed);
  for (const [needle, target] of KEYWORD_TARGETS) {
    if (key.includes(needle)) {
      const guide = findExerciseGuide(target);
      if (guide) return { guide, isFallback: true };
    }
  }

  const muscleTarget = fallback?.muscleGroup
    ? MUSCLE_GROUP_FALLBACK[fallback.muscleGroup]
    : undefined;
  if (muscleTarget) {
    const guide = findExerciseGuide(muscleTarget);
    if (guide) return { guide, isFallback: true };
  }

  const categoryTarget = fallback?.category
    ? CATEGORY_FALLBACK[fallback.category]
    : undefined;
  if (categoryTarget) {
    const guide = findExerciseGuide(categoryTarget);
    if (guide) return { guide, isFallback: true };
  }

  return null;
}

export function getPhaseAt(guide: ExerciseGuide, t: number): ExercisePhase {
  const norm = ((t % 1) + 1) % 1;
  let active = guide.phases[0];
  for (const phase of guide.phases) {
    if (norm >= phase.start) {
      active = phase;
    }
  }
  return active;
}
