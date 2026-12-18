export const STAGE_WIDTH = 240;
export const STAGE_HEIGHT = 180;
export const FLOOR_Y = 154;
export const CENTER_X = 120;

export const TORSO_LEN = 38;
export const UPPER_ARM = 21;
export const FOREARM = 20;
export const THIGH = 27;
export const SHIN = 26;
export const HEAD_RADIUS = 8.5;
export const FOOT_LEN = 9;

export type Point = readonly [number, number];
export type ViewAngle = "side" | "front";

export type MuscleZone =
  | "chest"
  | "back"
  | "shoulders"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "biceps"
  | "triceps"
  | "core"
  | "full";

export type EquipmentSpec =
  | { kind: "mat"; x1?: number; x2?: number; y?: number }
  | {
      kind: "bench";
      variant: "flat" | "incline" | "upright" | "thrust" | "flatTop";
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      seatX?: number;
      backAngleDeg?: number;
    }
  | {
      kind: "barbell";
      mode: "side" | "front";
      left: Point;
      right: Point;
      plateRadius?: number;
    }
  | {
      kind: "dumbbells";
      left?: Point;
      right?: Point;
      angleL?: number;
      angleR?: number;
      size?: "sm" | "md";
    }
  | { kind: "kettlebell"; center: Point; angleDeg?: number }
  | { kind: "pullupBar"; y: number; x1?: number; x2?: number; uprights?: boolean }
  | { kind: "dipBars"; x1: number; x2: number; y: number }
  | {
      kind: "cable";
      anchor: Point;
      anchorR?: Point;
      handleL: Point;
      handleR?: Point;
      towerX?: number;
      seat?: boolean;
      kneePad?: Point;
    }
  | {
      kind: "legMachine";
      variant: "press" | "curl" | "extension";
      sledCenter?: Point;
      leverPivot?: Point;
      leverTip?: Point;
      seatX?: number;
      seatY?: number;
    }
  | { kind: "stepBlock"; x: number; width: number; height: number }
  | { kind: "abWheel"; center: Point; rotationDeg?: number }
  | { kind: "foamRoller"; center: Point; radius?: number }
  | {
      kind: "bike";
      crank: Point;
      pedalNear: Point;
      pedalFar: Point;
      seat: Point;
      handlebar: Point;
    }
  | {
      kind: "rower";
      seatX: number;
      flywheelX?: number;
      handle: Point;
      footY?: number;
    }
  | { kind: "stairs"; baseX?: number; stepOffset?: number }
  | { kind: "jumpRope"; handL: Point; handR: Point; phase: number }
  | { kind: "water"; y: number; wavePhase?: number }
  | {
      kind: "ball";
      variant: "basketball" | "soccer";
      center: Point;
      radius?: number;
      rotationDeg?: number;
    }
  | { kind: "racket"; hand: Point; angleDeg: number }
  | { kind: "climbingWall"; holds: readonly Point[]; wallX?: number }
  | { kind: "inclineGround"; slopeDeg: number; stridePhase?: number };

export type GuideCueOverlay =
  | { kind: "line"; from: Point; to: Point }
  | { kind: "arc"; path: string }
  | { kind: "pulse"; center: Point; radius?: number };

