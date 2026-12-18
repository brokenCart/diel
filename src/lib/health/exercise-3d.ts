import {
  CENTER_X,
  type EquipmentSpec,
  FLOOR_Y,
  FOREARM,
  type LimbRig,
  type MuscleZone,
  type Point,
  UPPER_ARM,
  type ViewAngle,
} from "@/lib/health/exercise-kinematics";

/** Three-dimensional point relative to the centered figure turntable origin in X/Z, SVG pixels in Y. */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Camera orbit angles in degrees around the exercise turntable center. */
export interface CameraAngles {
  /** Horizontal orbit around vertical Y axis (-90 = Front, -36 = 3/4, 0 = Side, +90 = Back). */
  readonly yawDeg: number;
  /** Vertical tilt around horizontal X axis (-14..34 deg). */
  readonly pitchDeg: number;
}

export type ViewPresetId = "front" | "threeQuarter" | "side" | "back";

export interface ViewPreset {
  readonly id: ViewPresetId;
  readonly label: string;
  readonly camera: CameraAngles;
}

export const VIEW_PRESETS: readonly ViewPreset[] = [
  { id: "front", label: "Front", camera: { yawDeg: -90, pitchDeg: 8 } },
  { id: "threeQuarter", label: "3/4", camera: { yawDeg: -36, pitchDeg: 10 } },
  { id: "side", label: "Side", camera: { yawDeg: 0, pitchDeg: 0 } },
  { id: "back", label: "Back", camera: { yawDeg: 90, pitchDeg: 8 } },
] as const;

export interface ProjectedPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
}

export type Equipment3D =
  | { kind: "mat"; corners: readonly [Vec3, Vec3, Vec3, Vec3] }
  | { kind: "line"; a: Vec3; b: Vec3; width: number; role: "bg" | "fg"; accent?: boolean; opacity?: number }
  | { kind: "capsule"; a: Vec3; b: Vec3; width: number; role: "bg" | "fg"; fill?: "exercise" | "secondary" | "card" | "fill" }
  | { kind: "quad"; corners: readonly [Vec3, Vec3, Vec3, Vec3]; role: "bg" | "fg"; fill: "card" | "fill" | "water" | "wall" | "exercise"; strokeWidth?: number; opacity?: number }
  | { kind: "disc"; center: Vec3; normal: Vec3; radius: number; role: "bg" | "fg"; variant: "plate" | "wheel" | "ball" | "hold"; basketball?: boolean }
  | { kind: "polyline"; points: readonly Vec3[]; role: "bg" | "fg"; width: number; accent?: boolean; opacity?: number }
  | { kind: "racketHead"; center: Vec3; axisU: Vec3; axisV: Vec3; role: "bg" | "fg" };

export interface MuscleTarget3D {
  readonly zone: MuscleZone;
  readonly points: readonly Vec3[];
  readonly kind: "capsule" | "ellipse" | "deltoid";
  readonly width: number;
  readonly radiusY?: number;
}

export interface Guide3D {
  readonly kind: "line" | "arc" | "pulse";
  readonly points: readonly Vec3[];
  readonly radius?: number;
}

export interface Rig3D {
  readonly view: ViewAngle;
  readonly facing: 1 | -1;
  readonly pivotY: number;
  readonly head: Vec3;
  readonly neck: Vec3;
  readonly shoulderL: Vec3;
  readonly shoulderR: Vec3;
  readonly elbowL: Vec3;
  readonly elbowR: Vec3;
  readonly handL: Vec3;
  readonly handR: Vec3;
  readonly hipL: Vec3;
  readonly hipR: Vec3;
  readonly kneeL: Vec3;
  readonly kneeR: Vec3;
  readonly ankleL: Vec3;
  readonly ankleR: Vec3;
  readonly footL: Vec3;
  readonly footR: Vec3;
  readonly forwardDir: Vec3;
  readonly hasWater: boolean;
  readonly hasIncline: boolean;
  readonly hasWall: boolean;
  readonly equipment: readonly Equipment3D[];
  readonly guide: Guide3D | null;
  readonly pulse: number;
}

const DEFAULT_PIVOT_Y = 104;
const CAMERA_FOCAL = 520;
const MIN_PITCH_DEG = -14;
const MAX_PITCH_DEG = 34;

/** Wraps an angle in degrees into [-180, 180). */
export function normalizeYaw(deg: number): number {
  const wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

/** Returns the signed shortest angular delta in [-180, 180) from one yaw to another. */
export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return normalizeYaw(toDeg - fromDeg);
}

/** Clamps vertical orbit pitch within ergonomic viewing limits. */
export function clampPitch(pitchDeg: number): number {
  return Math.max(MIN_PITCH_DEG, Math.min(MAX_PITCH_DEG, pitchDeg));
}

/** Returns the starting 3D camera angles for a guide's authoring view. */
export function getDefaultCamera(view: ViewAngle, guideSlug?: string): CameraAngles {
  if (guideSlug === "dumbbell-fly" || guideSlug === "russian-twist") {
    return { yawDeg: -36, pitchDeg: 10 };
  }
  if (view === "front") {
    return { yawDeg: -90, pitchDeg: 8 };
  }
  return { yawDeg: -36, pitchDeg: 10 };
}

/** Projects a 3D world point through yaw + pitch camera orbit with gentle perspective. */
export function projectPoint3D(
  pt: Vec3,
  camera: CameraAngles,
  pivotY = DEFAULT_PIVOT_Y
): ProjectedPoint {
  const yaw = (camera.yawDeg * Math.PI) / 180;
  const pitch = (clampPitch(camera.pitchDeg) * Math.PI) / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const dx = pt.x;
  const dy = pt.y - pivotY;
  const dz = pt.z;

  const x1 = dx * cosY + dz * sinY;
  const z1 = -dx * sinY + dz * cosY;

  const y2 = dy * cosP + z1 * sinP;
  const z2 = -dy * sinP + z1 * cosP;

  const scale = CAMERA_FOCAL / Math.max(140, CAMERA_FOCAL - z2);
  return {
    x: CENTER_X + x1 * scale,
    y: pivotY + y2 * scale,
    z: z2,
    scale,
  };
}

interface SideWidthProfile {
  readonly shoulderZ: number;
  readonly elbowZ: number;
  readonly handZ: number;
  readonly hipZ: number;
  readonly kneeZ: number;
  readonly footZ: number;
  readonly rearFlareFactor?: number;
}

const DEFAULT_SIDE_PROFILE: SideWidthProfile = {
  shoulderZ: 13.5,
  elbowZ: 15,
  handZ: 15,
  hipZ: 8.5,
  kneeZ: 10,
  footZ: 9.5,
};

