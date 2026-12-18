import {
  buildFrontPose,
  buildSidePose,
  CENTER_X,
  FLOOR_Y,
  pointFrom,
  sampleTimeline,
} from "@/lib/health/exercise-kinematics";
import type { ExerciseGuide } from "./types";

export const CARDIO_MOBILITY_SPORTS_GUIDES: readonly ExerciseGuide[] = [
  // Cardio (8)
  {
    name: "Running",
    slug: "running",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: null,
    highlightZones: ["quads", "hamstrings", "calves"],
    targetMuscles: ["Quads", "Hamstrings", "Calves", "Cardiovascular"],
    cycleMs: 1100,
    previewAt: 0.25,
    phases: [
      {
        label: "Drive",
        cue: "Lean gently from ankles and drive opposite knee and arm",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Mid-stance",
        cue: "Land softly beneath your center of mass",
        start: 0.45,
        focusAt: 0.5,
      },
      {
        label: "Push-off",
        cue: "Cycle heel cleanly under glutes after push-off",
        start: 0.7,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Keep posture tall with a slight forward lean from the ankles, not the waist.",
      "Swing bent elbows rhythmically front-to-back while shoulders stay relaxed.",
      "Land lightly under your hips with a quick, quiet cadence.",
    ],
    mistakes: [
      "Overstriding far ahead of your center of mass",
      "Crossing arms tightly across the chest",
    ],
    sample: (t) => {
      const th = t * Math.PI * 2;
      const s = Math.sin(th);
      const c = Math.cos(th);
      const hipY = 100 + Math.abs(s) * 3;
      return buildSidePose({
        hip: [116, hipY],
        torsoAngleDeg: -76,
        facing: 1,
        nearHand: [120 - s * 22, 84 + c * 7],
        farHand: [120 + s * 22, 84 - c * 7],
        nearFoot: [116 + s * 24, 149 - Math.max(0, c) * 14],
        farFoot: [116 - s * 24, 149 - Math.max(0, -c) * 14],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 18 - s * 22,
        farFootAngleDeg: 18 + s * 22,
      });
    },
  },
  {
    name: "Cycling",
    slug: "cycling",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: "Bike",
    highlightZones: ["quads", "hamstrings", "calves"],
    targetMuscles: ["Quadriceps", "Glutes", "Calves"],
    cycleMs: 1200,
    previewAt: 0.25,
    phases: [
      {
        label: "Downstroke",
        cue: "Push smoothly through the ball of foot over the crank",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Follow-through",
        cue: "Sweep heel gently across bottom of the circle",
        start: 0.5,
        focusAt: 0.7,
      },
    ],
    steps: [
      "Adjust saddle height so your knee retains a slight bend at the bottom of the stroke.",
      "Keep upper body relaxed with a soft elbow bend on the handlebars.",
      "Spin smooth, even circles rather than mashing only on the downstroke.",
    ],
    mistakes: [
      "Setting the saddle too low and overloading the knees",
      "Rocking hips side-to-side while pedaling",
    ],
    sample: (t) => {
      const th = t * Math.PI * 2;
      const crank: [number, number] = [120, 134];
      const pedalNear: [number, number] = [
        crank[0] + Math.cos(th) * 12,
        crank[1] + Math.sin(th) * 12,
      ];
      const pedalFar: [number, number] = [
        crank[0] + Math.cos(th + Math.PI) * 12,
        crank[1] + Math.sin(th + Math.PI) * 12,
      ];
      const handlebar: [number, number] = [148, 78];
      return buildSidePose({
        hip: [94, 104],
        torsoAngleDeg: -50,
        facing: 1,
        headTiltDeg: 10,
        nearHand: handlebar,
        nearFoot: pedalNear,
        farFoot: pedalFar,
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [
          {
            kind: "bike",
            crank,
            pedalNear: rig.ankleR,
            pedalFar: rig.ankleL,
            seat: [94, 108],
            handlebar,
          },
        ],
      });
    },
  },
  {
    name: "Rowing",
    slug: "rowing",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: "Rower",
    highlightZones: ["back", "quads", "core"],
    targetMuscles: ["Quadriceps", "Latissimus dorsi", "Core"],
    cycleMs: 2400,
    previewAt: 0.45,
    phases: [
      {
        label: "Catch",
        cue: "Shins near vertical, arms straight, chest proud",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Drive",
        cue: "Push legs first, lean slightly back, then pull to lower ribs",
        start: 0.2,
        focusAt: 0.45,
      },
      {
        label: "Recover",
        cue: "Extend arms first, hinge forward, then glide knees up",
        start: 0.6,
        focusAt: 0.85,
      },
    ],
    steps: [
      "Start at the catch with shins vertical, arms long, and torso angled slightly forward.",
      "Drive powerfully through your heels before leaning back slightly and pulling handle to ribs.",
      "Reverse the order on recovery: hands away, torso forward, then slide knees up.",
    ],
    mistakes: [
      "Pulling with the arms before legs finish pushing",
      "Lifting knees early on recovery so hands bump over them",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, seatX: 124, torso: -66, hx: 156, hy: 112 },
          { at: 0.22, seatX: 108, torso: -82, hx: 146, hy: 108 },
          { at: 0.46, seatX: 100, torso: -108, hx: 102, hy: 104 },
          { at: 0.7, seatX: 108, torso: -72, hx: 146, hy: 108 },
          { at: 0.94, seatX: 124, torso: -66, hx: 156, hy: 112 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.seatX, 128],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [148, 135],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: -60,
        equipment: (rig) => [
          {
            kind: "rower",
            seatX: f.seatX,
            flywheelX: 178,
            handle: rig.handR,
            footY: 135,
          },
        ],
      });
    },
  },
  {
    name: "Swimming",
    slug: "swimming",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: null,
    highlightZones: ["shoulders", "back", "core"],
    targetMuscles: ["Lats", "Shoulders", "Core", "Cardiovascular"],
    cycleMs: 1800,
    previewAt: 0.25,
    phases: [
      {
        label: "Reach",
        cue: "Extend fingertips forward cleanly beneath surface",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Pull & kick",
        cue: "Sweep hand down past hip with steady flutter kicks",
        start: 0.5,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Keep your body streamlined horizontally with eyes looking mostly down.",
      "Reach forward smoothly with each stroke and press water back past your hip.",
      "Maintain a compact, steady flutter kick driven from the hips.",
    ],
    mistakes: [
      "Lifting the head high and letting hips sink",
      "Bending knees excessively during the kick",
    ],
    sample: (t) => {
      const th = t * Math.PI * 2;
      const shoulderX = 138;
      const shoulderY = 94;
      const nearHand: [number, number] = [
        shoulderX + Math.cos(th) * 40,
        shoulderY + Math.sin(th) * 16,
      ];
      const farHand: [number, number] = [
        shoulderX + Math.cos(th + Math.PI) * 40,
        shoulderY + Math.sin(th + Math.PI) * 16,
      ];
      const kick = Math.sin(th * 2) * 8;
      return buildSidePose({
        hip: [100, 94],
        torsoAngleDeg: 0,
        facing: 1,
        headTiltDeg: 0,
        nearHand,
        farHand,
        nearFoot: [52, 95 + kick],
        farFoot: [52, 95 - kick],
        armBend: -1,
        farArmBend: -1,
        legBend: -1,
        nearFootAngleDeg: 175,
        farFootAngleDeg: 175,
        equipment: [{ kind: "water", y: 98, wavePhase: t }],
      });
    },
  },
  {
    name: "Walking",
    slug: "walking",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: null,
    highlightZones: ["quads", "glutes", "calves"],
    targetMuscles: ["Glutes", "Quadriceps", "Calves", "Cardiovascular"],
    cycleMs: 1500,
    previewAt: 0.25,
    phases: [
      {
        label: "Heel strike",
        cue: "Roll smoothly from heel through toe at a brisk pace",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Push-off",
        cue: "Swing arms naturally opposite each leg stride",
        start: 0.5,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Stand tall with relaxed shoulders and gaze forward.",
      "Strike lightly on the heel and push off firmly through the toes.",
      "Allow arms to swing naturally opposite your stride length.",
    ],
    mistakes: [
      "Slouching forward over the hips",
      "Taking stiff, overly long steps",
    ],
    sample: (t) => {
      const th = t * Math.PI * 2;
      const s = Math.sin(th);
      const c = Math.cos(th);
      return buildSidePose({
        hip: [118, 101 + Math.abs(c) * 1.5],
        torsoAngleDeg: -87,
        facing: 1,
        nearHand: [120 - s * 16, 94 + Math.abs(s) * 2],
        farHand: [120 + s * 16, 94 + Math.abs(s) * 2],
        nearFoot: [118 + s * 17, 151 - Math.max(0, c) * 4],
        farFoot: [118 - s * 17, 151 - Math.max(0, -c) * 4],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: 8 - s * 12,
        farFootAngleDeg: 8 + s * 12,
      });
    },
  },
  {
    name: "Jump Rope",
    slug: "jump-rope",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: "Jump rope",
    highlightZones: ["calves", "shoulders", "core"],
    targetMuscles: ["Calves", "Forearms", "Shoulders", "Cardiovascular"],
    cycleMs: 750,
    previewAt: 0.25,
    phases: [
      {
        label: "Bound",
        cue: "Stay light on the balls of feet with tiny jumps",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Turn wrists",
        cue: "Spin rope smoothly from wrists with elbows tucked",
        start: 0.5,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Tuck elbows softly beside your ribs and hold handles loosely.",
      "Turn the rope primarily from your wrists rather than big arm circles.",
      "Hop just high enough for the rope to clear, landing softly on mid-foot.",
    ],
    mistakes: [
      "Jumping high and bending knees deeply each bounce",
      "Flaring arms wide out from your sides",
    ],
    sample: (t) => {
      const th = t * Math.PI * 2;
      const air = Math.max(0, Math.sin(th));
      const pelvisY = 101 - air * 9;
      return buildFrontPose({
        pelvis: [CENTER_X, pelvisY],
        torsoAngleDeg: -90,
        handL: [92, pelvisY - 9],
        handR: [148, pelvisY - 9],
        footL: [113, FLOOR_Y - 2 - air * 9],
        footR: [127, FLOOR_Y - 2 - air * 9],
        armBendL: 1,
        armBendR: -1,
        equipment: (rig) => [
          { kind: "jumpRope", handL: rig.handL, handR: rig.handR, phase: t },
        ],
      });
    },
  },
  {
    name: "Stair Climber",
    slug: "stair-climber",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: "Machine",
    highlightZones: ["quads", "glutes", "calves"],
    targetMuscles: ["Glutes", "Quadriceps", "Calves"],
    cycleMs: 1600,
    previewAt: 0.25,
    phases: [
      {
        label: "Step up",
        cue: "Press through the full foot with upright posture",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Switch",
        cue: "Keep hands light on rails without leaning bodyweight",
        start: 0.5,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Stand tall with a light touch on the rails only for balance.",
      "Place your full foot on each rising step and press through the glute and quad.",
      "Keep a steady rhythm without hunching over the console.",
    ],
    mistakes: [
      "Supporting bodyweight on your forearms over the handles",
      "Taking shallow tip-toe steps",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipY: 91, nfX: 112, nfY: 132, ffX: 100, ffY: 141, off: 0 },
          { at: 0.25, hipY: 87, nfX: 120, nfY: 125, ffX: 104, ffY: 137, off: 0.5 },
          { at: 0.5, hipY: 91, nfX: 100, nfY: 141, ffX: 112, ffY: 132, off: 0 },
          { at: 0.75, hipY: 87, nfX: 104, nfY: 137, ffX: 120, ffY: 125, off: 0.5 },
        ],
        t
      );
      return buildSidePose({
        hip: [98, f.hipY],
        torsoAngleDeg: -82,
        facing: 1,
        nearHand: [122, f.hipY - 22],
        nearFoot: [f.nfX, f.nfY],
        farFoot: [f.ffX, f.ffY],
        armBend: 1,
        legBend: -1,
        equipment: [{ kind: "stairs", baseX: 96, stepOffset: f.off }],
      });
    },
  },
  {
    name: "HIIT Circuit",
    slug: "hiit-circuit",
    category: "cardio",
    muscleGroup: "cardio",
    equipment: null,
    highlightZones: ["full", "shoulders", "calves"],
    targetMuscles: ["Full body", "Shoulders", "Cardiovascular"],
    cycleMs: 1100,
    previewAt: 0.48,
    phases: [
      {
        label: "Split out",
        cue: "Spring softly onto balls of feet as arms sweep overhead",
        start: 0,
        focusAt: 0.48,
      },
      {
        label: "Reset",
        cue: "Snap arms and feet smoothly back to center",
        start: 0.55,
        focusAt: 0.9,
      },
    ],
    steps: [
      "Begin standing tall with feet together and arms resting at sides.",
      "Jump feet out wide while sweeping arms cleanly overhead in rhythm.",
      "Land softly on the balls of your feet and return smoothly to start.",
    ],
    mistakes: [
      "Landing heavy on flat heels",
      "Cutting range of motion short by bending arms half-way",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, pelvisY: 101, armDeg: 68, footX: 8, footY: FLOOR_Y - 2 },
          { at: 0.24, pelvisY: 97, armDeg: 0, footX: 18, footY: FLOOR_Y - 5 },
          { at: 0.48, pelvisY: 96, armDeg: -74, footX: 24, footY: FLOOR_Y - 5 },
          { at: 0.72, pelvisY: 97, armDeg: 0, footX: 18, footY: FLOOR_Y - 5 },
          { at: 0.95, pelvisY: 101, armDeg: 68, footX: 8, footY: FLOOR_Y - 2 },
        ],
        t
      );
      const shoulderY = f.pelvisY - 38;
      const handR = pointFrom([CENTER_X + 13.5, shoulderY], f.armDeg, 38.5);
      return buildFrontPose({
        pelvis: [CENTER_X, f.pelvisY],
        torsoAngleDeg: -90,
        handL: [2 * CENTER_X - handR[0], handR[1]],
        handR,
        footL: [CENTER_X - f.footX, f.footY],
        footR: [CENTER_X + f.footX, f.footY],
        armBendL: -1,
        armBendR: 1,
      });
    },
  },

  // Flexibility & Mobility (5)
  {
    name: "Yoga Flow",
    slug: "yoga-flow",
    category: "flexibility",
    muscleGroup: "mobility",
    equipment: "Mat",
    highlightZones: ["back", "hamstrings", "shoulders"],
    targetMuscles: ["Spine extensors", "Shoulders", "Hamstrings", "Calves"],
    cycleMs: 3600,
    previewAt: 0.5,
    phases: [
      {
        label: "Cobra",
        cue: "Lift chest gently with shoulders relaxed away from ears",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Downward dog",
        cue: "Press hips high and back into a long inverted V",
        start: 0.35,
        focusAt: 0.52,
      },
      {
        label: "Flow back",
        cue: "Glide smoothly forward with controlled breath",
        start: 0.72,
        focusAt: 0.88,
      },
    ],
    steps: [
      "Start from cobra with palms under shoulders and chest softly lifted.",
      "Exhale and press through palms to lift hips up and back into downward dog.",
      "Keep spine long with soft knees if hamstrings are tight, then flow smoothly back.",
    ],
    mistakes: [
      "Shrugging shoulders into the neck during cobra",
      "Rounding the lower back instead of bending knees slightly",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 100, hipY: 146, torso: -34, hx: 140, hy: 150, fx: 54, fy: 151, fdeg: 170 },
          { at: 0.5, hipX: 112, hipY: 104, torso: 42, hx: 160, hy: 150, fx: 86, fy: 149, fdeg: 170 },
          { at: 0.62, hipX: 112, hipY: 104, torso: 42, hx: 160, hy: 150, fx: 86, fy: 149, fdeg: 170 },
          { at: 0.94, hipX: 100, hipY: 146, torso: -34, hx: 140, hy: 150, fx: 54, fy: 151, fdeg: 170 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [f.fx, f.fy],
        armBend: 1,
        legBend: 1,
        nearFootAngleDeg: f.fdeg,
        equipment: [{ kind: "mat", x1: 44, x2: 188 }],
      });
    },
  },
  {
    name: "Dynamic Stretching",
    slug: "dynamic-stretching",
    category: "flexibility",
    muscleGroup: "mobility",
    equipment: null,
    highlightZones: ["hamstrings", "quads", "glutes"],
    targetMuscles: ["Hip flexors", "Hamstrings", "Glutes"],
    cycleMs: 2200,
    previewAt: 0.25,
    phases: [
      {
        label: "Swing forward",
        cue: "Keep standing leg tall and swing smoothly to comfortable height",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Swing back",
        cue: "Open hip gently behind without arching lower back",
        start: 0.5,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Stand tall with core gently braced and torso upright.",
      "Swing one relaxed leg smoothly forward and backward within comfortable range.",
      "Avoid snapping at the end range and switch sides after balanced reps.",
    ],
    mistakes: [
      "Rounding forward violently to kick higher",
      "Arching the lower back during the backswing",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, fx: 118, fy: 151, fdeg: 8, hx: 120, hy: 96 },
          { at: 0.25, fx: 158, fy: 118, fdeg: -35, hx: 108, hy: 94 },
          { at: 0.5, fx: 118, fy: 151, fdeg: 8, hx: 120, hy: 96 },
          { at: 0.75, fx: 84, fy: 136, fdeg: 35, hx: 134, hy: 90 },
        ],
        t
      );
      return buildSidePose({
        hip: [116, 101],
        torsoAngleDeg: -88,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [f.fx, f.fy],
        farFoot: [116, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: f.fdeg,
        guide: { kind: "arc", path: "M 84 136 Q 124 154 158 118" },
      });
    },
  },
  {
    name: "Static Stretching",
    slug: "static-stretching",
    category: "flexibility",
    muscleGroup: "mobility",
    equipment: null,
    highlightZones: ["hamstrings", "back"],
    targetMuscles: ["Hamstrings", "Calves", "Lower back"],
    cycleMs: 3600,
    previewAt: 0.5,
    phases: [
      {
        label: "Sit tall",
        cue: "Lengthen spine before folding forward from hips",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Fold & breathe",
        cue: "Exhale softly into a comfortable stretch without bouncing",
        start: 0.35,
        focusAt: 0.55,
      },
    ],
    steps: [
      "Sit upright on the mat with legs extended in front of you.",
      "Hinge gently from the hips toward your shins or ankles while keeping chest long.",
      "Hold steady and breathe slowly, easing deeper only as tension releases.",
    ],
    mistakes: [
      "Bouncing aggressively to reach farther",
      "Forcing your nose down while rounding only the upper back",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, torso: -78, hx: 118, hy: 140, pulse: 0.2 },
          { at: 0.5, torso: -30, hx: 142, hy: 142, pulse: 1 },
          { at: 0.9, torso: -78, hx: 118, hy: 140, pulse: 0.2 },
        ],
        t
      );
      return buildSidePose({
        hip: [94, 146],
        torsoAngleDeg: f.torso,
        facing: 1,
        headTiltDeg: 14,
        nearHand: [f.hx, f.hy],
        nearFoot: [144, 149],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: -75,
        equipment: [{ kind: "mat", x1: 56, x2: 184 }],
        pulse: f.pulse,
      });
    },
  },
  {
    name: "Foam Rolling",
    slug: "foam-rolling",
    category: "flexibility",
    muscleGroup: "mobility",
    equipment: "Foam roller",
    highlightZones: ["back", "core"],
    targetMuscles: ["Thoracic spine", "Lats", "Upper back"],
    cycleMs: 2800,
    previewAt: 0.45,
    phases: [
      {
        label: "Upper back",
        cue: "Cross arms over chest and roll slowly across mid-back",
        start: 0,
        focusAt: 0.2,
      },
      {
        label: "Glide",
        cue: "Use legs to roll smoothly without rolling onto lower neck",
        start: 0.5,
        focusAt: 0.65,
      },
    ],
    steps: [
      "Place the foam roller beneath your upper back with knees bent and feet planted.",
      "Cross arms across your chest and lift your hips slightly off the mat.",
      "Roll slowly back and forth across tight spots, pausing on tender areas to breathe.",
    ],
    mistakes: [
      "Rolling too quickly over muscles",
      "Rolling directly over the lower lumbar spine",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipX: 112, rollerX: 84 },
          { at: 0.5, hipX: 128, rollerX: 96 },
          { at: 0.95, hipX: 112, rollerX: 84 },
        ],
        t
      );
      return buildSidePose({
        hip: [f.hipX, 134],
        torsoAngleDeg: -165,
        facing: 1,
        headTiltDeg: 18,
        nearHand: [f.hipX - 24, 126],
        nearFoot: [162, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: [
          { kind: "mat", x1: 48, x2: 186 },
          { kind: "foamRoller", center: [f.rollerX, FLOOR_Y - 7], radius: 7 },
        ],
      });
    },
  },
  {
    name: "Pilates",
    slug: "pilates",
    category: "flexibility",
    muscleGroup: "mobility",
    equipment: "Mat",
    highlightZones: ["core", "quads"],
    targetMuscles: ["Deep core", "Pelvic stabilizers", "Hip flexors"],
    cycleMs: 3000,
    previewAt: 0.45,
    phases: [
      {
        label: "Tabletop",
        cue: "Press lower back gently into mat with knees stacked",
        start: 0,
        focusAt: 0,
      },
      {
        label: "Extend",
        cue: "Reach one leg long at 45 degrees as ribs stay anchored",
        start: 0.25,
        focusAt: 0.48,
      },
      {
        label: "Switch",
        cue: "Draw knee smoothly back with controlled exhale",
        start: 0.65,
        focusAt: 0.8,
      },
    ],
    steps: [
      "Lie flat on a mat, gently curl head and shoulder blades up, and float knees to tabletop.",
      "Extend one leg out smoothly to 45 degrees while bracing your deep core.",
      "Alternate legs with steady breathing while keeping your lower back quiet on the mat.",
    ],
    mistakes: [
      "Letting the lower back arch off the mat as the leg lowers",
      "Pulling on the neck instead of supporting from the core",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, nfx: 126, nfy: 112, ffx: 154, ffy: 122 },
          { at: 0.5, nfx: 154, nfy: 122, ffx: 126, ffy: 112 },
          { at: 0.95, nfx: 126, nfy: 112, ffx: 154, ffy: 122 },
        ],
        t
      );
      return buildSidePose({
        hip: [112, 146],
        torsoAngleDeg: -168,
        facing: 1,
        headTiltDeg: 22,
        nearHand: [118, 127],
        nearFoot: [f.nfx, f.nfy],
        farFoot: [f.ffx, f.ffy],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: -35,
        farFootAngleDeg: -35,
        equipment: [{ kind: "mat", x1: 48, x2: 186 }],
      });
    },
  },

  // Sports (5)
  {
    name: "Basketball",
    slug: "basketball",
    category: "sports",
    muscleGroup: "cardio",
    equipment: null,
    highlightZones: ["quads", "calves", "shoulders"],
    targetMuscles: ["Quads", "Calves", "Shoulders", "Cardiovascular"],
    cycleMs: 2200,
    previewAt: 0.45,
    phases: [
      {
        label: "Load",
        cue: "Sink hips smoothly with ball balanced above shoulder",
        start: 0,
        focusAt: 0.18,
      },
      {
        label: "Release",
        cue: "Extend legs and snap wrist smoothly through high arc",
        start: 0.35,
        focusAt: 0.55,
      },
    ],
    steps: [
      "Square feet toward your target and bend knees smoothly into an athletic base.",
      "Rise smoothly as you bring the ball above your forehead with elbow under the ball.",
      "Release with a clean wrist follow-through at the top of your jump.",
    ],
    mistakes: [
      "Pushing the shot forward from chest height instead of lifting smoothly",
      "Rushing before setting your feet",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hipY: 108, torso: -78, hx: 132, hy: 68, bx: 136, by: 62, fy: 151 },
          { at: 0.38, hipY: 88, torso: -88, hx: 132, hy: 34, bx: 144, by: 24, fy: 138 },
          { at: 0.68, hipY: 100, torso: -86, hx: 130, hy: 44, bx: 176, by: 18, fy: 151 },
          { at: 0.92, hipY: 108, torso: -78, hx: 132, hy: 68, bx: 136, by: 62, fy: 151 },
        ],
        t
      );
      return buildSidePose({
        hip: [110, f.hipY],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [114, f.fy],
        armBend: -1,
        legBend: -1,
        equipment: [
          {
            kind: "ball",
            variant: "basketball",
            center: [f.bx, f.by],
            radius: 8,
          },
        ],
      });
    },
  },
  {
    name: "Soccer",
    slug: "soccer",
    category: "sports",
    muscleGroup: "cardio",
    equipment: null,
    highlightZones: ["quads", "hamstrings", "core"],
    targetMuscles: ["Quads", "Hip flexors", "Core", "Calves"],
    cycleMs: 2000,
    previewAt: 0.42,
    phases: [
      {
        label: "Plant & wind",
        cue: "Plant support foot beside ball and draw kicking leg back",
        start: 0,
        focusAt: 0.15,
      },
      {
        label: "Strike",
        cue: "Swing hip through cleanly with ankle locked",
        start: 0.35,
        focusAt: 0.48,
      },
    ],
    steps: [
      "Plant your non-kicking foot solidly beside the ball pointing toward your target.",
      "Draw the kicking leg back with opposite arm extended for balance.",
      "Drive smoothly through the ball with locked ankle and follow through forward.",
    ],
    mistakes: [
      "Planting the support foot too far behind the ball",
      "Leaning far backward during impact",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, fx: 84, fy: 138, fdeg: 45, bx: 134, by: 147, rot: 0 },
          { at: 0.42, fx: 132, fy: 146, fdeg: 10, bx: 138, by: 146, rot: 30 },
          { at: 0.7, fx: 152, fy: 122, fdeg: -25, bx: 178, by: 122, rot: 200 },
          { at: 0.94, fx: 84, fy: 138, fdeg: 45, bx: 134, by: 147, rot: 0 },
        ],
        t
      );
      return buildSidePose({
        hip: [108, 101],
        torsoAngleDeg: -82,
        facing: 1,
        nearHand: [122, 92],
        nearFoot: [f.fx, f.fy],
        farFoot: [110, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: f.fdeg,
        equipment: [
          {
            kind: "ball",
            variant: "soccer",
            center: [f.bx, f.by],
            radius: 7,
            rotationDeg: f.rot,
          },
        ],
      });
    },
  },
  {
    name: "Tennis",
    slug: "tennis",
    category: "sports",
    muscleGroup: "cardio",
    equipment: "Racket",
    highlightZones: ["shoulders", "core", "quads"],
    targetMuscles: ["Core rotators", "Shoulders", "Forearms", "Legs"],
    cycleMs: 2100,
    previewAt: 0.42,
    phases: [
      {
        label: "Coil",
        cue: "Turn shoulders sideways and prepare racket back smoothly",
        start: 0,
        focusAt: 0.15,
      },
      {
        label: "Swing",
        cue: "Rotate hips forward and sweep racket low-to-high",
        start: 0.35,
        focusAt: 0.55,
      },
    ],
    steps: [
      "Split-step onto the balls of your feet and rotate shoulders early into your backswing.",
      "Transfer weight smoothly onto your front foot as hips and torso unwind.",
      "Meet the ball out in front and finish with the racket over your opposite shoulder.",
    ],
    mistakes: [
      "Swinging only with the arm while hips stay static",
      "Taking the ball too late behind your body",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, hx: 86, hy: 86, rDeg: 170, torso: -76 },
          { at: 0.42, hx: 138, hy: 78, rDeg: -10, torso: -82 },
          { at: 0.65, hx: 136, hy: 54, rDeg: -55, torso: -86 },
          { at: 0.8, hx: 118, hy: 96, rDeg: 75, torso: -80 },
          { at: 0.94, hx: 86, hy: 86, rDeg: 170, torso: -76 },
        ],
        t
      );
      return buildSidePose({
        hip: [112, 104],
        torsoAngleDeg: f.torso,
        facing: 1,
        nearHand: [f.hx, f.hy],
        nearFoot: [128, FLOOR_Y - 2],
        farFoot: [96, FLOOR_Y - 2],
        armBend: 1,
        legBend: -1,
        equipment: (rig) => [{ kind: "racket", hand: rig.handR, angleDeg: f.rDeg }],
        guide: { kind: "arc", path: "M 82 90 Q 134 96 142 54" },
      });
    },
  },
  {
    name: "Climbing",
    slug: "climbing",
    category: "sports",
    muscleGroup: "full_body",
    equipment: null,
    highlightZones: ["back", "biceps", "quads"],
    targetMuscles: ["Forearms", "Lats", "Core", "Quadriceps"],
    cycleMs: 2600,
    previewAt: 0.25,
    phases: [
      {
        label: "Flag & reach",
        cue: "Keep hips close to wall and step high with legs",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Pull & shift",
        cue: "Push through foothold before pulling with opposite arm",
        start: 0.5,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Keep hips close to the wall and arms relaxed straight between moves.",
      "Look down to place toes deliberately on footholds before reaching.",
      "Drive upward from your legs while locking core tension against the wall.",
    ],
    mistakes: [
      "Pulling everything with bent arms instead of stepping up with legs",
      "Letting hips sag far away from the wall",
    ],
    sample: (t) => {
      const f = sampleTimeline(
        [
          { at: 0, py: 98, lhx: 96, lhy: 44, rhx: 142, rhy: 28, lfx: 108, lfy: 135, rfx: 132, rfy: 125 },
          { at: 0.5, py: 90, lhx: 98, lhy: 28, rhx: 144, rhy: 44, lfx: 108, lfy: 123, rfx: 132, rfy: 133 },
          { at: 0.95, py: 98, lhx: 96, lhy: 44, rhx: 142, rhy: 28, lfx: 108, lfy: 135, rfx: 132, rfy: 125 },
        ],
        t
      );
      return buildFrontPose({
        pelvis: [CENTER_X, f.py],
        torsoAngleDeg: -90,
        thighLen: 18,
        shinLen: 20,
        handL: [f.lhx, f.lhy],
        handR: [f.rhx, f.rhy],
        footL: [f.lfx, f.lfy],
        footR: [f.rfx, f.rfy],
        armBendL: -1,
        armBendR: 1,
        legPoleL: [CENTER_X - 15, f.py + 12],
        legPoleR: [CENTER_X + 15, f.py + 12],
        equipment: [
          {
            kind: "climbingWall",
            wallX: 74,
            holds: [
              [96, 44],
              [142, 28],
              [98, 28],
              [144, 44],
              [108, 135],
              [132, 125],
              [108, 123],
              [132, 133],
            ],
          },
        ],
      });
    },
  },
  {
    name: "Hiking",
    slug: "hiking",
    category: "sports",
    muscleGroup: "legs",
    equipment: null,
    highlightZones: ["quads", "glutes", "calves"],
    targetMuscles: ["Quadriceps", "Glutes", "Calves", "Cardiovascular"],
    cycleMs: 1700,
    previewAt: 0.25,
    phases: [
      {
        label: "Step up",
        cue: "Shorten stride on steep inclines and lean slightly into slope",
        start: 0,
        focusAt: 0.25,
      },
      {
        label: "Drive",
        cue: "Press evenly through the whole foot onto the trail",
        start: 0.5,
        focusAt: 0.75,
      },
    ],
    steps: [
      "Lean gently forward from the ankles into the incline with core braced.",
      "Take shorter, rhythmic steps rather than over-reaching up steep grades.",
      "Plant the full foot firmly on uneven terrain before shifting weight.",
    ],
    mistakes: [
      "Taking huge steps up steep slopes and fatiguing quads early",
      "Hunching the upper back while looking straight down",
    ],
    sample: (t) => {
      const th = t * Math.PI * 2;
      const s = Math.sin(th);
      const c = Math.cos(th);
      const nfX = 118 + s * 17;
      const ffX = 118 - s * 17;
      const groundAt = (x: number) => 136 - (x - CENTER_X) * 0.26;
      return buildSidePose({
        hip: [118, 90 + Math.abs(c) * 2],
        torsoAngleDeg: -76,
        facing: 1,
        nearHand: [124 - s * 16, 82],
        farHand: [120 + s * 16, 80],
        nearFoot: [nfX, groundAt(nfX) - Math.max(0, c) * 6],
        farFoot: [ffX, groundAt(ffX) - Math.max(0, -c) * 6],
        armBend: 1,
        legBend: -1,
        nearFootAngleDeg: -12,
        farFootAngleDeg: -12,
        equipment: [{ kind: "inclineGround", slopeDeg: -14, stridePhase: t }],
      });
    },
  },
];
