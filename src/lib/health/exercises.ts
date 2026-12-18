export const MUSCLE_GROUPS = [
  "chest",
  "back",
  "shoulders",
  "legs",
  "arms",
  "core",
  "full_body",
  "cardio",
  "mobility",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const MUSCLE_GROUP_LABELS: Record<string, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  legs: "Legs",
  arms: "Arms",
  core: "Core",
  full_body: "Full body",
  cardio: "Cardio",
  mobility: "Mobility",
};

export interface SeededExerciseItem {
  name: string;
  category: "cardio" | "strength" | "flexibility" | "sports" | "other";
  muscleGroup: MuscleGroup;
  equipment: string | null;
}

export const DEFAULT_EXERCISE_LIBRARY: readonly SeededExerciseItem[] = [
  // Chest
  { name: "Barbell Bench Press", category: "strength", muscleGroup: "chest", equipment: "Barbell" },
  { name: "Incline Dumbbell Press", category: "strength", muscleGroup: "chest", equipment: "Dumbbell" },
  { name: "Dumbbell Bench Press", category: "strength", muscleGroup: "chest", equipment: "Dumbbell" },
  { name: "Push-Up", category: "strength", muscleGroup: "chest", equipment: "Bodyweight" },
  { name: "Dumbbell Fly", category: "strength", muscleGroup: "chest", equipment: "Dumbbell" },
  { name: "Cable Crossover", category: "strength", muscleGroup: "chest", equipment: "Cable" },
  { name: "Chest Dip", category: "strength", muscleGroup: "chest", equipment: "Bodyweight" },

  // Back
  { name: "Pull-Up", category: "strength", muscleGroup: "back", equipment: "Bodyweight" },
  { name: "Chin-Up", category: "strength", muscleGroup: "back", equipment: "Bodyweight" },
  { name: "Barbell Row", category: "strength", muscleGroup: "back", equipment: "Barbell" },
  { name: "Dumbbell Row", category: "strength", muscleGroup: "back", equipment: "Dumbbell" },
  { name: "Lat Pulldown", category: "strength", muscleGroup: "back", equipment: "Cable" },
  { name: "Seated Cable Row", category: "strength", muscleGroup: "back", equipment: "Cable" },
  { name: "Deadlift", category: "strength", muscleGroup: "back", equipment: "Barbell" },
  { name: "Face Pull", category: "strength", muscleGroup: "back", equipment: "Cable" },

  // Shoulders
  { name: "Overhead Press", category: "strength", muscleGroup: "shoulders", equipment: "Barbell" },
  { name: "Dumbbell Shoulder Press", category: "strength", muscleGroup: "shoulders", equipment: "Dumbbell" },
  { name: "Lateral Raise", category: "strength", muscleGroup: "shoulders", equipment: "Dumbbell" },
  { name: "Rear Delt Fly", category: "strength", muscleGroup: "shoulders", equipment: "Dumbbell" },
  { name: "Arnold Press", category: "strength", muscleGroup: "shoulders", equipment: "Dumbbell" },

  // Legs
  { name: "Back Squat", category: "strength", muscleGroup: "legs", equipment: "Barbell" },
  { name: "Front Squat", category: "strength", muscleGroup: "legs", equipment: "Barbell" },
  { name: "Goblet Squat", category: "strength", muscleGroup: "legs", equipment: "Dumbbell" },
  { name: "Romanian Deadlift", category: "strength", muscleGroup: "legs", equipment: "Barbell" },
  { name: "Leg Press", category: "strength", muscleGroup: "legs", equipment: "Machine" },
  { name: "Bulgarian Split Squat", category: "strength", muscleGroup: "legs", equipment: "Dumbbell" },
  { name: "Walking Lunge", category: "strength", muscleGroup: "legs", equipment: "Dumbbell" },
  { name: "Leg Curl", category: "strength", muscleGroup: "legs", equipment: "Machine" },
  { name: "Leg Extension", category: "strength", muscleGroup: "legs", equipment: "Machine" },
  { name: "Hip Thrust", category: "strength", muscleGroup: "legs", equipment: "Barbell" },
  { name: "Standing Calf Raise", category: "strength", muscleGroup: "legs", equipment: "Machine" },

  // Arms
  { name: "Barbell Curl", category: "strength", muscleGroup: "arms", equipment: "Barbell" },
  { name: "Dumbbell Curl", category: "strength", muscleGroup: "arms", equipment: "Dumbbell" },
  { name: "Hammer Curl", category: "strength", muscleGroup: "arms", equipment: "Dumbbell" },
  { name: "Tricep Pushdown", category: "strength", muscleGroup: "arms", equipment: "Cable" },
  { name: "Skull Crusher", category: "strength", muscleGroup: "arms", equipment: "Barbell" },
  { name: "Overhead Tricep Extension", category: "strength", muscleGroup: "arms", equipment: "Dumbbell" },
  { name: "Dip", category: "strength", muscleGroup: "arms", equipment: "Bodyweight" },

  // Core
  { name: "Plank", category: "strength", muscleGroup: "core", equipment: "Bodyweight" },
  { name: "Hanging Leg Raise", category: "strength", muscleGroup: "core", equipment: "Bodyweight" },
  { name: "Cable Crunch", category: "strength", muscleGroup: "core", equipment: "Cable" },
  { name: "Russian Twist", category: "strength", muscleGroup: "core", equipment: "Bodyweight" },
  { name: "Ab Wheel Rollout", category: "strength", muscleGroup: "core", equipment: "Ab wheel" },

  // Full body
  { name: "Kettlebell Swing", category: "strength", muscleGroup: "full_body", equipment: "Kettlebell" },
  { name: "Farmer Carry", category: "strength", muscleGroup: "full_body", equipment: "Dumbbell" },
  { name: "Clean and Press", category: "strength", muscleGroup: "full_body", equipment: "Barbell" },
  { name: "Burpee", category: "strength", muscleGroup: "full_body", equipment: "Bodyweight" },

  // Cardio
  { name: "Running", category: "cardio", muscleGroup: "cardio", equipment: null },
  { name: "Cycling", category: "cardio", muscleGroup: "cardio", equipment: "Bike" },
  { name: "Rowing", category: "cardio", muscleGroup: "cardio", equipment: "Rower" },
  { name: "Swimming", category: "cardio", muscleGroup: "cardio", equipment: null },
  { name: "Walking", category: "cardio", muscleGroup: "cardio", equipment: null },
  { name: "Jump Rope", category: "cardio", muscleGroup: "cardio", equipment: "Jump rope" },
  { name: "Stair Climber", category: "cardio", muscleGroup: "cardio", equipment: "Machine" },
  { name: "HIIT Circuit", category: "cardio", muscleGroup: "cardio", equipment: null },

  // Flexibility & Mobility
  { name: "Yoga Flow", category: "flexibility", muscleGroup: "mobility", equipment: "Mat" },
  { name: "Dynamic Stretching", category: "flexibility", muscleGroup: "mobility", equipment: null },
  { name: "Static Stretching", category: "flexibility", muscleGroup: "mobility", equipment: null },
  { name: "Foam Rolling", category: "flexibility", muscleGroup: "mobility", equipment: "Foam roller" },
  { name: "Pilates", category: "flexibility", muscleGroup: "mobility", equipment: "Mat" },

  // Sports
  { name: "Basketball", category: "sports", muscleGroup: "cardio", equipment: null },
  { name: "Soccer", category: "sports", muscleGroup: "cardio", equipment: null },
  { name: "Tennis", category: "sports", muscleGroup: "cardio", equipment: "Racket" },
  { name: "Climbing", category: "sports", muscleGroup: "full_body", equipment: null },
  { name: "Hiking", category: "sports", muscleGroup: "legs", equipment: null },
] as const;