const SIDE_PROFILES: Readonly<Record<string, Partial<SideWidthProfile>>> = {
  "back-squat": { elbowZ: 21, handZ: 21.5, kneeZ: 14, footZ: 12.5 },
  "front-squat": { elbowZ: 14, handZ: 13.5, kneeZ: 14, footZ: 12.5 },
  "goblet-squat": { elbowZ: 11.5, handZ: 4.5, kneeZ: 14, footZ: 12.5 },
  "barbell-bench-press": { elbowZ: 18.5, handZ: 19.5, footZ: 11.5 },
  "incline-dumbbell-press": { elbowZ: 17.5, handZ: 17, footZ: 11 },
  "dumbbell-bench-press": { elbowZ: 18, handZ: 17.5, footZ: 11 },
  "push-up": { elbowZ: 17, handZ: 16.5, footZ: 8 },
  "chest-dip": { elbowZ: 18, handZ: 17.5, footZ: 7 },
  dip: { elbowZ: 17.5, handZ: 17, footZ: 7 },
  "overhead-press": { elbowZ: 17.5, handZ: 18, footZ: 10 },
  "rear-delt-fly": { elbowZ: 17, handZ: 16, rearFlareFactor: 0.2 },
  "barbell-row": { elbowZ: 18, handZ: 18.5, kneeZ: 11, footZ: 10.5 },
  "dumbbell-row": { elbowZ: 15.5, handZ: 14.5, kneeZ: 10, footZ: 10 },
  "seated-cable-row": { elbowZ: 13, handZ: 6.5, kneeZ: 10, footZ: 9.5 },
  deadlift: { elbowZ: 15.5, handZ: 16, kneeZ: 11.5, footZ: 11 },
  "romanian-deadlift": { elbowZ: 15.5, handZ: 16, kneeZ: 10, footZ: 9.5 },
  "face-pull": { elbowZ: 16, handZ: 11 },
  "barbell-curl": { elbowZ: 14.5, handZ: 15.5 },
  "dumbbell-curl": { elbowZ: 14.5, handZ: 15 },
  "hammer-curl": { elbowZ: 14.5, handZ: 15 },
  "tricep-pushdown": { elbowZ: 13.5, handZ: 7.5 },
  "skull-crusher": { elbowZ: 11.5, handZ: 8.5, footZ: 11 },
  "overhead-tricep-extension": { elbowZ: 10.5, handZ: 4.5 },
  "leg-press": { kneeZ: 11.5, footZ: 11, elbowZ: 15, handZ: 15.5 },
  "bulgarian-split-squat": { kneeZ: 9.5, footZ: 9.5 },
  "walking-lunge": { kneeZ: 9.5, footZ: 9.5 },
  "leg-curl": { kneeZ: 10.5, footZ: 10 },
  "leg-extension": { kneeZ: 10.5, footZ: 10 },
  "hip-thrust": { kneeZ: 12, footZ: 11.5, elbowZ: 15, handZ: 15 },
  "standing-calf-raise": { elbowZ: 14, handZ: 13.5, footZ: 9.5 },
  plank: { elbowZ: 14, handZ: 12, footZ: 7.5 },
  "hanging-leg-raise": { elbowZ: 17, handZ: 17, kneeZ: 9, footZ: 8.5 },
  "cable-crunch": { elbowZ: 11, handZ: 6.5, kneeZ: 10.5, footZ: 10 },
  "ab-wheel-rollout": { elbowZ: 10.5, handZ: 6, kneeZ: 10, footZ: 9.5 },
  "kettlebell-swing": { elbowZ: 11, handZ: 4.5, kneeZ: 13.5, footZ: 12.5 },
  "farmer-carry": { elbowZ: 16, handZ: 17.5, kneeZ: 9.5, footZ: 9.5 },
  "clean-and-press": { elbowZ: 17.5, handZ: 18, kneeZ: 12.5, footZ: 11.5 },
  burpee: { elbowZ: 15.5, handZ: 15.5, footZ: 8.5 },
  running: { elbowZ: 14.5, handZ: 13.5, kneeZ: 9.5, footZ: 9 },
  cycling: { elbowZ: 14, handZ: 13.5, kneeZ: 10, footZ: 9.5 },
  rowing: { elbowZ: 13.5, handZ: 8, kneeZ: 9.5, footZ: 9 },
  swimming: { elbowZ: 15, handZ: 13, kneeZ: 7.5, footZ: 7 },
  walking: { elbowZ: 14.5, handZ: 13.5, kneeZ: 9, footZ: 9 },
  "stair-climber": { elbowZ: 15, handZ: 14.5, kneeZ: 9.5, footZ: 9.5 },
  basketball: { elbowZ: 14, handZ: 11 },
  tennis: { elbowZ: 15, handZ: 14 },
};

function dist2D(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerpNum(a.x, b.x, t),
    y: lerpNum(a.y, b.y, t),
    z: lerpNum(a.z, b.z, t),
  };
}

function v3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

function addVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function subVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function normalizeVec3(v: Vec3, fallback: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-5) return fallback;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function sidePt(pt: Point, pivotX: number, z: number): Vec3 {
  return { x: pt[0] - pivotX, y: pt[1], z };
}

function frontPt(pt: Point, xDepth: number): Vec3 {
  return { x: xDepth, y: pt[1], z: CENTER_X - pt[0] };
}

function quadOnY(x1: number, x2: number, y: number, zHalf: number): readonly [Vec3, Vec3, Vec3, Vec3] {
  return [
    v3(x1, y, -zHalf),
    v3(x2, y, -zHalf),
    v3(x2, y, zHalf),
    v3(x1, y, zHalf),
  ];
}

function pointFromVec3XZ(origin: Vec3, angleDeg: number, dist: number): Vec3 {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: origin.x + Math.cos(rad) * dist,
    y: origin.y + Math.sin(rad) * dist,
    z: origin.z,
  };
}

