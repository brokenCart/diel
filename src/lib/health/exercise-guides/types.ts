import type { MuscleGroup, SeededExerciseItem } from "@/lib/health/exercises";
import type { LimbRig, MuscleZone } from "@/lib/health/exercise-kinematics";

export interface ExercisePhase {
  label: string;
  cue: string;
  /** Normalized loop start in [0, 1). */
  start: number;
  /** Key moment in [0, 1) when selecting this phase pill. */
  focusAt: number;
}

export interface ExerciseGuide {
  name: string;
  slug: string;
  category: SeededExerciseItem["category"];
  muscleGroup: MuscleGroup;
  equipment: string | null;
  highlightZones: readonly MuscleZone[];
  targetMuscles: readonly string[];
  cycleMs: number;
  previewAt: number;
  phases: readonly ExercisePhase[];
  steps: readonly [string, string, string];
  mistakes: readonly string[];
  sample: (t: number) => LimbRig;
}
