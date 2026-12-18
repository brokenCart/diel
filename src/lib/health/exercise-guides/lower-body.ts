import {
  buildSidePose,
  FLOOR_Y,
  pointFrom,
  sampleTimeline,
} from "@/lib/health/exercise-kinematics";
import type { ExerciseGuide } from "./types";

export const LOWER_BODY_GUIDES: readonly ExerciseGuide[] = [
  {
    name: "Back Squat",
    slug: "back-squat",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Barbell",
    highlightZones: ["quads", "glutes", "core"],
    targetMuscles: ["Quadriceps", "Glutes", "Adductors", "Core"],
    cycleMs: 2900,
    previewAt: 0.48,
    phases: [
      {
        label: "Brace",
        cue: "Bar rested across upper traps, ribcage stacked over pelvis",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Descend",
        cue: "Sit hips back and down as knees track over toes",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Drive up",
        cue: "Push floor through mid-foot and keep chest proud",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Rest the barbell across your upper back, brace your core, and set feet shoulder-width.",
      "Unlock hips and knees together until thighs reach parallel or slightly below.",
      "Drive evenly through full feet back to upright lockout.",
    ],
    mistakes: [
      "Letting knees collapse inward on the ascent",
      "Heels lifting off the floor at the bottom",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 112, hipY: 101, torso: -88 },
          { at: 0.48, hipX: 96, hipY: 129, torso: -62 },
          { at: 0.58, hipX: 96, hipY: 129, torso: -62 },
          { at: 0.9, hipX: 112, hipY: 101, torso: -88 },
        ],
        t
      );
      const shoulder = pointFrom([f.hipX, f.hipY], f.torso, 38);
      const barPos: [number, number] = [shoulder[0] - 4, shoulder[1] - 1];
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: f.torso > -75 ? 10 : 0,
        nearHand: barPos,
        nearFoot: [120, FLOOR_Y - 2],
        armBend: -1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "barbell",
            mode: "side",
            left: rig.handR,
            right: rig.handR,
            plateRadius: 11,
          },
        ],
        guide: { kind: "line", from: [114, 54], to: [114, 96] },
      });
    },
  },
  {
    name: "Front Squat",
    slug: "front-squat",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Barbell",
    highlightZones: ["quads", "core", "glutes"],
    targetMuscles: ["Quadriceps", "Upper back", "Core"],
    cycleMs: 2900,
    previewAt: 0.48,
    phases: [
      {
        label: "Front rack",
        cue: "Bar across front shoulders with elbows pointed high",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Descend",
        cue: "Keep torso upright as knees travel forward",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Stand",
        cue: "Lead out of the hole with high elbows",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Support the bar across your front deltoids with fingertips under the bar and elbows high.",
      "Squat straight down between your heels while keeping your chest vertical.",
      "Drive upward smoothly without letting your elbows dip toward the floor.",
    ],
    mistakes: [
      "Dropping elbows and pitching the torso forward",
      "Collapsing the upper back out of the bottom",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 114, hipY: 101, torso: -90 },
          { at: 0.48, hipX: 104, hipY: 129, torso: -76 },
          { at: 0.58, hipX: 104, hipY: 129, torso: -76 },
          { at: 0.9, hipX: 114, hipY: 101, torso: -90 },
        ],
        t
      );
      const shoulder = pointFrom([f.hipX, f.hipY], f.torso, 38);
      const handPos: [number, number] = [shoulder[0] + 5, shoulder[1] - 2];
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: handPos,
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
    name: "Goblet Squat",
    slug: "goblet-squat",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Dumbbell",
    highlightZones: ["quads", "glutes", "core"],
    targetMuscles: ["Quadriceps", "Glutes", "Core"],
    cycleMs: 2600,
    previewAt: 0.48,
    phases: [
      {
        label: "Hold",
        cue: "Cup dumbbell tightly against upper chest",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Sit deep",
        cue: "Lower torso tall with elbows tracking inside knees",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Stand",
        cue: "Drive through heels and stand tall",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Hold one end of a dumbbell vertically against your chest with elbows tucked down.",
      "Sit straight down between your knees while keeping your chest upright.",
      "Press through mid-foot to stand back up smoothly.",
    ],
    mistakes: [
      "Holding the weight out away from the chest",
      "Rounding the lower back at full depth",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 114, hipY: 101, torso: -90 },
          { at: 0.48, hipX: 102, hipY: 130, torso: -76 },
          { at: 0.58, hipX: 102, hipY: 130, torso: -76 },
          { at: 0.9, hipX: 114, hipY: 101, torso: -90 },
        ],
        t
      );
      const chest = pointFrom([f.hipX, f.hipY], f.torso, 29);
      const bellPos: [number, number] = [chest[0] + 13, chest[1] + 2];
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: bellPos,
        nearFoot: [120, FLOOR_Y - 2],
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
    name: "Romanian Deadlift",
    slug: "romanian-deadlift",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Barbell",
    highlightZones: ["hamstrings", "glutes", "back"],
    targetMuscles: ["Hamstrings", "Glutes", "Erector spinae"],
    cycleMs: 2900,
    previewAt: 0.48,
    phases: [
      {
        label: "Top",
        cue: "Soft knee bend, lats packed, bar against thighs",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Hinge",
        cue: "Push hips straight back while sliding bar down shins",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lockout",
        cue: "Drive hips forward to stand without leaning back",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand tall holding the barbell against your thighs with a slight, fixed knee bend.",
      "Push your hips back slowly until the bar passes mid-shin and hamstrings feel taut.",
      "Drive hips forward through your glutes back to upright posture.",
    ],
    mistakes: [
      "Bending knees deeply and turning it into a squat",
      "Rounding the back to reach lower toward the floor",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 118, hipY: 101, torso: -90, hx: 124, hy: 100 },
          { at: 0.48, hipX: 98, hipY: 105, torso: -12, hx: 125, hy: 129 },
          { at: 0.58, hipX: 98, hipY: 105, torso: -12, hx: 125, hy: 129 },
          { at: 0.9, hipX: 118, hipY: 101, torso: -90, hx: 124, hy: 100 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: f.torso > -50 ? 15 : 0,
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
            plateRadius: 11,
          },
        ],
        guide: { kind: "line", from: [94, 104], to: [122, 104] },
      });
    },
  },
  {
    name: "Leg Press",
    slug: "leg-press",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Machine",
    highlightZones: ["quads", "glutes"],
    targetMuscles: ["Quadriceps", "Glutes", "Adductors"],
    cycleMs: 2800,
    previewAt: 0.48,
    phases: [
      {
        label: "Extend",
        cue: "Press sled until legs are strong without snapping knees",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Lower",
        cue: "Draw knees toward chest while lower back stays glued",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Drive",
        cue: "Push evenly through whole foot back to start",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Sit deep into the pad with feet shoulder-width on the sled and hands gripping handles.",
      "Lower the sled smoothly until knees approach 90 degrees without pelvis lifting.",
      "Press through mid-foot back to a soft knee lockout.",
    ],
    mistakes: [
      "Letting the lower back curl off the pad at the bottom",
      "Hyperextending and locking knees hard at the top",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, fx: 124, fy: 97 },
          { at: 0.48, fx: 108, fy: 112 },
          { at: 0.58, fx: 108, fy: 112 },
          { at: 0.9, fx: 124, fy: 97 },
        ],
        t
      );
      return buildSidePose({
        hip: [84, 128],
        torsoAngleDeg: -128,
        facing: 1,
        headTiltDeg: 10,
        nearHand: [86, 124],
        nearFoot: [f.fx, f.fy],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: -45,
        equipment: (rig) => [
          {
            kind: "legMachine",
            variant: "press",
            sledCenter: [rig.ankleR[0] + 8, rig.ankleR[1] - 4],
            seatX: 60,
            seatY: 130,
          },
        ],
      });
    },
  },
  {
    name: "Bulgarian Split Squat",
    slug: "bulgarian-split-squat",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Dumbbell",
    highlightZones: ["quads", "glutes"],
    targetMuscles: ["Quadriceps", "Glutes", "Hip stabilizers"],
    cycleMs: 2800,
    previewAt: 0.48,
    phases: [
      {
        label: "Split stance",
        cue: "Rest rear laces on bench behind you",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Drop",
        cue: "Lower back knee toward floor with slight forward lean",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Drive",
        cue: "Push through front foot straight up to stand",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Place the top of one foot on a bench behind you and step forward with your lead leg.",
      "Lower smoothly by bending both knees until your front thigh reaches parallel.",
      "Drive through your front mid-foot and heel to stand tall.",
    ],
    mistakes: [
      "Standing too narrow like a tightrope and losing balance",
      "Pushing off the rear foot instead of loading the front leg",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipY: 101, torso: -86 },
          { at: 0.48, hipY: 126, torso: -74 },
          { at: 0.58, hipY: 126, torso: -74 },
          { at: 0.9, hipY: 101, torso: -86 },
        ],
        t
      );
      return buildSidePose({
        hip: [114, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: [120, f.hipY + 1],
        nearFoot: [130, FLOOR_Y - 2],
        farFoot: [76, 124],
        armBend: 1,
        legBend: -1,
        farLegBend: -1,
        farFootAngleDeg: 170,
        equipment: (rig) => [
          { kind: "bench", variant: "thrust", x: 52, y: 126 },
          {
            kind: "dumbbells",
            right: rig.handR,
            size: "md",
          },
        ],
      });
    },
  },
  {
    name: "Walking Lunge",
    slug: "walking-lunge",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Dumbbell",
    highlightZones: ["quads", "glutes", "hamstrings"],
    targetMuscles: ["Quadriceps", "Glutes", "Hamstrings"],
    cycleMs: 2800,
    previewAt: 0.35,
    phases: [
      {
        label: "Step",
        cue: "Stride forward cleanly with torso tall",
        start: 0,
        focusAt: 0.15,
      },
      {
        label: "Lower",
        cue: "Drop rear knee softly just above the floor",
        start: 0.25,
        focusAt: 0.45,
      },
      {
        label: "Drive through",
        cue: "Push off front heel to step into the next stride",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Hold dumbbells at your sides and take a controlled step forward.",
      "Lower both knees to roughly 90 degrees with your front shin near vertical.",
      "Press through the front foot to bring the trailing leg forward into the next rep.",
    ],
    mistakes: [
      "Banging the rear knee hard onto the floor",
      "Collapsing the torso forward onto the front thigh",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 112, hipY: 102, frontX: 124, backX: 100, backY: 151 },
          { at: 0.35, hipX: 116, hipY: 124, frontX: 142, backX: 88, backY: 150 },
          { at: 0.55, hipX: 118, hipY: 102, frontX: 104, backX: 128, backY: 151 },
          { at: 0.85, hipX: 116, hipY: 124, frontX: 88, backX: 142, backY: 151 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: -84,
        facing: 1,
        nearHand: [f.hipX + 4, f.hipY + 1],
        nearFoot: [f.frontX, FLOOR_Y - 2],
        farFoot: [f.backX, f.backY],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "dumbbells",
            right: rig.handR,
            size: "sm",
          },
        ],
      });
    },
  },
  {
    name: "Leg Curl",
    slug: "leg-curl",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Machine",
    highlightZones: ["hamstrings", "calves"],
    targetMuscles: ["Hamstrings", "Gastrocnemius"],
    cycleMs: 2500,
    previewAt: 0.48,
    phases: [
      {
        label: "Extend",
        cue: "Keep hips pressed flat against the pad",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Curl",
        cue: "Sweep heels smoothly toward glutes",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Resist weight back to nearly straight legs",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Lie face down with knees just past the bench edge and pad above your heels.",
      "Curl the roller steadily toward your glutes while keeping hips down.",
      "Lower slowly back to start without letting weight plates slam.",
    ],
    mistakes: [
      "Lifting the hips off the bench to finish the curl",
      "Letting the pad drop rapidly between reps",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, fx: 58, fy: 120 },
          { at: 0.48, fx: 100, fy: 95 },
          { at: 0.58, fx: 100, fy: 95 },
          { at: 0.9, fx: 58, fy: 120 },
        ],
        t
      );
      return buildSidePose({
        hip: [108, 118],
        torsoAngleDeg: 0,
        facing: 1,
        headTiltDeg: -10,
        nearHand: [152, 130],
        nearFoot: [f.fx, f.fy],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 85,
        equipment: (rig) => [
          {
            kind: "legMachine",
            variant: "curl",
            leverPivot: [82, 119],
            leverTip: rig.ankleR,
            seatX: 78,
            seatY: 123,
          },
        ],
      });
    },
  },
  {
    name: "Leg Extension",
    slug: "leg-extension",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Machine",
    highlightZones: ["quads"],
    targetMuscles: ["Quadriceps"],
    cycleMs: 2500,
    previewAt: 0.48,
    phases: [
      {
        label: "Start",
        cue: "Align knees with machine pivot and sit back",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Extend",
        cue: "Squeeze quads smoothly to full leg extension",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Control pad back down to 90 degrees",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Sit upright with knees aligned to the pivot point and shin pad above your ankles.",
      "Extend your legs steadily until knees reach straight lockout.",
      "Pause briefly at the top, then lower smoothly under tension.",
    ],
    mistakes: [
      "Kicking the pad up with hip momentum",
      "Lifting glutes off the seat",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, fx: 120, fy: 147 },
          { at: 0.48, fx: 144, fy: 117 },
          { at: 0.58, fx: 144, fy: 117 },
          { at: 0.9, fx: 120, fy: 147 },
        ],
        t
      );
      return buildSidePose({
        hip: [94, 116],
        torsoAngleDeg: -96,
        facing: 1,
        nearHand: [97, 116],
        nearFoot: [f.fx, f.fy],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: -70,
        equipment: (rig) => [
          {
            kind: "legMachine",
            variant: "extension",
            leverPivot: [121, 117],
            leverTip: rig.ankleR,
            seatX: 82,
            seatY: 121,
          },
        ],
      });
    },
  },
  {
    name: "Hip Thrust",
    slug: "hip-thrust",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Barbell",
    highlightZones: ["glutes", "hamstrings"],
    targetMuscles: ["Glutes", "Hamstrings"],
    cycleMs: 2700,
    previewAt: 0.48,
    phases: [
      {
        label: "Hinge down",
        cue: "Pivot from upper back while keeping chin tucked",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Thrust",
        cue: "Drive through heels to flat tabletop bridge",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Squeeze",
        cue: "Keep ribs down and shins vertical at lockout",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Rest your shoulder blades across a bench edge with barbell padded over your hips.",
      "Plant feet so shins stay vertical at the top, then drive hips straight up.",
      "Squeeze glutes at horizontal alignment without overarching your lower back.",
    ],
    mistakes: [
      "Arching the lower back instead of extending the hips",
      "Placing feet too close or too far from the bench",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 105, hipY: 141, torso: -148 },
          { at: 0.48, hipX: 109, hipY: 118, torso: -180 },
          { at: 0.58, hipX: 109, hipY: 118, torso: -180 },
          { at: 0.9, hipX: 105, hipY: 141, torso: -148 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: 18,
        nearHand: [f.hipX + 4, f.hipY - 3],
        nearFoot: [145, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          { kind: "bench", variant: "thrust", x: 52, y: 126 },
          {
            kind: "barbell",
            mode: "side",
            left: rig.handR,
            right: rig.handR,
            plateRadius: 11,
          },
        ],
      });
    },
  },
  {
    name: "Standing Calf Raise",
    slug: "standing-calf-raise",
    category: "strength",
    muscleGroup: "legs",
    equipment: "Machine",
    highlightZones: ["calves"],
    targetMuscles: ["Gastrocnemius", "Soleus"],
    cycleMs: 2400,
    previewAt: 0.48,
    phases: [
      {
        label: "Stretch",
        cue: "Drop heels below the step for a full ankle stretch",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Rise",
        cue: "Press evenly through balls of feet to peak height",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Lower slowly for two full seconds without bouncing",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand with the balls of both feet on a raised block and knees straight.",
      "Lower your heels gently beneath step level for a clean calf stretch.",
      "Press straight upward as high as possible, pause, and lower slowly.",
    ],
    mistakes: [
      "Bouncing quickly out of the bottom stretch",
      "Bending knees to help lift the body",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipY: 96, footY: 147, footDeg: 20 },
          { at: 0.48, hipY: 84, footY: 135, footDeg: -32 },
          { at: 0.6, hipY: 84, footY: 135, footDeg: -32 },
          { at: 0.9, hipY: 96, footY: 147, footDeg: 20 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, f.hipY],
        torsoAngleDeg: -90,
        facing: 1,
        nearHand: [120, f.hipY - 37],
        nearFoot: [117, f.footY],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: f.footDeg,
        equipment: [{ kind: "stepBlock", x: 108, width: 28, height: 11 }],
      });
    },
  },
];