function liftSideEquipment(
  specs: readonly EquipmentSpec[],
  rig3: {
    pivotX: number;
    facing: 1 | -1;
    handL: Vec3;
    handR: Vec3;
    footL: Vec3;
    footR: Vec3;
    guideSlug?: string;
  }
): Equipment3D[] {
  const items: Equipment3D[] = [];
  const { pivotX, facing, handL, handR, guideSlug } = rig3;

  for (const spec of specs) {
    switch (spec.kind) {
      case "mat": {
        const x1 = clamp((spec.x1 ?? 46) - pivotX, -90, 90);
        const x2 = clamp((spec.x2 ?? 194) - pivotX, -90, 90);
        const y = spec.y ?? FLOOR_Y;
        items.push({ kind: "mat", corners: quadOnY(x1, x2, y, 20) });
        break;
      }
      case "bench": {
        const bx = (spec.x ?? 88) - pivotX;
        const by = spec.y ?? 120;
        const bw = spec.width ?? 64;
        const bz = spec.variant === "thrust" ? 15 : 10;

        if (spec.variant === "flat" || spec.variant === "flatTop") {
          const x1 = clamp(bx, -82, 82);
          const x2 = clamp(bx + bw, -82, 82);
          items.push({ kind: "quad", corners: quadOnY(x1, x2, by + 1, bz), role: "bg", fill: "fill", strokeWidth: 1.4 });
          items.push({ kind: "line", a: v3(x1, by + 2, -bz * 0.8), b: v3(x2, by + 2, -bz * 0.8), width: 6, role: "bg", opacity: 0.7 });
          items.push({ kind: "line", a: v3(x1, by + 2, bz * 0.8), b: v3(x2, by + 2, bz * 0.8), width: 6, role: "bg", opacity: 0.75 });
          for (const legZ of [-bz * 0.75, bz * 0.75]) {
            items.push({ kind: "line", a: v3(x1 + 8, by + 4, legZ), b: v3(x1 + 8, FLOOR_Y, legZ), width: 3.5, role: "bg", opacity: 0.85 });
            items.push({ kind: "line", a: v3(x2 - 8, by + 4, legZ), b: v3(x2 - 8, FLOOR_Y, legZ), width: 3.5, role: "bg", opacity: 0.85 });
          }
        } else if (spec.variant === "incline" || spec.variant === "upright") {
          const seatX = (spec.seatX ?? 124) - pivotX;
          const seatEndX = seatX + 20 * facing;
          const angle = ((spec.backAngleDeg ?? 50) * Math.PI) / 180;
          const backLen = 40;
          const bx2 = seatX - Math.cos(angle) * backLen * facing;
          const by2 = by - Math.sin(angle) * backLen;
          // Seat cushion & slanted backrest
          items.push({
            kind: "quad",
            corners: quadOnY(Math.min(seatX, seatEndX), Math.max(seatX, seatEndX), by + 1, bz),
            role: "bg",
            fill: "fill",
            strokeWidth: 1.4,
          });
          items.push({
            kind: "quad",
            corners: [v3(seatX, by, -bz), v3(bx2, by2, -bz), v3(bx2, by2, bz), v3(seatX, by, bz)],
            role: "bg",
            fill: "fill",
            strokeWidth: 1.4,
          });
          items.push({ kind: "line", a: v3(seatX + 4 * facing, by + 2, -bz * 0.6), b: v3(seatX + 4 * facing, FLOOR_Y, -bz * 0.6), width: 3.5, role: "bg", opacity: 0.85 });
          items.push({ kind: "line", a: v3(seatX + 4 * facing, by + 2, bz * 0.6), b: v3(seatX + 4 * facing, FLOOR_Y, bz * 0.6), width: 3.5, role: "bg", opacity: 0.85 });
        } else {
          // Hip thrust box / bench
          const h = spec.height ?? FLOOR_Y - by;
          const x1 = clamp(bx, -82, 82);
          const x2 = clamp(bx + bw, -82, 82);
          items.push({
            kind: "quad",
            corners: quadOnY(x1, x2, by, bz),
            role: "bg",
            fill: "fill",
            strokeWidth: 1.4,
          });
          items.push({
            kind: "quad",
            corners: [v3(x2, by, -bz), v3(x2, by + h, -bz), v3(x2, by + h, bz), v3(x2, by, bz)],
            role: "bg",
            fill: "card",
            strokeWidth: 1.3,
          });
          items.push({
            kind: "quad",
            corners: [v3(x1, by, bz), v3(x2, by, bz), v3(x2, by + h, bz), v3(x1, by + h, bz)],
            role: "bg",
            fill: "card",
            strokeWidth: 1.2,
          });
        }
        break;
      }
      case "barbell": {
        const midX = (handL.x + handR.x) * 0.5;
        const midY = (handL.y + handR.y) * 0.5;
        const r = spec.plateRadius ?? 11.5;
        const sleeveZ = guideSlug === "back-squat" || guideSlug === "front-squat" || guideSlug === "deadlift" || guideSlug === "barbell-bench-press" ? 31 : 27;
        const collarZ = sleeveZ - 4.5;
        const barAxis = normalizeVec3(subVec3(handR, handL), v3(0, 0, 1));
        const endL = v3(midX - barAxis.x * sleeveZ, midY - barAxis.y * sleeveZ, -sleeveZ);
        const endR = v3(midX + barAxis.x * sleeveZ, midY + barAxis.y * sleeveZ, sleeveZ);
        const plateCenterL = v3(midX - barAxis.x * collarZ, midY - barAxis.y * collarZ, -collarZ);
        const plateCenterR = v3(midX + barAxis.x * collarZ, midY + barAxis.y * collarZ, collarZ);
        items.push({ kind: "line", a: endL, b: endR, width: 2.8, role: "fg", accent: true });
        items.push({ kind: "disc", center: plateCenterL, normal: barAxis, radius: r, role: "fg", variant: "plate" });
        items.push({ kind: "disc", center: plateCenterR, normal: barAxis, radius: r, role: "fg", variant: "plate" });
        break;
      }
      case "dumbbells": {
        const halfLen = spec.size === "sm" ? 4.5 : 6;
        const headW = spec.size === "sm" ? 4.5 : 6;
        const targets: Vec3[] = [];
        if (spec.left && spec.right) {
          targets.push(handL, handR);
        } else if (spec.left || spec.right) {
          // Many bilateral side-view rigs supply one or both points; mirror onto both 3D hands
          targets.push(handL, handR);
        }
        for (const h of targets) {
          const a = v3(h.x, h.y, h.z - halfLen);
          const b = v3(h.x, h.y, h.z + halfLen);
          items.push({ kind: "capsule", a, b, width: 2.4, role: "fg", fill: "exercise" });
          items.push({
            kind: "disc",
            center: v3(h.x, h.y, h.z - halfLen + 0.8),
            normal: v3(0, 0, 1),
            radius: headW * 0.55,
            role: "fg",
            variant: "plate",
          });
          items.push({
            kind: "disc",
            center: v3(h.x, h.y, h.z + halfLen - 0.8),
            normal: v3(0, 0, 1),
            radius: headW * 0.55,
            role: "fg",
            variant: "plate",
          });
        }
        break;
      }
      case "kettlebell": {
        const handleCenter = lerpVec3(handL, handR, 0.5);
        const angleRad = (((spec.angleDeg ?? 90) * Math.PI) / 180);
        const bellCenter = v3(
          handleCenter.x + Math.cos(angleRad) * 9,
          handleCenter.y + Math.sin(angleRad) * 9,
          handleCenter.z
        );
        items.push({ kind: "line", a: handleCenter, b: bellCenter, width: 3.4, role: "fg", accent: true });
        items.push({ kind: "disc", center: bellCenter, normal: v3(0, 0, 1), radius: 6.2, role: "fg", variant: "ball" });
        break;
      }
      case "pullupBar": {
        const by = spec.y;
        const barX = ((spec.x1 ?? 84) + (spec.x2 ?? 156)) * 0.5 - pivotX;
        const spanZ = 30;
        items.push({ kind: "line", a: v3(barX, by, -spanZ), b: v3(barX, by, spanZ), width: 3.2, role: "bg" });
        if (spec.uprights !== false) {
          items.push({ kind: "line", a: v3(barX, by, -spanZ), b: v3(barX, FLOOR_Y, -spanZ), width: 2.8, role: "bg", opacity: 0.72 });
          items.push({ kind: "line", a: v3(barX, by, spanZ), b: v3(barX, FLOOR_Y, spanZ), width: 2.8, role: "bg", opacity: 0.72 });
        }
        break;
      }
      case "dipBars": {
        const x1 = clamp(spec.x1 - pivotX, -75, 75);
        const x2 = clamp(spec.x2 - pivotX, -75, 75);
        const railZ = 17;
        for (const z of [-railZ, railZ]) {
          items.push({ kind: "line", a: v3(x1, spec.y, z), b: v3(x2, spec.y, z), width: 3, role: "bg" });
          items.push({ kind: "line", a: v3(x1 + 3, spec.y, z), b: v3(x1 + 3, FLOOR_Y, z), width: 2.6, role: "bg", opacity: 0.65 });
          items.push({ kind: "line", a: v3(x2 - 3, spec.y, z), b: v3(x2 - 3, FLOOR_Y, z), width: 2.6, role: "bg", opacity: 0.65 });
        }
        break;
      }
      case "cable": {
        const ax = spec.anchor[0] - pivotX;
        const ay = spec.anchor[1];
        const tx = (spec.towerX ?? spec.anchor[0]) - pivotX;
        const towerSpanZ = 10;
        items.push({ kind: "line", a: v3(tx, 26, -towerSpanZ), b: v3(tx, FLOOR_Y, -towerSpanZ), width: 3, role: "bg", opacity: 0.55 });
        items.push({ kind: "line", a: v3(tx, 26, towerSpanZ), b: v3(tx, FLOOR_Y, towerSpanZ), width: 3, role: "bg", opacity: 0.55 });
        items.push({ kind: "line", a: v3(tx, 26, -towerSpanZ), b: v3(tx, 26, towerSpanZ), width: 3, role: "bg", opacity: 0.55 });
        items.push({ kind: "disc", center: v3(ax, ay, 0), normal: v3(0, 0, 1), radius: 3.5, role: "bg", variant: "wheel" });

        // Dual V-attachment cables to left & right hands
        const split = lerpVec3(v3(ax, ay, 0), lerpVec3(handL, handR, 0.5), 0.72);
        items.push({ kind: "line", a: v3(ax, ay, 0), b: split, width: 1.6, role: "fg", accent: true, opacity: 0.8 });
        items.push({ kind: "line", a: split, b: handL, width: 1.6, role: "fg", accent: true, opacity: 0.85 });
        items.push({ kind: "line", a: split, b: handR, width: 1.6, role: "fg", accent: true, opacity: 0.85 });

        if (spec.seat) {
          items.push({ kind: "quad", corners: quadOnY(-26, 8, 128, 9), role: "bg", fill: "fill", strokeWidth: 1.2 });
          items.push({ kind: "line", a: v3(-10, 130, -6), b: v3(-10, FLOOR_Y, -6), width: 3, role: "bg", opacity: 0.75 });
          items.push({ kind: "line", a: v3(-10, 130, 6), b: v3(-10, FLOOR_Y, 6), width: 3, role: "bg", opacity: 0.75 });
        }
        break;
      }
      case "legMachine": {
        const sx = (spec.seatX ?? 95) - pivotX;
        const sy = spec.seatY ?? 120;
        items.push({ kind: "quad", corners: quadOnY(sx - 12, sx + 12, sy, 11), role: "bg", fill: "fill", strokeWidth: 1.3 });
        items.push({ kind: "line", a: v3(sx - 10, sy - 26, -10), b: v3(sx - 8, sy, -10), width: 3.5, role: "bg", opacity: 0.7 });
        items.push({ kind: "line", a: v3(sx - 10, sy - 26, 10), b: v3(sx - 8, sy, 10), width: 3.5, role: "bg", opacity: 0.7 });
        if (spec.variant === "press" && spec.sledCenter) {
          const sc = v3(spec.sledCenter[0] - pivotX, spec.sledCenter[1], 0);
          items.push({
            kind: "quad",
            corners: [
              v3(sc.x + 2, sc.y - 16, -14),
              v3(sc.x - 2, sc.y + 16, -14),
              v3(sc.x - 2, sc.y + 16, 14),
              v3(sc.x + 2, sc.y - 16, 14),
            ],
            role: "fg",
            fill: "fill",
            strokeWidth: 1.6,
          });
        } else if (spec.leverPivot && spec.leverTip) {
          const lp = v3(spec.leverPivot[0] - pivotX, spec.leverPivot[1], 0);
          const lt = v3(spec.leverTip[0] - pivotX, spec.leverTip[1], 0);
          items.push({ kind: "line", a: v3(lp.x, lp.y, -11), b: v3(lt.x, lt.y, -11), width: 2.5, role: "fg", opacity: 0.75 });
          items.push({ kind: "line", a: v3(lp.x, lp.y, 11), b: v3(lt.x, lt.y, 11), width: 2.5, role: "fg", opacity: 0.85 });
          items.push({ kind: "capsule", a: v3(lt.x, lt.y, -13), b: v3(lt.x, lt.y, 13), width: 5, role: "fg", fill: "exercise" });
        }
        break;
      }
      case "stepBlock": {
        const x1 = clamp(spec.x - pivotX, -75, 75);
        const x2 = x1 + spec.width;
        const yTop = FLOOR_Y - spec.height;
        items.push({ kind: "quad", corners: quadOnY(x1, x2, yTop, 13), role: "bg", fill: "fill", strokeWidth: 1.4 });
        items.push({
          kind: "quad",
          corners: [v3(x1, yTop, 13), v3(x2, yTop, 13), v3(x2, FLOOR_Y, 13), v3(x1, FLOOR_Y, 13)],
          role: "bg",
          fill: "card",
          strokeWidth: 1.2,
        });
        items.push({
          kind: "quad",
          corners: [v3(x2, yTop, -13), v3(x2, FLOOR_Y, -13), v3(x2, FLOOR_Y, 13), v3(x2, yTop, 13)],
          role: "bg",
          fill: "card",
          strokeWidth: 1.2,
        });
        break;
      }
      case "abWheel": {
        const wc = v3(spec.center[0] - pivotX, spec.center[1], 0);
        items.push({ kind: "capsule", a: v3(wc.x, wc.y, -11), b: v3(wc.x, wc.y, 11), width: 2.5, role: "fg", fill: "secondary" });
        items.push({ kind: "disc", center: wc, normal: v3(0, 0, 1), radius: 8.5, role: "fg", variant: "wheel" });
        break;
      }
      case "foamRoller": {
        const rc = v3(spec.center[0] - pivotX, spec.center[1], 0);
        const r = spec.radius ?? 7;
        items.push({ kind: "capsule", a: v3(rc.x, rc.y, -16), b: v3(rc.x, rc.y, 16), width: r * 1.6, role: "bg", fill: "exercise" });
        break;
      }
      case "bike": {
        const crank = v3(spec.crank[0] - pivotX, spec.crank[1], 0);
        const seat = v3(spec.seat[0] - pivotX, spec.seat[1], 0);
        const bar = v3(spec.handlebar[0] - pivotX, spec.handlebar[1], 0);
        const pn = v3(spec.pedalNear[0] - pivotX, spec.pedalNear[1], 9.5);
        const pf = v3(spec.pedalFar[0] - pivotX, spec.pedalFar[1], -9.5);
        const rearWheel = v3(crank.x - 32, FLOOR_Y - 19, 0);
        const frontWheel = v3(bar.x + 8, FLOOR_Y - 19, 0);
        items.push({ kind: "disc", center: rearWheel, normal: v3(0, 0, 1), radius: 19, role: "bg", variant: "wheel" });
        items.push({ kind: "disc", center: frontWheel, normal: v3(0, 0, 1), radius: 19, role: "bg", variant: "wheel" });
        items.push({ kind: "line", a: crank, b: seat, width: 2.5, role: "bg", opacity: 0.72 });
        items.push({ kind: "line", a: seat, b: v3(bar.x - 6, bar.y + 10, 0), width: 2.5, role: "bg", opacity: 0.72 });
        items.push({ kind: "line", a: bar, b: frontWheel, width: 2.5, role: "bg", opacity: 0.72 });
        items.push({ kind: "line", a: crank, b: rearWheel, width: 2, role: "bg", opacity: 0.65 });
        items.push({ kind: "line", a: v3(bar.x, bar.y, -13.5), b: v3(bar.x, bar.y, 13.5), width: 3, role: "fg", opacity: 0.85 });
        items.push({ kind: "capsule", a: v3(seat.x - 5, seat.y, -5), b: v3(seat.x + 5, seat.y, 5), width: 4, role: "bg", fill: "secondary" });
        items.push({ kind: "line", a: v3(crank.x, crank.y, -9), b: pf, width: 2, role: "bg", opacity: 0.7 });
        items.push({ kind: "line", a: v3(crank.x, crank.y, 9), b: pn, width: 2, role: "fg", accent: true });
        break;
      }
      case "rower": {
        const fwX = (spec.flywheelX ?? 168) - pivotX;
        const sx = spec.seatX - pivotX;
        const fy = spec.footY ?? FLOOR_Y - 12;
        const h = lerpVec3(handL, handR, 0.5);
        items.push({ kind: "line", a: v3(fwX - 88, FLOOR_Y - 12, -4), b: v3(fwX - 10, FLOOR_Y - 12, -4), width: 2.6, role: "bg", opacity: 0.7 });
        items.push({ kind: "line", a: v3(fwX - 88, FLOOR_Y - 12, 4), b: v3(fwX - 10, FLOOR_Y - 12, 4), width: 2.6, role: "bg", opacity: 0.7 });
        items.push({ kind: "disc", center: v3(fwX, FLOOR_Y - 22, 0), normal: v3(0, 0, 1), radius: 13.5, role: "bg", variant: "wheel" });
        items.push({ kind: "line", a: v3(fwX - 12, fy, -10), b: v3(fwX - 16, FLOOR_Y, -10), width: 2.5, role: "bg", opacity: 0.65 });
        items.push({ kind: "line", a: v3(fwX - 12, fy, 10), b: v3(fwX - 16, FLOOR_Y, 10), width: 2.5, role: "bg", opacity: 0.65 });
        items.push({ kind: "quad", corners: quadOnY(sx - 6, sx + 6, FLOOR_Y - 16, 7), role: "bg", fill: "fill", strokeWidth: 1.2 });
        items.push({ kind: "line", a: v3(fwX - 6, FLOOR_Y - 26, 0), b: h, width: 1.8, role: "fg", accent: true });
        items.push({ kind: "capsule", a: handL, b: handR, width: 2.5, role: "fg", fill: "exercise" });
        break;
      }
      case "stairs": {
        const bx = (spec.baseX ?? 102) - pivotX;
        const off = spec.stepOffset ?? 0;
        for (let i = 0; i < 4; i++) {
          const sx = bx + i * 16 - off * 8;
          const sy = FLOOR_Y - (i + 1) * 14 + off * 14;
          if (sy <= FLOOR_Y + 2 && sy >= 74) {
            items.push({ kind: "quad", corners: quadOnY(sx, sx + 16, sy, 14), role: "bg", fill: "fill", strokeWidth: 1.3 });
          }
        }
        items.push({ kind: "line", a: v3(bx + 18, 86, -15), b: v3(bx + 52, 64, -15), width: 2.6, role: "bg", opacity: 0.65 });
        items.push({ kind: "line", a: v3(bx + 18, 86, 15), b: v3(bx + 52, 64, 15), width: 2.6, role: "bg", opacity: 0.65 });
        break;
      }
      case "water": {
        const wy = spec.y;
        const wp = spec.wavePhase ?? 0;
        const rippleY = wy + Math.sin(wp) * 1.4;
        items.push({ kind: "quad", corners: quadOnY(-86, 86, rippleY, 30), role: "bg", fill: "water", strokeWidth: 1.4, opacity: 0.65 });
        break;
      }
      case "inclineGround": {
        const rad = (spec.slopeDeg * Math.PI) / 180;
        const dx = 82;
        const dy = Math.tan(rad) * dx;
        const yL = FLOOR_Y + dy * 0.35;
        const yR = FLOOR_Y - dy * 0.65;
        items.push({
          kind: "quad",
          corners: [v3(-dx, yL, -26), v3(dx, yR, -26), v3(dx, yR, 26), v3(-dx, yL, 26)],
          role: "bg",
          fill: "fill",
          strokeWidth: 1.4,
          opacity: 0.85,
        });
        break;
      }
      case "ball": {
        const c = v3(spec.center[0] - pivotX, spec.center[1], spec.variant === "basketball" ? handR.z : 0);
        items.push({
          kind: "disc",
          center: c,
          normal: v3(0, 0, 1),
          radius: spec.radius ?? 7.5,
          role: "fg",
          variant: "ball",
          basketball: spec.variant === "basketball",
        });
        break;
      }
      case "racket": {
        const hand = handR;
        const shaftEnd = pointFromVec3XZ(hand, spec.angleDeg, 11);
        const headCenter = pointFromVec3XZ(hand, spec.angleDeg, 18);
        const rad = (spec.angleDeg * Math.PI) / 180;
        const axisU = v3(Math.cos(rad) * 7, Math.sin(rad) * 7, 0);
        const axisV = v3(-Math.sin(rad) * 2.5, Math.cos(rad) * 2.5, 4.5);
        items.push({ kind: "line", a: hand, b: shaftEnd, width: 2.3, role: "fg", opacity: 0.88 });
        items.push({ kind: "racketHead", center: headCenter, axisU, axisV, role: "fg" });
        break;
      }
      default:
        break;
    }
  }

  return items;
}

