import {
  buildFrontPose,
  buildSidePose,
  CENTER_X,
  FLOOR_Y,
  pointFrom,
  sampleTimeline,
} from "@/lib/health/exercise-kinematics";
import type { ExerciseGuide } from "./types";

export const CORE_FULL_GUIDES: readonly ExerciseGuide[] = [
  {
    name: "Plank",
    slug: "plank",
    category: "strength",
    muscleGroup: "core",
    equipment: "Bodyweight",
    highlightZones: ["core", "shoulders"],
    targetMuscles: ["Transverse abdominis", "Rectus abdominis", "Glutes"],
    cycleMs: 3000,
    previewAt: 0.3,
    phases: [
      {
        label: "Align",
        cue: "Stack elbows directly under shoulders on the mat",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Brace",
        cue: "Squeeze glutes and pull ribs down toward pelvis",
        start: 0.3,
        focusAt: 0.5,
      },
      {
        label: "Breathe",
        cue: "Hold a straight line from ears to ankles",
        start: 0.65,
        focusAt: 0.8,
      },
    ],
    steps: [
      "Place forearms flat with elbows directly beneath your shoulders.",
      "Tuck your toes, squeeze glutes, and brace your midsection like bracing for impact.",
      "Hold steady breaths without letting your hips drop or pike upward.",
    ],
    mistakes: [
      "Letting the lower back sag toward the floor",
      "Pushing hips high into a pike",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipY: 134, pulse: 0.2 },
          { at: 0.5, hipY: 132.5, pulse: 1 },
          { at: 0.95, hipY: 134, pulse: 0.2 },
        ],
        t
      );
      return buildSidePose({
        hip: [109, f.hipY],
        torsoAngleDeg: -3,
        facing: 1,
        headTiltDeg: 10,
        nearHand: [164, FLOOR_Y - 3],
        nearFoot: [60, FLOOR_Y - 10],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 85,
        equipment: [{ kind: "mat", x1: 48, x2: 184 }],
        guide: { kind: "line", from: [60, 142], to: [162, 120] },
        pulse: f.pulse,
      });
    },
  },
  {
    name: "Hanging Leg Raise",
    slug: "hanging-leg-raise",
    category: "strength",
    muscleGroup: "core",
    equipment: "Bodyweight",
    highlightZones: ["core"],
    targetMuscles: ["Lower rectus abdominis", "Hip flexors", "Obliques"],
    cycleMs: 2700,
    previewAt: 0.48,
    phases: [
      {
        label: "Hang",
        cue: "Hang steady with active shoulders and no swing",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Raise",
        cue: "Curl pelvis slightly and lift legs to horizontal",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Lower slowly to stop body sway at the bottom",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Grip the overhead bar shoulder-width and stabilize your shoulders.",
      "Raise straight legs smoothly until thighs pass horizontal while curling your pelvis.",
      "Lower under control without swinging behind vertical.",
    ],
    mistakes: [
      "Using leg swing momentum to throw feet upward",
      "Arching the lower back during the descent",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, fx: 115, fy: 151, fdeg: 20 },
          { at: 0.48, fx: 160, fy: 99, fdeg: -80 },
          { at: 0.58, fx: 160, fy: 99, fdeg: -80 },
          { at: 0.9, fx: 115, fy: 151, fdeg: 20 },
        ],
        t
      );
      return buildSidePose({
        hip: [112, 100],
        torsoAngleDeg: -90,
        facing: 1,
        nearHand: [114, 24],
        nearFoot: [f.fx, f.fy],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: f.fdeg,
        equipment: [{ kind: "pullupBar", y: 24, x1: 86, x2: 150, uprights: true }],
      });
    },
  },
  {
    name: "Cable Crunch",
    slug: "cable-crunch",
    category: "strength",
    muscleGroup: "core",
    equipment: "Cable",
    highlightZones: ["core"],
    targetMuscles: ["Rectus abdominis", "Obliques"],
    cycleMs: 2600,
    previewAt: 0.48,
    phases: [
      {
        label: "Anchor",
        cue: "Hold rope beside temples with hips stacked over knees",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Flex",
        cue: "Curl ribs down toward pelvis while hips stay still",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Return",
        cue: "Unfurl upper spine slowly without sitting back on heels",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Kneel in front of a high rope pulley and hold the ends beside your head.",
      "Keep hips fixed over knees and flex your torso downward, bringing elbows toward thighs.",
      "Return smoothly until your spine is neutral without losing abdominal tension.",
    ],
    mistakes: [
      "Sitting hips back toward heels instead of flexing the spine",
      "Pulling down with your arms and shoulders",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, torso: -82, hx: 126, hy: 72 },
          { at: 0.48, torso: -22, hx: 146, hy: 118 },
          { at: 0.58, torso: -22, hx: 146, hy: 118 },
          { at: 0.9, torso: -82, hx: 126, hy: 72 },
        ],
        t
      );
      return buildSidePose({
        hip: [104, 120],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: 18,
        nearHand: [f.hx, f.hy],
        nearFoot: [82, FLOOR_Y - 6],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 170,
        equipment: (rig) => [
          { kind: "mat", x1: 68, x2: 146 },
          {
            kind: "cable",
            anchor: [186, 22],
            handleL: rig.handR,
            towerX: 190,
          },
        ],
      });
    },
  },
  {
    name: "Russian Twist",
    slug: "russian-twist",
    category: "strength",
    muscleGroup: "core",
    equipment: "Bodyweight",
    highlightZones: ["core"],
    targetMuscles: ["Obliques", "Rectus abdominis", "Hip flexors"],
    cycleMs: 2400,
    previewAt: 0.25,
    phases: [
      {
        label: "Twist right",
        cue: "Rotate ribcage and shoulders as one unit",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Center",
        cue: "Keep chest lifted and heels light on mat",
        start: 0.4,
        focusAt: 0.5,
      },
      {
        label: "Twist left",
        cue: "Rotate smoothly to opposite hip without rounding",
        start: 0.6,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Sit in a balanced V-lean with knees bent and spine long.",
      "Rotate your torso smoothly from side to side, leading with your ribs.",
      "Keep hips steady and eyes following your hands through each rotation.",
    ],
    mistakes: [
      "Moving only the arms side-to-side while shoulders stay square",
      "Collapsing the lower back into a slump",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, shift: 0, torso: -90 },
          { at: 0.25, shift: 20, torso: -80 },
          { at: 0.5, shift: 0, torso: -90 },
          { at: 0.75, shift: -20, torso: -100 },
        ],
        t
      );
      return buildFrontPose({
        pelvis: [CENTER_X, 132],
        torsoAngleDeg: f.torso,
        torsoLen: 30,
        thighLen: 13,
        shinLen: 22,
        headOffset: [f.shift * 0.15, 2],
        handL: [CENTER_X + f.shift - 6, 118],
        handR: [CENTER_X + f.shift + 6, 118],
        footL: [110, FLOOR_Y - 6],
        footR: [130, FLOOR_Y - 6],
        armPoleL: [CENTER_X - 44, 126],
        armPoleR: [CENTER_X + 44, 126],
        legPoleL: [CENTER_X - 14, 134],
        legPoleR: [CENTER_X + 14, 134],
        equipment: [{ kind: "mat", x1: 60, x2: 180 }],
      });
    },
  },
  {
    name: "Ab Wheel Rollout",
    slug: "ab-wheel-rollout",
    category: "strength",
    muscleGroup: "core",
    equipment: "Ab wheel",
    highlightZones: ["core", "shoulders", "back"],
    targetMuscles: ["Rectus abdominis", "Transverse abdominis", "Lats"],
    cycleMs: 2900,
    previewAt: 0.48,
    phases: [
      {
        label: "Brace",
        cue: "Tuck pelvis slightly under and lock arms straight",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Roll out",
        cue: "Extend hips and wheel forward together under control",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Pull back",
        cue: "Press lats and abs downward to return to knees",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Kneel on a mat with hands gripping the wheel handles directly beneath shoulders.",
      "Tuck your tailbone slightly and roll forward with straight arms as far as control allows.",
      "Engage lats and abs to pull the wheel smoothly back beneath your shoulders.",
    ],
    mistakes: [
      "Letting the lower back arch and drop toward the floor",
      "Bending elbows to pull back instead of bracing core",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 86, hipY: 124, torso: -24, wheelX: 122, fx: 60, rot: 0 },
          { at: 0.48, hipX: 108, hipY: 132, torso: -8, wheelX: 178, fx: 62, rot: 220 },
          { at: 0.58, hipX: 108, hipY: 132, torso: -8, wheelX: 178, fx: 62, rot: 220 },
          { at: 0.9, hipX: 86, hipY: 124, torso: -24, wheelX: 122, fx: 60, rot: 0 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: 10,
        nearHand: [f.wheelX, FLOOR_Y - 7],
        nearFoot: [f.fx, FLOOR_Y - 5],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 170,
        equipment: (rig) => [
          { kind: "mat", x1: 54, x2: 192 },
          { kind: "abWheel", center: rig.handR, rotationDeg: f.rot },
        ],
      });
    },
  },
  {
    name: "Kettlebell Swing",
    slug: "kettlebell-swing",
    category: "strength",
    muscleGroup: "full_body",
    equipment: "Kettlebell",
    highlightZones: ["glutes", "hamstrings", "core"],
    targetMuscles: ["Glutes", "Hamstrings", "Core", "Shoulders"],
    cycleMs: 2200,
    previewAt: 0.48,
    phases: [
      {
        label: "Hinge",
        cue: "Pack bell high between hips with flat back",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Snap",
        cue: "Drive hips forcefully upright to float bell to chest level",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Catch",
        cue: "Wait until arms touch ribs before hinging hips back",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Hinge back at the hips with soft knees and swing the bell high between your thighs.",
      "Snap hips tall and squeeze glutes and abs to float the kettlebell to chest height.",
      "Let arms fall straight down before hinging back seamlessly into the next rep.",
    ],
    mistakes: [
      "Squatting straight down instead of hinging at the hips",
      "Lifting the bell with shoulder muscles rather than hip drive",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 100, hipY: 108, torso: -24, armDeg: 122, kbDeg: 35 },
          { at: 0.25, hipX: 109, hipY: 104, torso: -57, armDeg: 55, kbDeg: -20 },
          { at: 0.48, hipX: 118, hipY: 101, torso: -90, armDeg: 7, kbDeg: -75 },
          { at: 0.56, hipX: 118, hipY: 101, torso: -90, armDeg: 7, kbDeg: -75 },
          { at: 0.9, hipX: 100, hipY: 108, torso: -24, armDeg: 122, kbDeg: 35 },
        ],
        t
      );
      const shoulder = pointFrom([f.hipX, f.hipY], f.torso, 38);
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: f.torso > -55 ? 16 : 0,
        nearHand: pointFrom(shoulder, f.armDeg, 38),
        nearFoot: [120, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          { kind: "kettlebell", center: rig.handR, angleDeg: f.kbDeg },
        ],
        guide: { kind: "arc", path: "M 108 122 Q 146 112 156 68" },
      });
    },
  },
  {
    name: "Farmer Carry",
    slug: "farmer-carry",
    category: "strength",
    muscleGroup: "full_body",
    equipment: "Dumbbell",
    highlightZones: ["core", "shoulders", "quads"],
    targetMuscles: ["Forearms", "Traps", "Core", "Glutes"],
    cycleMs: 1800,
    previewAt: 0.25,
    phases: [
      {
        label: "Brace",
        cue: "Pack shoulders down and stack ribs over hips",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Stride",
        cue: "Take short, smooth steps without swaying sideways",
        start: 0.3,
        focusAt: 0.5,
      },
    ],
    steps: [
      "Stand tall holding heavy dumbbells firmly at your sides.",
      "Brace your core, pull shoulder blades slightly back, and gaze straight ahead.",
      "Walk with controlled, even steps while keeping weights steady off your legs.",
    ],
    mistakes: [
      "Leaning torso side to side with each step",
      "Letting shoulders round forward",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipY: 101, nfX: 132, nfY: 151, ffX: 104, ffY: 150 },
          { at: 0.25, hipY: 100, nfX: 118, nfY: 152, ffX: 122, ffY: 146 },
          { at: 0.5, hipY: 101, nfX: 104, nfY: 150, ffX: 132, ffY: 151 },
          { at: 0.75, hipY: 100, nfX: 122, nfY: 146, ffX: 118, ffY: 152 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, f.hipY],
        torsoAngleDeg: -88,
        facing: 1,
        nearHand: [122, f.hipY + 2],
        nearFoot: [f.nfX, f.nfY],
        farFoot: [f.ffX, f.ffY],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "dumbbells",
            right: rig.handR,
            angleR: 90,
            size: "md",
          },
        ],
      });
    },
  },
  {
    name: "Clean and Press",
    slug: "clean-and-press",
    category: "strength",
    muscleGroup: "full_body",
    equipment: "Barbell",
    highlightZones: ["full", "shoulders", "glutes"],
    targetMuscles: ["Full body", "Glutes", "Shoulders", "Upper back"],
    cycleMs: 3200,
    previewAt: 0.45,
    phases: [
      {
        label: "Pull",
        cue: "Drive through legs to bring bar up from shins",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Front rack",
        cue: "Punch elbows forward cleanly to catch on shoulders",
        start: 0.25,
        focusAt: 0.42,
      },
      {
        label: "Press",
        cue: "Brace abs and press barbell straight overhead",
        start: 0.55,
        focusAt: 0.72,
      },
    ],
    steps: [
      "Pull the barbell smoothly off the floor by extending knees and hips together.",
      "Whip elbows forward under the bar to catch cleanly across your front shoulders.",
      "Brace your core and press overhead to full lockout, then reverse under control.",
    ],
    mistakes: [
      "Curling the bar up instead of driving with hips",
      "Arching lower back during the overhead press",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 102, hipY: 118, torso: -36, hx: 128, hy: 134, headTilt: 15 },
          { at: 0.35, hipX: 116, hipY: 101, torso: -92, hx: 130, hy: 61, headTilt: -12 },
          { at: 0.5, hipX: 117, hipY: 101, torso: -94, hx: 132, hy: 44, headTilt: -14 },
          { at: 0.68, hipX: 118, hipY: 101, torso: -88, hx: 121, hy: 25, headTilt: 0 },
          { at: 0.84, hipX: 116, hipY: 101, torso: -92, hx: 130, hy: 61, headTilt: -12 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: f.headTilt,
        nearHand: [f.hx, f.hy],
        nearFoot: [120, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "barbell",
            mode: "side",
            left: rig.handR,
            right: rig.handR,
            plateRadius: 10,
          },
        ],
      });
    },
  },
  {
    name: "Burpee",
    slug: "burpee",
    category: "strength",
    muscleGroup: "full_body",
    equipment: "Bodyweight",
    highlightZones: ["full", "core", "quads"],
    targetMuscles: ["Quads", "Chest", "Shoulders", "Core"],
    cycleMs: 2800,
    previewAt: 0.45,
    phases: [
      {
        label: "Squat down",
        cue: "Drop hips and plant hands shoulder-width on mat",
        start: 0,
        focusAt: 0.18,
      },
      {
        label: "Plank",
        cue: "Hop feet back into a braced high plank",
        start: 0.3,
        focusAt: 0.45,
      },
      {
        label: "Jump",
        cue: "Snap feet under hips and reach smoothly overhead",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Squat down and place both palms firmly on the floor in front of your feet.",
      "Jump or step feet back into a tight plank without letting your hips sag.",
      "Snap feet back outside your hands and finish with an upright jump.",
    ],
    mistakes: [
      "Sagging hips when kicking into plank",
      "Landing heavy on straight knees after the jump",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 118, hipY: 101, torso: -90, armDeg: 86, reach: 36, fx: 120, fy: 151, fdeg: 8 },
          { at: 0.18, hipX: 108, hipY: 130, torso: -35, armDeg: 90, reach: 39, fx: 118, fy: 151, fdeg: 8 },
          { at: 0.39, hipX: 110, hipY: 126, torso: -16, armDeg: 80, reach: 34, fx: 64, fy: 144, fdeg: 85 },
          { at: 0.56, hipX: 110, hipY: 128, torso: -42, armDeg: 90, reach: 39, fx: 118, fy: 151, fdeg: 8 },
          { at: 0.78, hipX: 118, hipY: 88, torso: -90, armDeg: -30, reach: 37, fx: 120, fy: 136, fdeg: 20 },
        ],
        t
      );
      const shoulder = pointFrom([f.hipX, f.hipY], f.torso, 38);
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: pointFrom(shoulder, f.armDeg, f.reach),
        nearFoot: [f.fx, f.fy],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: f.fdeg,
        equipment: [{ kind: "mat", x1: 50, x2: 184 }],
      });
    },
  },
];
