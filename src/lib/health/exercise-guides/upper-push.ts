import {
  buildFrontPose,
  buildSidePose,
  CENTER_X,
  FLOOR_Y,
  pointFrom,
  sampleTimeline,
} from "@/lib/health/exercise-kinematics";
import type { ExerciseGuide } from "./types";

export const UPPER_PUSH_GUIDES: readonly ExerciseGuide[] = [
  {
    name: "Barbell Bench Press",
    slug: "barbell-bench-press",
    category: "strength",
    muscleGroup: "chest",
    equipment: "Barbell",
    highlightZones: ["chest", "triceps", "shoulders"],
    targetMuscles: ["Pectorals", "Anterior deltoids", "Triceps"],
    cycleMs: 2800,
    previewAt: 0.45,
    phases: [
      {
        label: "Lockout",
        cue: "Stack wrists directly over shoulders",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Lower",
        cue: "Control bar to mid-chest with 45-degree elbows",
        start: 0.2,
        focusAt: 0.45,
      },
      {
        label: "Press",
        cue: "Drive feet into floor and press up and slightly back",
        start: 0.65,
        focusAt: 0.8,
      },
    ],
    steps: [
      "Plant both feet flat and pinch shoulder blades into the bench.",
      "Lower the bar under control to your lower sternum with elbows tucked.",
      "Press smoothly back over your shoulders without bouncing off the chest.",
    ],
    mistakes: [
      "Flaring elbows out to 90 degrees",
      "Lifting hips off the bench during the press",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, handX: 80, handY: 82 },
          { at: 0.45, handX: 84, handY: 112 },
          { at: 0.58, handX: 84, handY: 112 },
          { at: 0.9, handX: 80, handY: 82 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, 120],
        torsoAngleDeg: 180,
        facing: 1,
        headTiltDeg: 0,
        nearHand: [f.handX, f.handY],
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
            plateRadius: 11,
          },
        ],
        guide: { kind: "line", from: [80, 78], to: [84, 114] },
      });
    },
  },
  {
    name: "Incline Dumbbell Press",
    slug: "incline-dumbbell-press",
    category: "strength",
    muscleGroup: "chest",
    equipment: "Dumbbell",
    highlightZones: ["chest", "shoulders", "triceps"],
    targetMuscles: ["Upper pectorals", "Anterior deltoids", "Triceps"],
    cycleMs: 2800,
    previewAt: 0.45,
    phases: [
      {
        label: "Top",
        cue: "Hold dumbbells stacked above upper chest",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Lower",
        cue: "Bring bells wide to upper chest level",
        start: 0.2,
        focusAt: 0.45,
      },
      {
        label: "Drive",
        cue: "Press up in a gentle arc without clanking bells",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Set the bench to 30 to 45 degrees and brace your upper back against the pad.",
      "Lower the dumbbells just outside your upper chest with forearms vertical.",
      "Press smoothly overhead in line with your upper chest.",
    ],
    mistakes: [
      "Setting bench angle too steep and turning it into a shoulder press",
      "Letting elbows drop behind the torso",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, handX: 108, handY: 66 },
          { at: 0.45, handX: 114, handY: 96 },
          { at: 0.58, handX: 114, handY: 96 },
          { at: 0.9, handX: 108, handY: 66 },
        ],
        t
      );
      return buildSidePose({
        hip: [120, 127],
        torsoAngleDeg: -135,
        facing: 1,
        headTiltDeg: 8,
        nearHand: [f.handX, f.handY],
        nearFoot: [150, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          { kind: "bench", variant: "incline", x: 76, y: 129, backAngleDeg: -135 },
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
    name: "Dumbbell Bench Press",
    slug: "dumbbell-bench-press",
    category: "strength",
    muscleGroup: "chest",
    equipment: "Dumbbell",
    highlightZones: ["chest", "triceps", "shoulders"],
    targetMuscles: ["Pectorals", "Anterior deltoids", "Triceps"],
    cycleMs: 2700,
    previewAt: 0.45,
    phases: [
      {
        label: "Extend",
        cue: "Keep dumbbells balanced directly over shoulders",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Stretch",
        cue: "Lower slightly deeper than a bar to open the chest",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Press",
        cue: "Squeeze chest and drive bells straight up",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Lie back on a flat bench with feet grounded and core braced.",
      "Lower the dumbbells smoothly until your upper arms reach parallel or slightly below.",
      "Press straight up while keeping wrists stacked over elbows.",
    ],
    mistakes: [
      "Rushing the descent and losing shoulder stability",
      "Letting wrists bend backward",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, handX: 81, handY: 82 },
          { at: 0.48, handX: 84, handY: 114 },
          { at: 0.6, handX: 84, handY: 114 },
          { at: 0.9, handX: 81, handY: 82 },
        ],
        t
      );
      return buildSidePose({
        hip: [118, 120],
        torsoAngleDeg: 180,
        facing: 1,
        nearHand: [f.handX, f.handY],
        nearFoot: [148, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          { kind: "bench", variant: "flat", x: 64, y: 125 },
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
    name: "Push-Up",
    slug: "push-up",
    category: "strength",
    muscleGroup: "chest",
    equipment: "Bodyweight",
    highlightZones: ["chest", "triceps", "core"],
    targetMuscles: ["Pectorals", "Triceps", "Core stabilizers"],
    cycleMs: 2400,
    previewAt: 0.45,
    phases: [
      {
        label: "High plank",
        cue: "Brace abs and glutes in one straight line",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Lower",
        cue: "Tuck elbows back 45 degrees toward ribs",
        start: 0.2,
        focusAt: 0.46,
      },
      {
        label: "Push",
        cue: "Drive palms through the floor to full extension",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Place hands just outside shoulder width and squeeze glutes and abs.",
      "Lower your chest toward the floor while keeping hips aligned with shoulders.",
      "Push evenly through both palms until arms lock cleanly.",
    ],
    mistakes: [
      "Letting hips sag toward the mat",
      "Flaring elbows straight out sideways",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 112, hipY: 124, angle: -20 },
          { at: 0.46, hipX: 116, hipY: 141, angle: -4 },
          { at: 0.56, hipX: 116, hipY: 141, angle: -4 },
          { at: 0.9, hipX: 112, hipY: 124, angle: -20 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.angle,
        facing: 1,
        headTiltDeg: 10,
        nearHand: [154, FLOOR_Y - 2],
        nearFoot: [67, FLOOR_Y - 10],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 85,
        equipment: [{ kind: "mat", x1: 52, x2: 184 }],
        guide: {
          kind: "line",
          from: [67, FLOOR_Y - 8],
          to: [154, f.hipY - 12],
        },
      });
    },
  },
  {
    name: "Dumbbell Fly",
    slug: "dumbbell-fly",
    category: "strength",
    muscleGroup: "chest",
    equipment: "Dumbbell",
    highlightZones: ["chest", "shoulders"],
    targetMuscles: ["Pectorals", "Anterior deltoids"],
    cycleMs: 2800,
    previewAt: 0.45,
    phases: [
      {
        label: "Start",
        cue: "Soft bend in elbows directly above chest",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Open",
        cue: "Arc dumbbells wide until chest feels a steady stretch",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Squeeze",
        cue: "Sweep arms back up on the same curved path",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Lie flat with dumbbells held overhead and a slight bend in both elbows.",
      "Lower the weights out in a wide arc until elbows reach bench height.",
      "Bring dumbbells back together above your chest while keeping the elbow bend fixed.",
    ],
    mistakes: [
      "Turning the movement into a heavy press by bending elbows deeply",
      "Dropping hands below shoulder comfort",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, armDeg: -74 },
          { at: 0.48, armDeg: 8 },
          { at: 0.58, armDeg: 8 },
          { at: 0.9, armDeg: -74 },
        ],
        t
      );
      const shoulderY = 86;
      const shoulderHalf = 13.5;
      const handR = pointFrom([CENTER_X + shoulderHalf, shoulderY], f.armDeg, 35);
      return buildFrontPose({
        pelvis: [CENTER_X, 124],
        torsoAngleDeg: -90,
        seated: true,
        shoulderHalfWidth: shoulderHalf,
        hipHalfWidth: 9.5,
        headOffset: [0, 2],
        handL: [2 * CENTER_X - handR[0], handR[1]],
        handR,
        footL: [102, FLOOR_Y - 2],
        footR: [138, FLOOR_Y - 2],
        armBendL: -1,
        armBendR: 1,
        equipment: (rig) => [
          { kind: "bench", variant: "flatTop", x: 104, y: 54, width: 32, height: 74 },
          {
            kind: "dumbbells",
            left: rig.handL,
            right: rig.handR,
            angleL: 90,
            angleR: 90,
            size: "sm",
          },
        ],
        guide: {
          kind: "arc",
          path: "M 70 90 Q 84 56 108 54 M 170 90 Q 156 56 132 54",
        },
      });
    },
  },
  {
    name: "Cable Crossover",
    slug: "cable-crossover",
    category: "strength",
    muscleGroup: "chest",
    equipment: "Cable",
    highlightZones: ["chest", "core"],
    targetMuscles: ["Pectorals", "Anterior deltoids", "Core"],
    cycleMs: 2700,
    previewAt: 0.45,
    phases: [
      {
        label: "Open",
        cue: "Stand tall with soft elbows and arms wide",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Sweep",
        cue: "Pull handles down and inward across chest",
        start: 0.25,
        focusAt: 0.48,
      },
      {
        label: "Control",
        cue: "Resist the cables back to chest stretch",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Step forward slightly from high pulleys with your chest lifted and core braced.",
      "Keep a slight elbow bend and sweep both handles together in front of your torso.",
      "Pause briefly at peak squeeze, then return smoothly under tension.",
    ],
    mistakes: [
      "Shrugging shoulders up toward ears",
      "Using torso momentum to swing the cables",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, armDeg: -10, radius: 35 },
          { at: 0.48, armDeg: 94, radius: 33 },
          { at: 0.6, armDeg: 94, radius: 33 },
          { at: 0.9, armDeg: -10, radius: 35 },
        ],
        t
      );
      const handR = pointFrom([CENTER_X + 13.5, 62], f.armDeg, f.radius);
      return buildFrontPose({
        pelvis: [CENTER_X, 100],
        torsoAngleDeg: -90,
        handL: [2 * CENTER_X - handR[0], handR[1]],
        handR,
        footL: [108, FLOOR_Y - 2],
        footR: [132, FLOOR_Y - 2],
        armBendL: 1,
        armBendR: -1,
        equipment: (rig) => [
          {
            kind: "cable",
            anchor: [36, 32],
            anchorR: [204, 32],
            handleL: rig.handL,
            handleR: rig.handR,
          },
        ],
      });
    },
  },
  {
    name: "Chest Dip",
    slug: "chest-dip",
    category: "strength",
    muscleGroup: "chest",
    equipment: "Bodyweight",
    highlightZones: ["chest", "triceps", "shoulders"],
    targetMuscles: ["Lower pectorals", "Triceps", "Anterior deltoids"],
    cycleMs: 2600,
    previewAt: 0.45,
    phases: [
      {
        label: "Support",
        cue: "Lock elbows above bars with slight forward lean",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Lower",
        cue: "Bend elbows and lean chest forward until upper arms parallel",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Press",
        cue: "Drive palms down to return while holding forward angle",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Support yourself on parallel bars and tilt your torso forward roughly 20 degrees.",
      "Lower slowly with elbows angled back until your shoulders drop near elbow level.",
      "Press firmly back to lockout without swinging your legs.",
    ],
    mistakes: [
      "Dropping too deep and rounding shoulders forward",
      "Kipping legs upward to force reps",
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
        hip: [110, f.hipY],
        torsoAngleDeg: -66,
        facing: 1,
        headTiltDeg: 8,
        nearHand: [122, 83],
        nearFoot: [94, f.hipY + 46],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 35,
        equipment: [{ kind: "dipBars", x1: 98, x2: 144, y: 83 }],
      });
    },
  },
  {
    name: "Overhead Press",
    slug: "overhead-press",
    category: "strength",
    muscleGroup: "shoulders",
    equipment: "Barbell",
    highlightZones: ["shoulders", "triceps", "core"],
    targetMuscles: ["Deltoids", "Triceps", "Core"],
    cycleMs: 2600,
    previewAt: 0.45,
    phases: [
      {
        label: "Rack",
        cue: "Rest bar near collarbone with elbows slightly forward",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Press",
        cue: "Tuck chin slightly and press straight up over mid-foot",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Return",
        cue: "Lower bar under control back to front shoulders",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand hip-width with glutes and abs braced and bar resting on upper chest.",
      "Press straight upward, moving your chin back slightly to clear the bar path.",
      "Lock out directly overhead with biceps beside your ears, then lower with control.",
    ],
    mistakes: [
      "Overarching the lower back as the bar moves overhead",
      "Pressing the bar forward instead of vertically",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, handX: 132, handY: 63, lean: -90, headTilt: 0 },
          { at: 0.22, handX: 134, handY: 44, lean: -94, headTilt: -14 },
          { at: 0.48, handX: 121, handY: 24, lean: -89, headTilt: 0 },
          { at: 0.6, handX: 121, handY: 24, lean: -89, headTilt: 0 },
          { at: 0.78, handX: 134, handY: 44, lean: -94, headTilt: -14 },
          { at: 0.92, handX: 132, handY: 63, lean: -90, headTilt: 0 },
        ],
        t
      );
      return buildSidePose({
        hip: [120, 101],
        torsoAngleDeg: f.lean,
        facing: 1,
        headTiltDeg: f.headTilt,
        nearHand: [f.handX, f.handY],
        nearFoot: [121, FLOOR_Y - 2],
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
        guide: { kind: "line", from: [122, 20], to: [132, 66] },
      });
    },
  },
  {
    name: "Dumbbell Shoulder Press",
    slug: "dumbbell-shoulder-press",
    category: "strength",
    muscleGroup: "shoulders",
    equipment: "Dumbbell",
    highlightZones: ["shoulders", "triceps"],
    targetMuscles: ["Anterior & medial deltoids", "Triceps"],
    cycleMs: 2600,
    previewAt: 0.45,
    phases: [
      {
        label: "Start",
        cue: "Hold dumbbells just above shoulders with elbows angled in",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Press",
        cue: "Drive both bells upward until arms nearly lock",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Lower smoothly back to ear level without shrugging",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Sit upright with your back braced and dumbbells positioned at ear height.",
      "Press evenly overhead until biceps approach your ears.",
      "Lower slowly back to shoulder level while keeping ribs tucked down.",
    ],
    mistakes: [
      "Flaring ribs and hyperextending the lower back",
      "Letting dumbbells drift forward away from center",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, dx: 26, hy: 58 },
          { at: 0.48, dx: 12, hy: 42 },
          { at: 0.6, dx: 12, hy: 42 },
          { at: 0.9, dx: 26, hy: 58 },
        ],
        t
      );
      return buildFrontPose({
        pelvis: [CENTER_X, 118],
        torsoAngleDeg: -90,
        seated: true,
        handL: [CENTER_X - f.dx, f.hy],
        handR: [CENTER_X + f.dx, f.hy],
        footL: [104, FLOOR_Y - 2],
        footR: [136, FLOOR_Y - 2],
        armBendL: -1,
        armBendR: 1,
        equipment: (rig) => [
          { kind: "bench", variant: "upright", seatX: CENTER_X, y: 122 },
          {
            kind: "dumbbells",
            left: rig.handL,
            right: rig.handR,
            angleL: 0,
            angleR: 0,
            size: "md",
          },
        ],
      });
    },
  },
  {
    name: "Lateral Raise",
    slug: "lateral-raise",
    category: "strength",
    muscleGroup: "shoulders",
    equipment: "Dumbbell",
    highlightZones: ["shoulders"],
    targetMuscles: ["Lateral deltoids", "Upper traps"],
    cycleMs: 2500,
    previewAt: 0.45,
    phases: [
      {
        label: "Hang",
        cue: "Start with dumbbells at sides and soft elbows",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Raise",
        cue: "Lead with elbows up to shoulder height",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Control weights down without swinging hips",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Stand tall holding dumbbells at your sides with a soft elbow bend.",
      "Raise both arms out to the sides until upper arms are parallel to the floor.",
      "Lower slowly back to your sides without shrugging your shoulders.",
    ],
    mistakes: [
      "Swinging the torso to heave heavy weights up",
      "Shrugging traps toward ears at the top",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, armDeg: 78 },
          { at: 0.48, armDeg: 4 },
          { at: 0.6, armDeg: 4 },
          { at: 0.9, armDeg: 78 },
        ],
        t
      );
      const handR = pointFrom([CENTER_X + 13.5, 62], f.armDeg, 36.5);
      return buildFrontPose({
        pelvis: [CENTER_X, 100],
        torsoAngleDeg: -90,
        handL: [2 * CENTER_X - handR[0], handR[1]],
        handR,
        footL: [110, FLOOR_Y - 2],
        footR: [130, FLOOR_Y - 2],
        armBendL: 1,
        armBendR: -1,
        equipment: (rig) => [
          {
            kind: "dumbbells",
            left: rig.handL,
            right: rig.handR,
            angleL: 90,
            angleR: 90,
            size: "sm",
          },
        ],
        guide: {
          kind: "arc",
          path: "M 98 96 Q 70 84 70 61 M 142 96 Q 170 84 170 61",
        },
      });
    },
  },
  {
    name: "Rear Delt Fly",
    slug: "rear-delt-fly",
    category: "strength",
    muscleGroup: "shoulders",
    equipment: "Dumbbell",
    highlightZones: ["shoulders", "back"],
    targetMuscles: ["Posterior deltoids", "Rhomboids", "Mid traps"],
    cycleMs: 2600,
    previewAt: 0.45,
    phases: [
      {
        label: "Hinge",
        cue: "Hinge hips back with flat spine and arms hanging",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Sweep",
        cue: "Raise dumbbells wide in line with shoulders",
        start: 0.2,
        focusAt: 0.48,
      },
      {
        label: "Lower",
        cue: "Lower slowly without losing torso angle",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Hinge at the hips until your torso is near 45 degrees with a flat back.",
      "Keep elbows slightly bent and sweep dumbbells out and back.",
      "Pause briefly at shoulder level, then lower under full control.",
    ],
    mistakes: [
      "Rounding the upper back",
      "Standing up with momentum on each rep",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 138, hy: 120 },
          { at: 0.48, hx: 114, hy: 76 },
          { at: 0.6, hx: 114, hy: 76 },
          { at: 0.9, hx: 138, hy: 120 },
        ],
        t
      );
      return buildSidePose({
        hip: [104, 102],
        torsoAngleDeg: -26,
        facing: 1,
        headTiltDeg: 18,
        nearHand: [f.hx, f.hy],
        nearFoot: [109, FLOOR_Y - 2],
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
    name: "Arnold Press",
    slug: "arnold-press",
    category: "strength",
    muscleGroup: "shoulders",
    equipment: "Dumbbell",
    highlightZones: ["shoulders", "triceps"],
    targetMuscles: ["All three deltoid heads", "Triceps"],
    cycleMs: 2900,
    previewAt: 0.48,
    phases: [
      {
        label: "Front rack",
        cue: "Start with palms facing you in front of chest",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Rotate & press",
        cue: "Open elbows wide while rotating palms forward overhead",
        start: 0.2,
        focusAt: 0.5,
      },
      {
        label: "Reverse",
        cue: "Rotate palms back toward chest as you lower",
        start: 0.65,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Sit upright with dumbbells held in front of your upper chest, palms inward.",
      "Rotate wrists outward as you press both dumbbells overhead.",
      "Reverse the rotation smoothly back to the front-rack start position.",
    ],
    mistakes: [
      "Rushing the rotation before pressing",
      "Leaning back excessively on heavy sets",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, dx: 16, hy: 69 },
          { at: 0.24, dx: 29, hy: 58 },
          { at: 0.52, dx: 12, hy: 42 },
          { at: 0.78, dx: 29, hy: 58 },
          { at: 0.94, dx: 16, hy: 69 },
        ],
        t
      );
      return buildFrontPose({
        pelvis: [CENTER_X, 118],
        torsoAngleDeg: -90,
        seated: true,
        handL: [CENTER_X - f.dx, f.hy],
        handR: [CENTER_X + f.dx, f.hy],
        footL: [104, FLOOR_Y - 2],
        footR: [136, FLOOR_Y - 2],
        armBendL: -1,
        armBendR: 1,
        equipment: (rig) => [
          { kind: "bench", variant: "upright", seatX: CENTER_X, y: 122 },
          {
            kind: "dumbbells",
            left: rig.handL,
            right: rig.handR,
            size: "md",
          },
        ],
      });
    },
  },
];