function liftDumbbellFlyTo3D(rig: LimbRig): Rig3D {
  const phiDeg =
    (Math.atan2(rig.handR[0] - rig.shoulderR[0], rig.shoulderR[1] - rig.handR[1]) *
      180) /
    Math.PI;
  const openRatio = clamp((phiDeg - 16) / 82, 0, 1);

  const shoulderY = 115;
  const shoulderZ = 13.5;
  const shoulderL = v3(-24, shoulderY, shoulderZ);
  const shoulderR = v3(-24, shoulderY, -shoulderZ);
  const hipL = v3(14, 117, 8.5);
  const hipR = v3(14, 117, -8.5);
  const kneeL = v3(36, 116, 10);
  const kneeR = v3(36, 116, -10);
  const ankleL = v3(40, 147, 10.5);
  const ankleR = v3(40, 147, -10.5);
  const footL = v3(49, 152, 10.5);
  const footR = v3(49, 152, -10.5);

  // Polar fly sweep around shoulders in (y, z) with constant upper-arm (21) & forearm (20) lengths
  const sweepDeg = lerpNum(-4, 78, openRatio);
  const bendHalfDeg = lerpNum(18, 12, openRatio);
  const uRad = ((sweepDeg + bendHalfDeg) * Math.PI) / 180;
  const fRad = ((sweepDeg - bendHalfDeg) * Math.PI) / 180;

  const elbowL = v3(
    -24,
    shoulderY - Math.cos(uRad) * UPPER_ARM,
    shoulderZ + Math.sin(uRad) * UPPER_ARM
  );
  const elbowR = v3(
    -24,
    shoulderY - Math.cos(uRad) * UPPER_ARM,
    -shoulderZ - Math.sin(uRad) * UPPER_ARM
  );
  const handL = v3(
    -24,
    elbowL.y - Math.cos(fRad) * FOREARM,
    elbowL.z + Math.sin(fRad) * FOREARM
  );
  const handR = v3(
    -24,
    elbowR.y - Math.cos(fRad) * FOREARM,
    elbowR.z - Math.sin(fRad) * FOREARM
  );

  const eq: Equipment3D[] = [
    { kind: "quad", corners: quadOnY(-44, 24, 122, 10.5), role: "bg", fill: "fill", strokeWidth: 1.4 },
    { kind: "line", a: v3(-36, 124, -8), b: v3(-36, FLOOR_Y, -8), width: 3.5, role: "bg", opacity: 0.8 },
    { kind: "line", a: v3(-36, 124, 8), b: v3(-36, FLOOR_Y, 8), width: 3.5, role: "bg", opacity: 0.8 },
    { kind: "line", a: v3(16, 124, -8), b: v3(16, FLOOR_Y, -8), width: 3.5, role: "bg", opacity: 0.8 },
    { kind: "line", a: v3(16, 124, 8), b: v3(16, FLOOR_Y, 8), width: 3.5, role: "bg", opacity: 0.8 },
  ];

  for (const h of [handL, handR]) {
    eq.push({
      kind: "capsule",
      a: v3(h.x - 5.5, h.y, h.z),
      b: v3(h.x + 5.5, h.y, h.z),
      width: 2.5,
      role: "fg",
      fill: "exercise",
    });
    eq.push({ kind: "disc", center: v3(h.x - 4.8, h.y, h.z), normal: v3(1, 0, 0), radius: 3.3, role: "fg", variant: "plate" });
    eq.push({ kind: "disc", center: v3(h.x + 4.8, h.y, h.z), normal: v3(1, 0, 0), radius: 3.3, role: "fg", variant: "plate" });
  }

  return {
    view: "front",
    facing: 1,
    pivotY: DEFAULT_PIVOT_Y,
    head: v3(-37, 111, 0),
    neck: v3(-29, 114, 0),
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    handL,
    handR,
    hipL,
    hipR,
    kneeL,
    kneeR,
    ankleL,
    ankleR,
    footL,
    footR,
    forwardDir: v3(0, -1, 0),
    hasWater: false,
    hasIncline: false,
    hasWall: false,
    equipment: eq,
    guide: null,
    pulse: rig.pulse ?? 0,
  };
}

