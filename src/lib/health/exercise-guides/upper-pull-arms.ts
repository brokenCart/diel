import {
  buildFrontPose,
  buildSidePose,
  CENTER_X,
  FLOOR_Y,
  sampleTimeline,
} from "@/lib/health/exercise-kinematics";
import type { ExerciseGuide } from "./types";

export const UPPER_PULL_ARMS_GUIDES: readonly ExerciseGuide[] = [
  {
    name: "Pull-Up",
    slug: "pull-up",
    category: "strength",
    muscleGroup: "back",
    equipment: "Bodyweight",
    highlightZones: ["back", "biceps", "core"],
    targetMuscles: ["Latissimus dorsi", "Rhomboids", "Biceps"],
    cycleMs: 2800,
    previewAt: 0.48,
    phases: [
      {
        label: "Dead hang",
        cue: "Start with straight arms and engaged shoulders",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Pull",
        cue: "Drive elbows down toward hips until chin clears bar",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Control descent back to full arm extension",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Grip the bar wider than shoulder width with palms facing forward.",
      "Depress your shoulder blades, then pull your chest toward the bar.",
      "Lower slowly all the way down without swinging your legs.",
    ],
    mistakes: [
      "Stopping halfway before arms fully extend",
      "Kipping legs or shrugging shoulders at the top",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, pelvisY: 102 },
          { at: 0.48, pelvisY: 75 },
          { at: 0.58, pelvisY: 75 },
          { at: 0.9, pelvisY: 102 },
        ],
        t
      );
      const shoulderY = f.pelvisY - 38;
      return buildFrontPose({
        pelvis: [CENTER_X, f.pelvisY],
        torsoAngleDeg: -90,
        handL: [94, 26],
        handR: [146, 26],
        footL: [111, f.pelvisY + 49],
        footR: [129, f.pelvisY + 49],
        armPoleL: [CENTER_X - 54, shoulderY + 28],
        armPoleR: [CENTER_X + 54, shoulderY + 28],
        equipment: [{ kind: "pullupBar", y: 26, x1: 68, x2: 172, uprights: true }],
      });
    },
  },
  {
    name: "Chin-Up",
    slug: "chin-up",
    category: "strength",
    muscleGroup: "back",
    equipment: "Bodyweight",
    highlightZones: ["back", "biceps"],
    targetMuscles: ["Latissimus dorsi", "Biceps", "Core"],
    cycleMs: 2800,
    previewAt: 0.48,
    phases: [
      {
        label: "Hang",
        cue: "Hold shoulder-width underhand grip with braced core",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Pull",
        cue: "Pull elbows straight down toward ribs",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Extend arms smoothly back to the bottom",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Take a shoulder-width underhand grip with palms facing toward you.",
      "Pull smoothly until your chin clears the bar and elbows sit by your ribs.",
      "Lower slowly to full hang while keeping your torso steady.",
    ],
    mistakes: [
      "Craning the neck forward instead of pulling higher",
      "Dropping too fast into the bottom hang",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, pelvisY: 102 },
          { at: 0.48, pelvisY: 75 },
          { at: 0.58, pelvisY: 75 },
          { at: 0.9, pelvisY: 102 },
        ],
        t
      );
      const shoulderY = f.pelvisY - 38;
      return buildFrontPose({
        pelvis: [CENTER_X, f.pelvisY],
        torsoAngleDeg: -90,
        handL: [106, 26],
        handR: [134, 26],
        footL: [112, f.pelvisY + 49],
        footR: [128, f.pelvisY + 49],
        armPoleL: [CENTER_X - 42, shoulderY + 44],
        armPoleR: [CENTER_X + 42, shoulderY + 44],
        equipment: [{ kind: "pullupBar", y: 26, x1: 68, x2: 172, uprights: true }],
      });
    },
  },
  {
    name: "Barbell Row",
    slug: "barbell-row",
    category: "strength",
    muscleGroup: "back",
    equipment: "Barbell",
    highlightZones: ["back", "biceps", "core"],
    targetMuscles: ["Latissimus dorsi", "Rhomboids", "Rear deltoids"],
    cycleMs: 2600,
    previewAt: 0.48,
    phases: [
      {
        label: "Hinge",
        cue: "Hold a flat 45-degree torso over mid-foot",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Row",
        cue: "Drive elbows back to bring bar to lower ribs",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Extend arms completely without rounding back",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Hinge at the hips with soft knees until your back is flat and braced.",
      "Pull the barbell toward your lower ribs by driving elbows behind you.",
      "Lower smoothly to arm's length while holding your torso angle steady.",
    ],
    mistakes: [
      "Standing upright with momentum to yank the bar",
      "Rounding the lower back under load",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 132, hy: 120 },
          { at: 0.48, hx: 118, hy: 96 },
          { at: 0.58, hx: 118, hy: 96 },
          { at: 0.9, hx: 132, hy: 120 },
        ],
        t
      );
      return buildSidePose({
        hip: [98, 102],
        torsoAngleDeg: -34,
        facing: 1,
        headTiltDeg: 18,
        nearHand: [f.hx, f.hy],
        nearFoot: [108, FLOOR_Y - 2],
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
      });
    },
  },
  {
    name: "Dumbbell Row",
    slug: "dumbbell-row",
    category: "strength",
    muscleGroup: "back",
    equipment: "Dumbbell",
    highlightZones: ["back", "biceps"],
    targetMuscles: ["Latissimus dorsi", "Rhomboids", "Biceps"],
    cycleMs: 2500,
    previewAt: 0.48,
    phases: [
      {
        label: "Brace",
        cue: "Support torso flat with one hand on the bench",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Row",
        cue: "Sweep elbow back toward hip pocket",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Reach arm long for a smooth lat stretch",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Brace one hand and knee on a flat bench with your spine neutral.",
      "Pull the dumbbell back toward your hip rather than straight up to your chest.",
      "Lower steadily until your shoulder blade gently glides forward.",
    ],
    mistakes: [
      "Twisting the torso open at the top of the row",
      "Pulling too high toward the armpit with shrugged shoulder",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 123, hy: 136 },
          { at: 0.48, hx: 100, hy: 108 },
          { at: 0.58, hx: 100, hy: 108 },
          { at: 0.9, hx: 123, hy: 136 },
        ],
        t
      );
      return buildSidePose({
        hip: [86, 102],
        torsoAngleDeg: -8,
        facing: 1,
        headTiltDeg: 8,
        nearHand: [f.hx, f.hy],
        farHand: [128, 122],
        nearFoot: [96, FLOOR_Y - 2],
        farFoot: [78, 122],
        armBend: 1,
        farArmBend: 1,
        legBend: -1,
        farLegBend: -1,
        equipment: (rig) => [
          { kind: "bench", variant: "flat", x: 74, y: 125 },
          {
            kind: "dumbbells",
            right: rig.handR,
            angleR: 0,
            size: "md",
          },
        ],
      });
    },
  },
  {
    name: "Lat Pulldown",
    slug: "lat-pulldown",
    category: "strength",
    muscleGroup: "back",
    equipment: "Cable",
    highlightZones: ["back", "biceps", "shoulders"],
    targetMuscles: ["Latissimus dorsi", "Teres major", "Biceps"],
    cycleMs: 2700,
    previewAt: 0.48,
    phases: [
      {
        label: "Reach",
        cue: "Allow shoulder blades to elevate slightly overhead",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Pull",
        cue: "Pull bar smoothly to upper collarbone",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Control",
        cue: "Guide bar back up without letting torso rock",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Lock thighs under the pad and grip the wide bar outside shoulder width.",
      "Pull elbows straight down toward your sides until the bar nears your collarbone.",
      "Pause briefly, then resist the bar smoothly back to full reach.",
    ],
    mistakes: [
      "Leaning far backward to turn the pull into a row",
      "Pulling the bar behind the neck",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hy: 40, dx: 29 },
          { at: 0.48, hy: 72, dx: 30 },
          { at: 0.58, hy: 72, dx: 30 },
          { at: 0.9, hy: 40, dx: 29 },
        ],
        t
      );
      return buildFrontPose({
        pelvis: [CENTER_X, 114],
        torsoAngleDeg: -90,
        seated: true,
        handL: [CENTER_X - f.dx, f.hy],
        handR: [CENTER_X + f.dx, f.hy],
        footL: [104, FLOOR_Y - 2],
        footR: [136, FLOOR_Y - 2],
        armPoleL: [CENTER_X - 54, 98],
        armPoleR: [CENTER_X + 54, 98],
        equipment: (rig) => [
          { kind: "bench", variant: "upright", seatX: CENTER_X, y: 118 },
          {
            kind: "cable",
            anchor: [CENTER_X, 14],
            handleL: [
              (rig.handL[0] + rig.handR[0]) / 2,
              (rig.handL[1] + rig.handR[1]) / 2,
            ],
            kneePad: [CENTER_X, 111],
          },
          {
            kind: "barbell",
            mode: "front",
            left: rig.handL,
            right: rig.handR,
            plateRadius: 0,
          },
        ],
      });
    },
  },
  {
    name: "Seated Cable Row",
    slug: "seated-cable-row",
    category: "strength",
    muscleGroup: "back",
    equipment: "Cable",
    highlightZones: ["back", "biceps"],
    targetMuscles: ["Mid back", "Latissimus dorsi", "Rhomboids"],
    cycleMs: 2600,
    previewAt: 0.48,
    phases: [
      {
        label: "Extend",
        cue: "Sit tall with chest lifted and arms reaching forward",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Row",
        cue: "Pull handle to lower ribs and squeeze shoulder blades",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Return",
        cue: "Reach forward with shoulders while spine stays upright",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Sit upright with knees slightly bent against the foot platform.",
      "Pull the handle smoothly toward your waist while driving elbows behind you.",
      "Extend your arms back toward the pulley without rounding your lower back.",
    ],
    mistakes: [
      "Rocking far backward and forward with the lower back",
      "Shrugging shoulders up during the pull",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 116, hy: 96, lean: -78 },
          { at: 0.48, hx: 82, hy: 98, lean: -94 },
          { at: 0.58, hx: 82, hy: 98, lean: -94 },
          { at: 0.9, hx: 116, hy: 96, lean: -78 },
        ],
        t
      );
      return buildSidePose({
        hip: [74, 122],
        torsoAngleDeg: f.lean,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [120, 130],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: -65,
        equipment: (rig) => [
          { kind: "bench", variant: "flat", x: 56, y: 126 },
          {
            kind: "cable",
            anchor: [188, 98],
            handleL: rig.handR,
            towerX: 192,
          },
        ],
      });
    },
  },
  {
    name: "Deadlift",
    slug: "deadlift",
    category: "strength",
    muscleGroup: "back",
    equipment: "Barbell",
    highlightZones: ["back", "glutes", "hamstrings"],
    targetMuscles: ["Posterior chain", "Glutes", "Erector spinae"],
    cycleMs: 3000,
    previewAt: 0.15,
    phases: [
      {
        label: "Setup",
        cue: "Bar over mid-foot, lats tight, chest lifted",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Pull",
        cue: "Push floor away and keep bar close to shins",
        start: 0.18,
        focusAt: 0.45,
      },
      {
        label: "Lower",
        cue: "Hinge hips back first until bar clears knees",
        start: 0.62,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand with feet hip-width and the barbell centered over mid-foot.",
      "Brace your core, drive through your legs, and lock hips upright without leaning back.",
      "Push hips back first to lower the bar smoothly along your thighs and shins.",
    ],
    mistakes: [
      "Pulling with a rounded lower back",
      "Letting the bar drift forward away from the legs",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 100, hipY: 118, torso: -34, hx: 126, hy: 136 },
          { at: 0.48, hipX: 118, hipY: 100, torso: -90, hx: 124, hy: 101 },
          { at: 0.6, hipX: 118, hipY: 100, torso: -90, hx: 124, hy: 101 },
          { at: 0.92, hipX: 100, hipY: 118, torso: -34, hx: 126, hy: 136 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: f.torso > -60 ? 15 : 0,
        nearHand: [f.hx, f.hy],
        nearFoot: [122, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "barbell",
            mode: "side",
            left: rig.handR,
            right: rig.handR,
            plateRadius: 12,
          },
        ],
        guide: { kind: "line", from: [125, 98], to: [125, 140] },
      });
    },
  },
  {
    name: "Face Pull",
    slug: "face-pull",
    category: "strength",
    muscleGroup: "back",
    equipment: "Cable",
    highlightZones: ["shoulders", "back"],
    targetMuscles: ["Rear deltoids", "External rotators", "Mid traps"],
    cycleMs: 2500,
    previewAt: 0.48,
    phases: [
      {
        label: "Extend",
        cue: "Step back into split stance with arms extended",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Pull & rotate",
        cue: "Pull rope toward forehead while thumbs point back",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Return",
        cue: "Control rope back without letting shoulders roll forward",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Set a rope attachment at upper-chest to eye height and step back firmly.",
      "Pull the center of the rope toward your forehead while flaring elbows high.",
      "Hold the external rotation briefly, then extend smoothly back forward.",
    ],
    mistakes: [
      "Leaning back heavily to move extra weight",
      "Letting elbows drop below wrist level",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 134, hy: 57 },
          { at: 0.48, hx: 112, hy: 48 },
          { at: 0.58, hx: 112, hy: 48 },
          { at: 0.9, hx: 134, hy: 57 },
        ],
        t
      );
      return buildSidePose({
        hip: [98, 102],
        torsoAngleDeg: -92,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [110, FLOOR_Y - 2],
        farFoot: [84, FLOOR_Y - 3],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "cable",
            anchor: [194, 54],
            handleL: rig.handR,
            towerX: 196,
          },
        ],
      });
    },
  },
  {
    name: "Barbell Curl",
    slug: "barbell-curl",
    category: "strength",
    muscleGroup: "arms",
    equipment: "Barbell",
    highlightZones: ["biceps"],
    targetMuscles: ["Biceps brachii", "Brachialis", "Forearms"],
    cycleMs: 2500,
    previewAt: 0.48,
    phases: [
      {
        label: "Lower",
        cue: "Start with elbows pinned beside ribs",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Curl",
        cue: "Flex elbows smoothly without swinging torso",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Control",
        cue: "Lower bar steadily back to straight arms",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand tall holding the barbell shoulder-width with palms facing up.",
      "Keep upper arms pinned at your sides and curl the bar toward your chest.",
      "Lower under control to full elbow extension before starting the next rep.",
    ],
    mistakes: [
      "Swinging the hips and lower back to lift the bar",
      "Letting elbows drift far forward",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 122, hy: 101 },
          { at: 0.48, hx: 135, hy: 68 },
          { at: 0.58, hx: 135, hy: 68 },
          { at: 0.9, hx: 122, hy: 101 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, 101],
        torsoAngleDeg: -90,
        facing: 1,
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
            plateRadius: 8.5,
          },
        ],
      });
    },
  },
  {
    name: "Dumbbell Curl",
    slug: "dumbbell-curl",
    category: "strength",
    muscleGroup: "arms",
    equipment: "Dumbbell",
    highlightZones: ["biceps"],
    targetMuscles: ["Biceps brachii", "Brachialis"],
    cycleMs: 2600,
    previewAt: 0.25,
    phases: [
      {
        label: "Right curl",
        cue: "Curl right dumbbell with palm supinated upward",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Switch",
        cue: "Lower smoothly as the opposite arm prepares",
        start: 0.4,
        focusAt: 0.5,
      },
      {
        label: "Left curl",
        cue: "Keep torso quiet and elbow tucked at side",
        start: 0.6,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Stand tall with dumbbells resting at your sides and shoulders relaxed.",
      "Curl one dumbbell up while rotating your palm upward and keeping your elbow tucked.",
      "Lower under control and repeat smoothly on the opposite arm.",
    ],
    mistakes: [
      "Leaning sideways or backward on alternating reps",
      "Dropping the weight quickly on the lowering phase",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, rx: 122, ry: 100, lx: 118, ly: 99 },
          { at: 0.25, rx: 135, ry: 68, lx: 118, ly: 99 },
          { at: 0.5, rx: 122, ry: 100, lx: 118, ly: 99 },
          { at: 0.75, rx: 122, ry: 100, lx: 132, ly: 66 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, 101],
        torsoAngleDeg: -90,
        facing: 1,
        nearHand: [f.rx, f.ry],
        farHand: [f.lx, f.ly],
        nearFoot: [120, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "dumbbells",
            right: rig.handR,
            left: rig.handL,
            size: "md",
          },
        ],
      });
    },
  },
  {
    name: "Hammer Curl",
    slug: "hammer-curl",
    category: "strength",
    muscleGroup: "arms",
    equipment: "Dumbbell",
    highlightZones: ["biceps"],
    targetMuscles: ["Brachialis", "Brachioradialis", "Biceps"],
    cycleMs: 2400,
    previewAt: 0.48,
    phases: [
      {
        label: "Neutral hang",
        cue: "Hold palms facing inward toward thighs",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Curl",
        cue: "Lift thumbs upward toward front shoulders",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Maintain neutral grip on the controlled descent",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand upright with dumbbells held in a neutral thumbs-forward grip.",
      "Keep elbows close to your ribs and curl both bells up smoothly.",
      "Lower under control back to full arm extension without swinging.",
    ],
    mistakes: [
      "Twisting wrists outward into a standard curl",
      "Using shoulder swing to start the lift",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 123, hy: 100 },
          { at: 0.48, hx: 136, hy: 67 },
          { at: 0.58, hx: 136, hy: 67 },
          { at: 0.9, hx: 123, hy: 100 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, 101],
        torsoAngleDeg: -90,
        facing: 1,
        nearHand: [f.hx, f.hy],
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
    name: "Tricep Pushdown",
    slug: "tricep-pushdown",
    category: "strength",
    muscleGroup: "arms",
    equipment: "Cable",
    highlightZones: ["triceps"],
    targetMuscles: ["Triceps brachii"],
    cycleMs: 2400,
    previewAt: 0.48,
    phases: [
      {
        label: "Start",
        cue: "Pin elbows at your ribs with forearms parallel",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Extend",
        cue: "Press handle down until arms fully lock",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Return",
        cue: "Allow elbows to flex up without lifting upper arms",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand close to a high cable pulley with a slight forward lean and elbows tucked.",
      "Extend your forearms smoothly downward until triceps contract fully.",
      "Return the handle just past 90 degrees of elbow bend while upper arms stay still.",
    ],
    mistakes: [
      "Letting elbows flare outward or swing forward",
      "Using bodyweight to press down the stack",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 126, hy: 74 },
          { at: 0.48, hx: 119, hy: 99 },
          { at: 0.58, hx: 119, hy: 99 },
          { at: 0.9, hx: 126, hy: 74 },
        ],
        t
      );
      return buildSidePose({
        hip: [104, 101],
        torsoAngleDeg: -84,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [107, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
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
    name: "Skull Crusher",
    slug: "skull-crusher",
    category: "strength",
    muscleGroup: "arms",
    equipment: "Barbell",
    highlightZones: ["triceps"],
    targetMuscles: ["Triceps (long & lateral heads)"],
    cycleMs: 2600,
    previewAt: 0.48,
    phases: [
      {
        label: "Lockout",
        cue: "Angle arms slightly back over upper head",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Bend",
        cue: "Hinge only at the elbows to lower bar behind forehead",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Extend",
        cue: "Drive forearms back to full lockout",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Lie flat on a bench holding the bar narrow above your shoulders.",
      "Keep upper arms steady and bend elbows to lower the bar just behind your forehead.",
      "Extend your elbows cleanly back to the top position.",
    ],
    mistakes: [
      "Letting elbows flare wide apart",
      "Swinging upper arms forward and back each rep",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 82, hy: 83 },
          { at: 0.48, hx: 67, hy: 105 },
          { at: 0.58, hx: 67, hy: 105 },
          { at: 0.9, hx: 82, hy: 83 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, 120],
        torsoAngleDeg: 180,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [148, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          { kind: "bench", variant: "flat", x: 64, y: 125 },
          {
            kind: "barbell",
            mode: "side",
            left: rig.handR,
            right: rig.handR,
            plateRadius: 7.5,
          },
        ],
      });
    },
  },
  {
    name: "Overhead Tricep Extension",
    slug: "overhead-tricep-extension",
    category: "strength",
    muscleGroup: "arms",
    equipment: "Dumbbell",
    highlightZones: ["triceps"],
    targetMuscles: ["Triceps long head"],
    cycleMs: 2600,
    previewAt: 0.48,
    phases: [
      {
        label: "Extend",
        cue: "Hold dumbbell directly overhead with ribs down",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Lower",
        cue: "Bend elbows behind head for a deep tricep stretch",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Press",
        cue: "Lock forearms back upward while keeping elbows pointed up",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand tall and press a single dumbbell overhead with both hands bracing the bell.",
      "Lower the dumbbell behind your head by flexing only at the elbows.",
      "Extend smoothly back overhead while keeping upper arms near your ears.",
    ],
    mistakes: [
      "Flaring elbows out sideways",
      "Arching the lower back to compensate for tight shoulders",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 118, hy: 26 },
          { at: 0.48, hx: 102, hy: 53 },
          { at: 0.58, hx: 102, hy: 53 },
          { at: 0.9, hx: 118, hy: 26 },
        ],
        t
      );
      return buildSidePose({
        hip: [120, 101],
        torsoAngleDeg: -90,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [121, FLOOR_Y - 2],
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
    name: "Dip",
    slug: "dip",
    category: "strength",
    muscleGroup: "arms",
    equipment: "Bodyweight",
    highlightZones: ["triceps", "shoulders"],
    targetMuscles: ["Triceps", "Anterior deltoids", "Chest"],
    cycleMs: 2500,
    previewAt: 0.48,
    phases: [
      {
        label: "Support",
        cue: "Keep torso upright with shoulders depressed",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Lower",
        cue: "Track elbows straight back to 90 degrees",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lockout",
        cue: "Push evenly through palms to straighten arms",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Hold parallel bars with an upright torso and legs stacked underneath you.",
      "Bend elbows straight backward until upper arms reach parallel.",
      "Press cleanly back up to straight arms without shrugging.",
    ],
    mistakes: [
      "Letting shoulders roll forward at the bottom",
      "Flaring elbows wide instead of tracking back",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipY: 82 },
          { at: 0.48, hipY: 103 },
          { at: 0.58, hipY: 103 },
          { at: 0.9, hipY: 82 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, f.hipY],
        torsoAngleDeg: -86,
        facing: 1,
        nearHand: [122, 83],
        nearFoot: [113, f.hipY + 48],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 25,
        equipment: [{ kind: "dipBars", x1: 98, x2: 144, y: 83 }],
      });
    },
  },
];