export interface LimbRig {
  view: ViewAngle;
  facing?: 1 | -1;
  showFarArm?: boolean;
  showFarLeg?: boolean;
  head: Point;
  neck: Point;
  shoulderL: Point;
  shoulderR: Point;
  elbowL: Point;
  elbowR: Point;
  handL: Point;
  handR: Point;
  hipL: Point;
  hipR: Point;
  kneeL: Point;
  kneeR: Point;
  ankleL: Point;
  ankleR: Point;
  footL: Point;
  footR: Point;
  equipment?: readonly EquipmentSpec[];
  guide?: GuideCueOverlay;
  pulse?: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpPoint(a: Point, b: Point, t: number): Point {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

export function easeInOutSine(u: number): number {
  const x = clamp(u, 0, 1);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

export function easeInOutCubic(u: number): number {
  const x = clamp(u, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function pointFrom(origin: Point, angleDeg: number, len: number): Point {
  const rad = (angleDeg * Math.PI) / 180;
  return [origin[0] + Math.cos(rad) * len, origin[1] + Math.sin(rad) * len];
}

export interface TwoBoneSolution {
  joint: Point;
  end: Point;
}

/**
 * Exact 2D law-of-cosines inverse kinematics with safe reach clamping so
 * bone lengths remain invariant and zero-distance or over-extended targets
 * never produce NaN.
 */
export function solveTwoBoneIK(
  root: Point,
  target: Point,
  len1: number,
  len2: number,
  bend: 1 | -1
): TwoBoneSolution {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const rawDist = Math.hypot(dx, dy);

  const minReach = Math.abs(len1 - len2) + 0.5;
  const maxReach = len1 + len2 - 0.5;

  const ux = rawDist < 1e-4 ? 0 : dx / rawDist;
  const uy = rawDist < 1e-4 ? 1 : dy / rawDist;
  const dist = clamp(rawDist, minReach, maxReach);

  const cosAngle = clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1
  );
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  const px = -uy;
  const py = ux;

  const joint: Point = [
    root[0] + (ux * cosAngle + bend * px * sinAngle) * len1,
    root[1] + (uy * cosAngle + bend * py * sinAngle) * len1,
  ];
  const end: Point = [root[0] + ux * dist, root[1] + uy * dist];

  return { joint, end };
}

/**
 * Evaluates both bend directions of solveTwoBoneIK and selects the joint
 * solution closer to poleTarget.
 */
export function solveTwoBoneIKToward(
  root: Point,
  target: Point,
  len1: number,
  len2: number,
  poleTarget: Point
): TwoBoneSolution {
  const pos = solveTwoBoneIK(root, target, len1, len2, 1);
  const neg = solveTwoBoneIK(root, target, len1, len2, -1);
  const dPos = Math.hypot(
    pos.joint[0] - poleTarget[0],
    pos.joint[1] - poleTarget[1]
  );
  const dNeg = Math.hypot(
    neg.joint[0] - poleTarget[0],
    neg.joint[1] - poleTarget[1]
  );
  return dPos <= dNeg ? pos : neg;
}

export type Keyframe<T extends Record<string, number>> = { at: number } & T;

/**
 * Smoothly loops a numeric keyframe timeline over t in [0, 1), wrapping the
 * final frame back to the opening frame cleanly.
 */
export function sampleTimeline<T extends Record<string, number>>(
  keyframes: readonly Keyframe<T>[],
  t: number,
  easing: (u: number) => number = easeInOutSine
): T {
  const norm = ((t % 1) + 1) % 1;
  if (keyframes.length === 0) {
    throw new Error("sampleTimeline requires at least one keyframe");
  }
  if (keyframes.length === 1) {
    const single = { ...keyframes[0] } as Record<string, number>;
    delete single.at;
    return single as T;
  }

  let prev = keyframes[keyframes.length - 1];
  let next = keyframes[0];
  let prevAt = prev.at - 1;
  let nextAt = next.at;

  for (let i = 0; i < keyframes.length; i += 1) {
    const curr = keyframes[i];
    const nxt = keyframes[(i + 1) % keyframes.length];
    const start = curr.at;
    const end = i === keyframes.length - 1 ? nxt.at + 1 : nxt.at;
    if (norm >= start && norm <= end) {
      prev = curr;
      next = nxt;
      prevAt = start;
      nextAt = end;
      break;
    }
  }

  const span = Math.max(1e-5, nextAt - prevAt);
  const localU = easing((norm - prevAt) / span);
  const result: Record<string, number> = {};

  for (const key of Object.keys(prev)) {
    if (key === "at") continue;
    const a = prev[key];
    const b = next[key];
    result[key] = lerp(a, b, localU);
  }

  return result as T;
}

export type EquipmentProvider =
  | readonly EquipmentSpec[]
  | ((rig: Omit<LimbRig, "equipment">) => readonly EquipmentSpec[]);

export interface SidePoseSpec {
  hip: Point;
  /** Degrees from hip to shoulder: -90 upright, 0 horizontal right, 180 horizontal left. */
  torsoAngleDeg: number;
  torsoLen?: number;
  facing?: 1 | -1;
  showFarArm?: boolean;
  showFarLeg?: boolean;
  headTiltDeg?: number;
  headOffset?: Point;
  nearHand: Point;
  farHand?: Point;
  nearFoot: Point;
  farFoot?: Point;
  armBend: 1 | -1;
  farArmBend?: 1 | -1;
  legBend: 1 | -1;
  farLegBend?: 1 | -1;
  nearFootAngleDeg?: number;
  farFootAngleDeg?: number;
  equipment?: EquipmentProvider;
  guide?: GuideCueOverlay;
  pulse?: number;
}

/**
 * Builds a 2D side-profile LimbRig.
 * R is the foreground near side; L is the background far side (shown only
 * when farHand / farFoot are supplied or explicitly enabled).
 */
export function buildSidePose(spec: SidePoseSpec): LimbRig {
  const facing = spec.facing ?? 1;
  const torsoLen = spec.torsoLen ?? TORSO_LEN;
  const showFarArm = spec.showFarArm ?? Boolean(spec.farHand);
  const showFarLeg = spec.showFarLeg ?? Boolean(spec.farFoot);
  const shoulderCenter = pointFrom(spec.hip, spec.torsoAngleDeg, torsoLen);

  const neck = pointFrom(
    shoulderCenter,
    spec.torsoAngleDeg + (spec.headTiltDeg ?? 0) * 0.4,
    5.5
  );
  const rawHead = pointFrom(
    shoulderCenter,
    spec.torsoAngleDeg + (spec.headTiltDeg ?? 0),
    15
  );
  const head: Point = spec.headOffset
    ? [rawHead[0] + spec.headOffset[0], rawHead[1] + spec.headOffset[1]]
    : rawHead;

  const shoulderR: Point = [shoulderCenter[0] + facing * 1, shoulderCenter[1] + 1];
  const shoulderL: Point = showFarArm
    ? [shoulderCenter[0] - facing * 2.5, shoulderCenter[1] - 2]
    : shoulderR;
  const hipR: Point = [spec.hip[0] + facing * 0.8, spec.hip[1] + 0.8];
  const hipL: Point = showFarLeg
    ? [spec.hip[0] - facing * 2, spec.hip[1] - 1.5]
    : hipR;

  const armNear = solveTwoBoneIK(
    shoulderR,
    spec.nearHand,
    UPPER_ARM,
    FOREARM,
    spec.armBend
  );
  const armFar = spec.farHand
    ? solveTwoBoneIK(
        shoulderL,
        spec.farHand,
        UPPER_ARM,
        FOREARM,
        spec.farArmBend ?? spec.armBend
      )
    : armNear;

  const legNear = solveTwoBoneIK(hipR, spec.nearFoot, THIGH, SHIN, spec.legBend);
  const legFar = spec.farFoot
    ? solveTwoBoneIK(
        hipL,
        spec.farFoot,
        THIGH,
        SHIN,
        spec.farLegBend ?? spec.legBend
      )
    : legNear;

  const defaultFootDeg = facing === 1 ? 8 : 172;
  const footR = pointFrom(
    legNear.end,
    spec.nearFootAngleDeg ?? defaultFootDeg,
    FOOT_LEN
  );
  const footL = spec.farFoot
    ? pointFrom(legFar.end, spec.farFootAngleDeg ?? defaultFootDeg, FOOT_LEN)
    : footR;

  const baseRig: Omit<LimbRig, "equipment"> = {
    view: "side",
    facing,
    showFarArm,
    showFarLeg,
    head,
    neck,
    shoulderL,
    shoulderR,
    elbowL: armFar.joint,
    elbowR: armNear.joint,
    handL: armFar.end,
    handR: armNear.end,
    hipL,
    hipR,
    kneeL: legFar.joint,
    kneeR: legNear.joint,
    ankleL: legFar.end,
    ankleR: legNear.end,
    footL,
    footR,
    guide: spec.guide,
    pulse: spec.pulse,
  };

  const equipment =
    typeof spec.equipment === "function" ? spec.equipment(baseRig) : spec.equipment;

  return {
    ...baseRig,
    equipment,
  };
}

export interface FrontPoseSpec {
  pelvis: Point;
  /** Degrees from pelvis to upper chest: -90 upright. */
  torsoAngleDeg?: number;
  torsoLen?: number;
  shoulderHalfWidth?: number;
  hipHalfWidth?: number;
  headOffset?: Point;
  handL: Point;
  handR: Point;
  footL: Point;
  footR: Point;
  armBendL?: 1 | -1;
  armBendR?: 1 | -1;
  legBendL?: 1 | -1;
  legBendR?: 1 | -1;
  armPoleL?: Point;
  armPoleR?: Point;
  legPoleL?: Point;
  legPoleR?: Point;
  seated?: boolean;
  thighLen?: number;
  shinLen?: number;
  footLOut?: number;
  footROut?: number;
  equipment?: EquipmentProvider;
  guide?: GuideCueOverlay;
  pulse?: number;
}

/**
 * Builds a symmetric or asymmetric front-facing LimbRig.
 */
export function buildFrontPose(spec: FrontPoseSpec): LimbRig {
  const torsoAngle = spec.torsoAngleDeg ?? -90;
  const torsoLen = spec.torsoLen ?? TORSO_LEN;
  const shoulderHalf = spec.shoulderHalfWidth ?? 13.5;
  const hipHalf = spec.hipHalfWidth ?? 8.5;

  const chest = pointFrom(spec.pelvis, torsoAngle, torsoLen);
  const rad = ((torsoAngle + 90) * Math.PI) / 180;
  const rx = Math.cos(rad);
  const ry = Math.sin(rad);

  const shoulderL: Point = [chest[0] - rx * shoulderHalf, chest[1] - ry * shoulderHalf];
  const shoulderR: Point = [chest[0] + rx * shoulderHalf, chest[1] + ry * shoulderHalf];
  const hipL: Point = [spec.pelvis[0] - rx * hipHalf, spec.pelvis[1] - ry * hipHalf];
  const hipR: Point = [spec.pelvis[0] + rx * hipHalf, spec.pelvis[1] + ry * hipHalf];

  const neck = pointFrom(chest, torsoAngle, 5.5);
  const rawHead = pointFrom(chest, torsoAngle, 15);
  const head: Point = spec.headOffset
    ? [rawHead[0] + spec.headOffset[0], rawHead[1] + spec.headOffset[1]]
    : rawHead;

  const armL =
    spec.armBendL !== undefined
      ? solveTwoBoneIK(shoulderL, spec.handL, UPPER_ARM, FOREARM, spec.armBendL)
      : solveTwoBoneIKToward(
          shoulderL,
          spec.handL,
          UPPER_ARM,
          FOREARM,
          spec.armPoleL ?? [shoulderL[0] - 42, shoulderL[1] + 24]
        );
  const armR =
    spec.armBendR !== undefined
      ? solveTwoBoneIK(shoulderR, spec.handR, UPPER_ARM, FOREARM, spec.armBendR)
      : solveTwoBoneIKToward(
          shoulderR,
          spec.handR,
          UPPER_ARM,
          FOREARM,
          spec.armPoleR ?? [shoulderR[0] + 42, shoulderR[1] + 24]
        );

  const thighLen = spec.thighLen ?? (spec.seated ? 14 : THIGH);
  const shinLen = spec.shinLen ?? (spec.seated ? 24 : SHIN);

  const legL =
    spec.legBendL !== undefined
      ? solveTwoBoneIK(hipL, spec.footL, thighLen, shinLen, spec.legBendL)
      : spec.legPoleL || spec.seated
        ? solveTwoBoneIKToward(
            hipL,
            spec.footL,
            thighLen,
            shinLen,
            spec.legPoleL ?? [hipL[0] - 8, hipL[1] + 10]
          )
        : solveTwoBoneIK(hipL, spec.footL, thighLen, shinLen, 1);

  const legR =
    spec.legBendR !== undefined
      ? solveTwoBoneIK(hipR, spec.footR, thighLen, shinLen, spec.legBendR)
      : spec.legPoleR || spec.seated
        ? solveTwoBoneIKToward(
            hipR,
            spec.footR,
            thighLen,
            shinLen,
            spec.legPoleR ?? [hipR[0] + 8, hipR[1] + 10]
          )
        : solveTwoBoneIK(hipR, spec.footR, thighLen, shinLen, -1);

  const footL: Point = [legL.end[0] - (spec.footLOut ?? 5), legL.end[1] + 2];
  const footR: Point = [legR.end[0] + (spec.footROut ?? 5), legR.end[1] + 2];

  const baseRig: Omit<LimbRig, "equipment"> = {
    view: "front",
    head,
    neck,
    shoulderL,
    shoulderR,
    elbowL: armL.joint,
    elbowR: armR.joint,
    handL: armL.end,
    handR: armR.end,
    hipL,
    hipR,
    kneeL: legL.joint,
    kneeR: legR.joint,
    ankleL: legL.end,
    ankleR: legR.end,
    footL,
    footR,
    guide: spec.guide,
    pulse: spec.pulse,
  };

  const equipment =
    typeof spec.equipment === "function" ? spec.equipment(baseRig) : spec.equipment;

  return {
    ...baseRig,
    equipment,
  };
}