function liftRussianTwistTo3D(rig: LimbRig): Rig3D {
  const handMidX = (rig.handL[0] + rig.handR[0]) * 0.5;
  const twistRatio = clamp((CENTER_X - handMidX) / 28, -1, 1);
  const torsoTwistYaw = twistRatio * 0.72;
  const cosT = Math.cos(torsoTwistYaw);
  const sinT = Math.sin(torsoTwistYaw);

  const shoulderBaseX = -22;
  const shoulderY = 113;
  const rotateLocal = (lx: number, ly: number, lz: number): Vec3 =>
    v3(
      shoulderBaseX + lx * cosT - lz * sinT,
      shoulderY + ly,
      lx * sinT + lz * cosT
    );

  // Rotate shoulders, elbows, and clasped hands together to keep upper-arm (21) and forearm (20) lengths exact
  const shoulderL = rotateLocal(0, 0, 13.5);
  const shoulderR = rotateLocal(0, 0, -13.5);
  const elbowL = rotateLocal(12, 16.8, 17.5);
  const elbowR = rotateLocal(12, 16.8, -17.5);
  const handL = rotateLocal(26.5, 11, 5);
  const handR = rotateLocal(26.5, 11, -5);
  const bellAxis = normalizeVec3(subVec3(handL, handR), v3(0, 0, 1));
  const handMid = lerpVec3(handL, handR, 0.5);

  const eq: Equipment3D[] = [
    { kind: "mat", corners: quadOnY(-46, 52, FLOOR_Y, 20) },
    {
      kind: "capsule",
      a: addVec3(handMid, v3(-bellAxis.x * 5, -bellAxis.y * 5, -bellAxis.z * 5)),
      b: addVec3(handMid, v3(bellAxis.x * 5, bellAxis.y * 5, bellAxis.z * 5)),
      width: 2.6,
      role: "fg",
      fill: "exercise",
    },
    {
      kind: "disc",
      center: addVec3(handMid, v3(-bellAxis.x * 5, -bellAxis.y * 5, -bellAxis.z * 5)),
      normal: bellAxis,
      radius: 3.4,
      role: "fg",
      variant: "plate",
    },
    {
      kind: "disc",
      center: addVec3(handMid, v3(bellAxis.x * 5, bellAxis.y * 5, bellAxis.z * 5)),
      normal: bellAxis,
      radius: 3.4,
      role: "fg",
      variant: "plate",
    },
  ];

  return {
    view: "front",
    facing: 1,
    pivotY: DEFAULT_PIVOT_Y,
    head: v3(-27, 96, 0),
    neck: v3(-24, 105, 0),
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    handL,
    handR,
    hipL: v3(-4, 141, 9),
    hipR: v3(-4, 141, -9),
    kneeL: v3(20, 123, 8.5),
    kneeR: v3(20, 123, -8.5),
    ankleL: v3(39, 130, 3),
    ankleR: v3(39, 130, -3),
    footL: v3(43, 125, 3.5),
    footR: v3(43, 125, -3.5),
    forwardDir: v3(0.75, -0.66, 0),
    hasWater: false,
    hasIncline: false,
    hasWall: false,
    equipment: eq,
    guide: null,
    pulse: rig.pulse ?? 0,
  };
}

function liftFrontRigTo3D(rig: LimbRig, guideSlug?: string): Rig3D {
  if (guideSlug === "dumbbell-fly") return liftDumbbellFlyTo3D(rig);
  if (guideSlug === "russian-twist") return liftRussianTwistTo3D(rig);

  const isSeatedPulldown = guideSlug === "lat-pulldown";
  const isClimbing = guideSlug === "climbing";
  const isPullup = guideSlug === "pull-up" || guideSlug === "chin-up";
  const isCrossover = guideSlug === "cable-crossover";
  const isJumpRope = guideSlug === "jump-rope";
  const isPressOrRaise =
    guideSlug === "dumbbell-shoulder-press" ||
    guideSlug === "lateral-raise" ||
    guideSlug === "arnold-press";

  const armReachInRatio = clamp(1 - Math.abs(rig.handL[0] - CENTER_X) / 28, 0, 1);

  const headX = isSeatedPulldown ? -5 : isCrossover ? 7 : isClimbing ? -2 : 0;
  const neckX = isSeatedPulldown ? -4 : isCrossover ? 5 : isClimbing ? -1 : 0;
  const shoulderX = isSeatedPulldown ? -3 : isCrossover ? 5 : isClimbing ? -1 : 0;
  const hipX = isSeatedPulldown ? -2 : isCrossover ? -5 : isClimbing ? -6 : 0;
  const elbowX = isClimbing
    ? 6
    : isCrossover
    ? 14
    : isSeatedPulldown
    ? 2
    : isPullup
    ? 4
    : isJumpRope
    ? 4
    : isPressOrRaise
    ? lerpNum(2, 10, armReachInRatio)
    : 3;
  const handX = isClimbing
    ? 13
    : isCrossover
    ? 22
    : isSeatedPulldown
    ? 6
    : isPullup
    ? 3
    : isJumpRope
    ? 9
    : isPressOrRaise
    ? lerpNum(2, 15, armReachInRatio)
    : 4;

  const head = frontPt(rig.head, headX);
  const neck = frontPt(rig.neck, neckX);
  const shoulderL = frontPt(rig.shoulderL, shoulderX);
  const shoulderR = frontPt(rig.shoulderR, shoulderX);
  const elbowL = frontPt(rig.elbowL, elbowX);
  const elbowR = frontPt(rig.elbowR, elbowX);
  const handL = frontPt(rig.handL, handX);
  const handR = frontPt(rig.handR, handX);
  const hipL = frontPt(rig.hipL, hipX);
  const hipR = frontPt(rig.hipR, hipX);

  let kneeL = frontPt(rig.kneeL, isClimbing ? 5 : isPullup ? 3 : 4);
  let kneeR = frontPt(rig.kneeR, isClimbing ? 5 : isPullup ? 3 : 4);
  let ankleL = frontPt(rig.ankleL, isClimbing ? 8 : isPullup ? -7 : 0);
  let ankleR = frontPt(rig.ankleR, isClimbing ? 8 : isPullup ? -7 : 0);
  let footL = frontPt(rig.footL, isClimbing ? 11 : isPullup ? -9 : 7);
  let footR = frontPt(rig.footR, isClimbing ? 11 : isPullup ? -9 : 7);

  if (isSeatedPulldown) {
    kneeL = v3(20, 127, 9);
    kneeR = v3(20, 127, -9);
    ankleL = v3(20, 150, 9.5);
    ankleR = v3(20, 150, -9.5);
    footL = v3(28, 153, 9.5);
    footR = v3(28, 153, -9.5);
  } else if (isCrossover) {
    kneeL = frontPt(rig.kneeL, 12);
    ankleL = frontPt(rig.ankleL, 14);
    footL = frontPt(rig.footL, 21);
    kneeR = frontPt(rig.kneeR, -12);
    ankleR = frontPt(rig.ankleR, -17);
    footR = frontPt(rig.footR, -10);
  }

  const eq: Equipment3D[] = [];
  let hasWall = false;

  for (const spec of rig.equipment ?? []) {
    switch (spec.kind) {
      case "pullupBar": {
        const z1 = clamp(CENTER_X - (spec.x2 ?? 168), -56, 56);
        const z2 = clamp(CENTER_X - (spec.x1 ?? 72), -56, 56);
        const barX = handX;
        eq.push({ kind: "line", a: v3(barX, spec.y, z1), b: v3(barX, spec.y, z2), width: 3.2, role: "bg" });
        if (spec.uprights !== false) {
          eq.push({ kind: "line", a: v3(barX, spec.y, z1), b: v3(barX, FLOOR_Y, z1), width: 2.8, role: "bg", opacity: 0.72 });
          eq.push({ kind: "line", a: v3(barX, spec.y, z2), b: v3(barX, FLOOR_Y, z2), width: 2.8, role: "bg", opacity: 0.72 });
        }
        break;
      }
      case "dumbbells": {
        for (const h of [handL, handR]) {
          eq.push({ kind: "capsule", a: v3(h.x - 5, h.y, h.z), b: v3(h.x + 5, h.y, h.z), width: 2.4, role: "fg", fill: "exercise" });
          eq.push({ kind: "disc", center: v3(h.x - 4.4, h.y, h.z), normal: v3(1, 0, 0), radius: 3.2, role: "fg", variant: "plate" });
          eq.push({ kind: "disc", center: v3(h.x + 4.4, h.y, h.z), normal: v3(1, 0, 0), radius: 3.2, role: "fg", variant: "plate" });
        }
        break;
      }
      case "cable": {
        if (spec.anchorR && spec.handleR) {
          const al = frontPt(spec.anchor, -4);
          const ar = frontPt(spec.anchorR, -4);
          eq.push({ kind: "line", a: v3(al.x, 24, al.z), b: v3(al.x, FLOOR_Y, al.z), width: 3, role: "bg", opacity: 0.55 });
          eq.push({ kind: "line", a: v3(ar.x, 24, ar.z), b: v3(ar.x, FLOOR_Y, ar.z), width: 3, role: "bg", opacity: 0.55 });
          eq.push({ kind: "line", a: al, b: handL, width: 1.6, role: "fg", accent: true, opacity: 0.85 });
          eq.push({ kind: "line", a: ar, b: handR, width: 1.6, role: "fg", accent: true, opacity: 0.85 });
        } else {
          // Lat pulldown bar & overhead cable
          const ax = isSeatedPulldown ? 10 : 4;
          const anchor = frontPt(spec.anchor, ax);
          const barMid = lerpVec3(handL, handR, 0.5);
          const endL = v3(handL.x, handL.y, handL.z + 6);
          const endR = v3(handR.x, handR.y, handR.z - 6);
          eq.push({ kind: "line", a: v3(ax, anchor.y, -4), b: v3(ax, anchor.y, 4), width: 2.8, role: "bg", opacity: 0.65 });
          eq.push({ kind: "line", a: v3(ax + 12, anchor.y, 0), b: v3(ax + 12, FLOOR_Y, 0), width: 3.2, role: "bg", opacity: 0.5 });
          eq.push({ kind: "line", a: v3(ax + 12, anchor.y, 0), b: anchor, width: 2.8, role: "bg", opacity: 0.6 });
          eq.push({ kind: "line", a: anchor, b: barMid, width: 1.7, role: "fg", accent: true, opacity: 0.85 });
          eq.push({ kind: "line", a: endL, b: endR, width: 2.6, role: "fg", accent: true });
          if (spec.seat) {
            eq.push({ kind: "quad", corners: quadOnY(-10, 12, 128, 10), role: "bg", fill: "fill", strokeWidth: 1.2 });
            eq.push({ kind: "line", a: v3(0, 130, 0), b: v3(0, FLOOR_Y, 0), width: 3.2, role: "bg", opacity: 0.72 });
          }
          if (spec.kneePad) {
            eq.push({ kind: "capsule", a: v3(20, 120, -13), b: v3(20, 120, 13), width: 4.5, role: "fg", fill: "fill" });
          }
        }
        break;
      }
      case "jumpRope": {
        const arcPoints: Vec3[] = [];
        const steps = 14;
        const swingY = Math.sin(spec.phase);
        const swingX = Math.cos(spec.phase);
        for (let i = 0; i <= steps; i++) {
          const s = i / steps;
          const arch = Math.sin(Math.PI * s);
          const base = lerpVec3(handL, handR, s);
          arcPoints.push(
            v3(
              base.x + arch * swingX * 32,
              clamp(base.y + arch * (42 * swingY + 12), 18, FLOOR_Y),
              base.z
            )
          );
        }
        eq.push({ kind: "polyline", points: arcPoints, role: "fg", width: 2, accent: true, opacity: 0.78 });
        break;
      }
      case "climbingWall": {
        hasWall = true;
        const wallX = 16;
        eq.push({
          kind: "quad",
          corners: [v3(wallX, 14, -44), v3(wallX, 14, 44), v3(wallX, 166, 44), v3(wallX, 166, -44)],
          role: "bg",
          fill: "wall",
          strokeWidth: 1.3,
        });
        for (const hold of spec.holds) {
          eq.push({
            kind: "disc",
            center: v3(wallX - 0.5, hold[1], CENTER_X - hold[0]),
            normal: v3(1, 0, 0),
            radius: 3.4,
            role: "bg",
            variant: "hold",
          });
        }
        break;
      }
      default:
        break;
    }
  }

  return {
    view: "front",
    facing: 1,
    pivotY: DEFAULT_PIVOT_Y,
    head,
    neck,
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    handL,
    handR,
    hipL,
    hipR,
    kneeL,
    kneeR,
    ankleL,
    ankleR,
    footL,
    footR,
    forwardDir: v3(1, 0, 0),
    hasWater: false,
    hasIncline: false,
    hasWall,
    equipment: eq,
    guide: null,
    pulse: rig.pulse ?? 0,
  };
}

function liftGuide3D(rig: LimbRig, pivotX: number, view: ViewAngle): Guide3D | null {
  if (!rig.guide) return null;
  const toVec3 = (p: Point): Vec3 =>
    view === "front" ? frontPt(p, 6) : sidePt(p, pivotX, 0);

  if (rig.guide.kind === "line") {
    return { kind: "line", points: [toVec3(rig.guide.from), toVec3(rig.guide.to)] };
  }
  if (rig.guide.kind === "pulse") {
    return { kind: "pulse", points: [toVec3(rig.guide.center)], radius: rig.guide.radius };
  }
  // Parse M x y Q cx cy ex ey or coordinate pairs inside SVG path arc
  const nums = rig.guide.path.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 4) return null;
  const pts: Vec3[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number(nums[i]);
    const y = Number(nums[i + 1]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      pts.push(toVec3([x, y]));
    }
  }
  return pts.length >= 2 ? { kind: "arc", points: pts } : null;
}

/** Converts a 2D LimbRig into a full bilateral 3D skeletal rig with lifted 3D equipment. */
export function liftRigTo3D(rig: LimbRig, guideSlug?: string): Rig3D {
  if (rig.view === "front") {
    const lifted = liftFrontRigTo3D(rig, guideSlug);
    return {
      ...lifted,
      guide: guideSlug === "dumbbell-fly" || guideSlug === "russian-twist"
        ? null
        : liftGuide3D(rig, CENTER_X, "front"),
    };
  }

  const facing = rig.facing ?? 1;
  const pivotX = CENTER_X;
  const override = guideSlug ? SIDE_PROFILES[guideSlug] : undefined;
  const profile: SideWidthProfile = { ...DEFAULT_SIDE_PROFILE, ...override };

  // Dynamic rear-delt flare pulls elbows & hands out wide horizontally as arms pull back
  const armDeltaX = Math.max(0, rig.shoulderR[0] - rig.handR[0]);
  const flareZ = profile.rearFlareFactor ? armDeltaX * profile.rearFlareFactor : 0;

  const armSymmetric =
    !rig.showFarArm &&
    dist2D(rig.handL, rig.handR) <= 6 &&
    dist2D(rig.elbowL, rig.elbowR) <= 6 &&
    dist2D(rig.shoulderL, rig.shoulderR) <= 6;

  const legSymmetric =
    !rig.showFarLeg &&
    dist2D(rig.footL, rig.footR) <= 6 &&
    dist2D(rig.kneeL, rig.kneeR) <= 6 &&
    dist2D(rig.hipL, rig.hipR) <= 6;

  const nearZSign = facing;
  const shoulderR = sidePt(rig.shoulderR, pivotX, nearZSign * profile.shoulderZ);
  const elbowR = sidePt(rig.elbowR, pivotX, nearZSign * (profile.elbowZ + flareZ * 0.65));
  const handR = sidePt(rig.handR, pivotX, nearZSign * (profile.handZ + flareZ));

  const shoulderL = armSymmetric
    ? sidePt(rig.shoulderR, pivotX, -nearZSign * profile.shoulderZ)
    : sidePt(rig.shoulderL, pivotX, -nearZSign * profile.shoulderZ);
  const elbowL = armSymmetric
    ? sidePt(rig.elbowR, pivotX, -nearZSign * (profile.elbowZ + flareZ * 0.65))
    : sidePt(rig.elbowL, pivotX, -nearZSign * (profile.elbowZ + flareZ * 0.65));
  const handL = armSymmetric
    ? sidePt(rig.handR, pivotX, -nearZSign * (profile.handZ + flareZ))
    : sidePt(rig.handL, pivotX, -nearZSign * (profile.handZ + flareZ));

  const hipR = sidePt(rig.hipR, pivotX, nearZSign * profile.hipZ);
  const kneeR = sidePt(rig.kneeR, pivotX, nearZSign * profile.kneeZ);
  const ankleR = sidePt(rig.ankleR, pivotX, nearZSign * profile.footZ);
  const footR = sidePt(rig.footR, pivotX, nearZSign * profile.footZ);

  const hipL = legSymmetric
    ? sidePt(rig.hipR, pivotX, -nearZSign * profile.hipZ)
    : sidePt(rig.hipL, pivotX, -nearZSign * profile.hipZ);
  const kneeL = legSymmetric
    ? sidePt(rig.kneeR, pivotX, -nearZSign * profile.kneeZ)
    : sidePt(rig.kneeL, pivotX, -nearZSign * profile.kneeZ);
  const ankleL = legSymmetric
    ? sidePt(rig.ankleR, pivotX, -nearZSign * profile.footZ)
    : sidePt(rig.ankleL, pivotX, -nearZSign * profile.footZ);
  const footL = legSymmetric
    ? sidePt(rig.footR, pivotX, -nearZSign * profile.footZ)
    : sidePt(rig.footL, pivotX, -nearZSign * profile.footZ);

  const head = sidePt(rig.head, pivotX, 0);
  const neck = sidePt(rig.neck, pivotX, 0);

  // Determine anatomical chest-facing direction from torso right-hand cross product:
  // spine = shoulderMid - hipMid, leftToRight = shoulderR - shoulderL.
  // For upright facing +X: spine=(0,-38,0), LtoR=(0,0,27) => cross(spine, LtoR) or cross(LtoR, spine)?
  // Wait: LtoR x spine = (0,0,27) x (0,-38,0) = (38*27, 0, 0) => (+X, 0, 0)!
  const sMid = lerpVec3(shoulderL, shoulderR, 0.5);
  const hMid = lerpVec3(hipL, hipR, 0.5);
  const spine = subVec3(sMid, hMid);
  const lToR = subVec3(shoulderR, shoulderL);
  const cross = v3(
    lToR.y * spine.z - lToR.z * spine.y,
    lToR.z * spine.x - lToR.x * spine.z,
    lToR.x * spine.y - lToR.y * spine.x
  );
  const forwardDir = normalizeVec3(cross, v3(facing, 0, 0));

  const equipment = rig.equipment
    ? liftSideEquipment(rig.equipment, { pivotX, facing, handL, handR, footL, footR, guideSlug })
    : [];

  return {
    view: "side",
    facing,
    pivotY: DEFAULT_PIVOT_Y,
    head,
    neck,
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    handL,
    handR,
    hipL,
    hipR,
    kneeL,
    kneeR,
    ankleL,
    ankleR,
    footL,
    footR,
    forwardDir,
    hasWater: Boolean(rig.equipment?.some((e) => e.kind === "water")),
    hasIncline: Boolean(rig.equipment?.some((e) => e.kind === "inclineGround")),
    hasWall: false,
    equipment,
    guide: liftGuide3D(rig, pivotX, "side"),
    pulse: rig.pulse ?? 0,
  };
}

/** Builds 3D anatomical muscle target geometry participating in painter's Z-depth sorting. */
export function buildMuscleTargets3D(
  zone: MuscleZone,
  rig3: Rig3D
): readonly MuscleTarget3D[] {
  const sMid = lerpVec3(rig3.shoulderL, rig3.shoulderR, 0.5);
  const hMid = lerpVec3(rig3.hipL, rig3.hipR, 0.5);
  const fwd = rig3.forwardDir;
  const frontShift = (d: number): Vec3 => v3(fwd.x * d, fwd.y * d, fwd.z * d);

  switch (zone) {
    case "chest": {
      const c = addVec3(lerpVec3(sMid, hMid, 0.25), frontShift(3.4));
      return [
        { zone, points: [addVec3(c, v3(0, 0, -5.2)), addVec3(c, v3(0, 0, 5.2))], kind: "capsule", width: 8.5 },
      ];
    }
    case "core": {
      const a = addVec3(lerpVec3(sMid, hMid, 0.45), frontShift(3.2));
      const b = addVec3(lerpVec3(sMid, hMid, 0.85), frontShift(3.2));
      return [{ zone, points: [a, b], kind: "capsule", width: 9 }];
    }
    case "back": {
      const a = addVec3(lerpVec3(sMid, hMid, 0.16), frontShift(-3.6));
      const b = addVec3(lerpVec3(sMid, hMid, 0.72), frontShift(-3.6));
      return [{ zone, points: [a, b], kind: "capsule", width: 10.5 }];
    }
    case "glutes": {
      return [
        { zone, points: [addVec3(rig3.hipL, frontShift(-3.2))], kind: "deltoid", width: 11.5 },
        { zone, points: [addVec3(rig3.hipR, frontShift(-3.2))], kind: "deltoid", width: 11.5 },
      ];
    }
    case "full": {
      return [
        { zone, points: [lerpVec3(sMid, hMid, 0.35), lerpVec3(sMid, hMid, 0.75)], kind: "capsule", width: 10 },
      ];
    }
    case "shoulders": {
      return [
        { zone, points: [rig3.shoulderL], kind: "deltoid", width: 11 },
        { zone, points: [rig3.shoulderR], kind: "deltoid", width: 11 },
      ];
    }
    case "biceps": {
      return [
        { zone, points: [lerpVec3(rig3.shoulderL, rig3.elbowL, 0.25), lerpVec3(rig3.shoulderL, rig3.elbowL, 0.82)], kind: "capsule", width: 6 },
        { zone, points: [lerpVec3(rig3.shoulderR, rig3.elbowR, 0.25), lerpVec3(rig3.shoulderR, rig3.elbowR, 0.82)], kind: "capsule", width: 6 },
      ];
    }
    case "triceps": {
      const pL = addVec3(lerpVec3(rig3.shoulderL, rig3.elbowL, 0.22), frontShift(-1.8));
      const qL = addVec3(lerpVec3(rig3.shoulderL, rig3.elbowL, 0.8), frontShift(-1.8));
      const pR = addVec3(lerpVec3(rig3.shoulderR, rig3.elbowR, 0.22), frontShift(-1.8));
      const qR = addVec3(lerpVec3(rig3.shoulderR, rig3.elbowR, 0.8), frontShift(-1.8));
      return [
        { zone, points: [pL, qL], kind: "capsule", width: 5.8 },
        { zone, points: [pR, qR], kind: "capsule", width: 5.8 },
      ];
    }
    case "quads": {
      return [
        { zone, points: [addVec3(lerpVec3(rig3.hipL, rig3.kneeL, 0.2), frontShift(1.5)), addVec3(lerpVec3(rig3.hipL, rig3.kneeL, 0.82), frontShift(1.5))], kind: "capsule", width: 7.5 },
        { zone, points: [addVec3(lerpVec3(rig3.hipR, rig3.kneeR, 0.2), frontShift(1.5)), addVec3(lerpVec3(rig3.hipR, rig3.kneeR, 0.82), frontShift(1.5))], kind: "capsule", width: 7.5 },
      ];
    }
    case "hamstrings": {
      return [
        { zone, points: [addVec3(lerpVec3(rig3.hipL, rig3.kneeL, 0.22), frontShift(-1.8)), addVec3(lerpVec3(rig3.hipL, rig3.kneeL, 0.82), frontShift(-1.8))], kind: "capsule", width: 7.2 },
        { zone, points: [addVec3(lerpVec3(rig3.hipR, rig3.kneeR, 0.22), frontShift(-1.8)), addVec3(lerpVec3(rig3.hipR, rig3.kneeR, 0.82), frontShift(-1.8))], kind: "capsule", width: 7.2 },
      ];
    }
    case "calves": {
      return [
        { zone, points: [addVec3(lerpVec3(rig3.kneeL, rig3.ankleL, 0.2), frontShift(-1.6)), addVec3(lerpVec3(rig3.kneeL, rig3.ankleL, 0.68), frontShift(-1.6))], kind: "capsule", width: 6 },
        { zone, points: [addVec3(lerpVec3(rig3.kneeR, rig3.ankleR, 0.2), frontShift(-1.6)), addVec3(lerpVec3(rig3.kneeR, rig3.ankleR, 0.68), frontShift(-1.6))], kind: "capsule", width: 6 },
      ];
    }
  }
}

/** Projects a circle disc perpendicular to normal in 3D as a 12-vertex screen polygon. */
export function projectDiscPolygon(
  center: Vec3,
  normal: Vec3,
  radius: number,
  camera: CameraAngles,
  pivotY = DEFAULT_PIVOT_Y,
  segments = 12
): { pointsAttr: string; avgZ: number } {
  const n = normalizeVec3(normal, v3(0, 0, 1));
  const ref = Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
  const u = normalizeVec3(
    v3(ref.y * n.z - ref.z * n.y, ref.z * n.x - ref.x * n.z, ref.x * n.y - ref.y * n.x),
    v3(1, 0, 0)
  );
  const w = normalizeVec3(
    v3(n.y * u.z - n.z * u.y, n.z * u.x - n.x * u.z, n.x * u.y - n.y * u.x),
    v3(0, 1, 0)
  );

  let zSum = 0;
  const coords: string[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const c = Math.cos(theta) * radius;
    const s = Math.sin(theta) * radius;
    const p3 = v3(
      center.x + u.x * c + w.x * s,
      center.y + u.y * c + w.y * s,
      center.z + u.z * c + w.z * s
    );
    const p2 = projectPoint3D(p3, camera, pivotY);
    zSum += p2.z;
    coords.push(`${p2.x.toFixed(1)},${p2.y.toFixed(1)}`);
  }

  return { pointsAttr: coords.join(" "), avgZ: zSum / segments };
}
