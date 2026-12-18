import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExerciseFigureSvg } from "@/components/exercise/exercise-animation";
import { DEFAULT_EXERCISE_LIBRARY } from "@/lib/health/exercises";
import {
  EXERCISE_GUIDES,
  findExerciseGuide,
  getPhaseAt,
  resolveExerciseGuide,
} from "@/lib/health/exercise-guides";
import {
  FLOOR_Y,
  solveTwoBoneIK,
  solveTwoBoneIKToward,
  type LimbRig,
  type Point,
} from "@/lib/health/exercise-kinematics";
import {
  liftRigTo3D,
  normalizeYaw,
  projectPoint3D,
  shortestAngleDelta,
  VIEW_PRESETS,
} from "@/lib/health/exercise-3d";

const JOINT_KEYS: (keyof Pick<
  LimbRig,
  | "head"
  | "neck"
  | "shoulderL"
  | "shoulderR"
  | "elbowL"
  | "elbowR"
  | "handL"
  | "handR"
  | "hipL"
  | "hipR"
  | "kneeL"
  | "kneeR"
  | "ankleL"
  | "ankleR"
  | "footL"
  | "footR"
>)[] = [
  "head",
  "neck",
  "shoulderL",
  "shoulderR",
  "elbowL",
  "elbowR",
  "handL",
  "handR",
  "hipL",
  "hipR",
  "kneeL",
  "kneeR",
  "ankleL",
  "ankleR",
  "footL",
  "footR",
];

function dist(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

describe("exercise kinematics", () => {
  it("preserves exact bone lengths for reachable targets", () => {
    const root: Point = [100, 80];
    const target: Point = [125, 110];
    const sol = solveTwoBoneIK(root, target, 21, 20, 1);

    expect(dist(root, sol.joint)).toBeCloseTo(21, 4);
    expect(dist(sol.joint, sol.end)).toBeCloseTo(20, 4);
    expect(dist(sol.end, target)).toBeLessThan(0.01);
  });

  it("clamps unreachable and zero-distance targets without NaN", () => {
    const root: Point = [120, 100];

    const far = solveTwoBoneIK(root, [300, 300], 27, 26, -1);
    expect(Number.isFinite(far.joint[0])).toBe(true);
    expect(Number.isFinite(far.joint[1])).toBe(true);
    expect(dist(root, far.joint)).toBeCloseTo(27, 4);
    expect(dist(far.joint, far.end)).toBeCloseTo(26, 4);

    const zero = solveTwoBoneIK(root, root, 21, 20, 1);
    expect(Number.isFinite(zero.joint[0])).toBe(true);
    expect(Number.isFinite(zero.joint[1])).toBe(true);
    expect(dist(root, zero.joint)).toBeCloseTo(21, 4);
    expect(dist(zero.joint, zero.end)).toBeCloseTo(20, 4);
  });

  it("selects the joint orientation closer to the pole target", () => {
    const shoulderL: Point = [106, 62];
    const handL: Point = [108, 95];
    const outwardPole: Point = [64, 86];
    const inwardPole: Point = [140, 86];

    const outward = solveTwoBoneIKToward(shoulderL, handL, 21, 20, outwardPole);
    const inward = solveTwoBoneIKToward(shoulderL, handL, 21, 20, inwardPole);

    expect(outward.joint[0]).toBeLessThan(shoulderL[0]);
    expect(inward.joint[0]).toBeGreaterThan(shoulderL[0]);
    expect(dist(shoulderL, outward.joint)).toBeCloseTo(21, 4);
    expect(dist(outward.joint, outward.end)).toBeCloseTo(20, 4);
  });
});

describe("exercise vector guides", () => {
  it("covers all 65 exercises in DEFAULT_EXERCISE_LIBRARY with valid metadata and copy", () => {
    expect(DEFAULT_EXERCISE_LIBRARY).toHaveLength(65);
    expect(EXERCISE_GUIDES).toHaveLength(65);

    const slugs = new Set<string>();
    for (const item of DEFAULT_EXERCISE_LIBRARY) {
      const guide = findExerciseGuide(item.name);
      expect(guide, `Missing guide for ${item.name}`).not.toBeNull();
      if (!guide) continue;

      expect(guide.name).toBe(item.name);
      expect(guide.category).toBe(item.category);
      expect(guide.muscleGroup).toBe(item.muscleGroup);
      expect(guide.equipment).toBe(item.equipment);
      expect(guide.slug).toMatch(/^[a-z0-9-]+$/);
      expect(slugs.has(guide.slug)).toBe(false);
      slugs.add(guide.slug);

      expect(guide.highlightZones.length).toBeGreaterThan(0);
      expect(guide.targetMuscles.length).toBeGreaterThan(0);
      expect(guide.cycleMs).toBeGreaterThan(0);
      expect(guide.previewAt).toBeGreaterThanOrEqual(0);
      expect(guide.previewAt).toBeLessThan(1);

      expect(guide.phases.length).toBeGreaterThanOrEqual(2);
      expect(guide.phases.length).toBeLessThanOrEqual(4);
      let prevStart = -1;
      for (const phase of guide.phases) {
        expect(phase.label.trim().length).toBeGreaterThan(0);
        expect(phase.cue.trim().length).toBeGreaterThan(0);
        expect(phase.label).not.toContain("—");
        expect(phase.cue).not.toContain("—");
        expect(phase.start).toBeGreaterThan(prevStart);
        expect(phase.start).toBeGreaterThanOrEqual(0);
        expect(phase.start).toBeLessThan(1);
        expect(phase.focusAt).toBeGreaterThanOrEqual(0);
        expect(phase.focusAt).toBeLessThan(1);
        prevStart = phase.start;
      }

      expect(guide.steps).toHaveLength(3);
      for (const step of guide.steps) {
        expect(step.trim().length).toBeGreaterThan(0);
        expect(step).not.toContain("—");
      }

      expect(guide.mistakes.length).toBeGreaterThanOrEqual(1);
      for (const mistake of guide.mistakes) {
        expect(mistake.trim().length).toBeGreaterThan(0);
        expect(mistake).not.toContain("—");
      }
    }
  });

  it("passes 650-frame biomechanical, bounds, detachment, and clarity checks across all 65 guides", () => {
    const samples = Array.from({ length: 10 }, (_, i) => i / 10);

    for (const guide of EXERCISE_GUIDES) {
      const rigs = samples.map((t) => guide.sample(t));

      let maxJointDelta = 0;
      let maxPulseDelta = 0;
      let maxFarArmSep = 0;
      let maxFarLegSep = 0;
      let hasFarArm = false;
      let hasFarLeg = false;
      const base = rigs[0];

      for (let i = 0; i < rigs.length; i += 1) {
        const t = samples[i];
        const rig = rigs[i];
        const label = `${guide.name}@t=${t}`;

        // 1. Finite and stage bounds
        for (const key of JOINT_KEYS) {
          const [x, y] = rig[key];
          expect(Number.isFinite(x), `${label}.${key}.x finite`).toBe(true);
          expect(Number.isFinite(y), `${label}.${key}.y finite`).toBe(true);
          expect(x, `${label}.${key}.x min`).toBeGreaterThanOrEqual(8);
          expect(x, `${label}.${key}.x max`).toBeLessThanOrEqual(232);
          expect(y, `${label}.${key}.y min`).toBeGreaterThanOrEqual(8);
          expect(y, `${label}.${key}.y max`).toBeLessThanOrEqual(160);
        }

        // 2. Floor penetration (except submerged Swimming limbs)
        const isSwimming = guide.slug === "swimming";
        if (!isSwimming) {
          for (const key of ["kneeL", "kneeR", "elbowL", "elbowR", "hipL", "hipR", "head", "footL", "footR"] as const) {
            expect(rig[key][1], `${label}.${key} above floor`).toBeLessThanOrEqual(FLOOR_Y + 2);
          }
        }

        // 3. Equipment grip attachment
        for (const eq of rig.equipment ?? []) {
          if (eq.kind === "barbell" && eq.mode === "side") {
            expect(dist(eq.left, rig.handR), `${label} side barbell attached`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "barbell" && eq.mode === "front") {
            expect(dist(eq.left, rig.handL), `${label} front barbell L`).toBeLessThanOrEqual(3.5);
            expect(dist(eq.right, rig.handR), `${label} front barbell R`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "dumbbells") {
            if (eq.right) {
              expect(dist(eq.right, rig.handR), `${label} dumbbell R`).toBeLessThanOrEqual(3.5);
            }
            if (eq.left) {
              expect(dist(eq.left, rig.handL), `${label} dumbbell L`).toBeLessThanOrEqual(3.5);
            }
          }
          if (eq.kind === "kettlebell") {
            expect(dist(eq.center, rig.handR), `${label} kettlebell`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "pullupBar") {
            expect(Math.abs(rig.handL[1] - eq.y), `${label} pullupBar L`).toBeLessThanOrEqual(3.5);
            expect(Math.abs(rig.handR[1] - eq.y), `${label} pullupBar R`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "dipBars") {
            expect(Math.abs(rig.handR[1] - eq.y), `${label} dipBars`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "abWheel") {
            expect(dist(eq.center, rig.handR), `${label} abWheel`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "cable") {
            if (eq.anchorR && eq.handleR) {
              expect(dist(eq.handleL, rig.handL), `${label} dual cable L`).toBeLessThanOrEqual(3.5);
              expect(dist(eq.handleR, rig.handR), `${label} dual cable R`).toBeLessThanOrEqual(3.5);
            } else if (rig.view === "side") {
              expect(dist(eq.handleL, rig.handR), `${label} cable handle`).toBeLessThanOrEqual(3.5);
            } else {
              const midHands: Point = [
                (rig.handL[0] + rig.handR[0]) / 2,
                (rig.handL[1] + rig.handR[1]) / 2,
              ];
              expect(dist(eq.handleL, midHands), `${label} front cable handle`).toBeLessThanOrEqual(3.5);
            }
          }
          if (eq.kind === "bike") {
            expect(dist(eq.pedalNear, rig.ankleR), `${label} bike pedal near`).toBeLessThanOrEqual(3.5);
            expect(dist(eq.pedalFar, rig.ankleL), `${label} bike pedal far`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "rower") {
            expect(dist(eq.handle, rig.handR), `${label} rower handle`).toBeLessThanOrEqual(3.5);
          }
          if (eq.kind === "racket") {
            expect(dist(eq.hand, rig.handR), `${label} racket hand`).toBeLessThanOrEqual(3.5);
          }
        }

        // 4. Front-view elbow orientation and knee spread
        if (rig.view === "front") {
          expect(rig.elbowL[0], `${label} elbows not crossed`).toBeLessThan(rig.elbowR[0]);
          expect(rig.elbowL[0], `${label} elbowL outward`).toBeLessThanOrEqual(rig.shoulderL[0] + 2);
          expect(rig.elbowR[0], `${label} elbowR outward`).toBeGreaterThanOrEqual(rig.shoulderR[0] - 2);
          expect(Math.abs(rig.kneeL[0] - rig.hipL[0]), `${label} kneeL spread`).toBeLessThanOrEqual(16);
          expect(Math.abs(rig.kneeR[0] - rig.hipR[0]), `${label} kneeR spread`).toBeLessThanOrEqual(16);
        }

        // 5. Side-view barbell clearance & bilateral ghost check
        if (rig.view === "side") {
          for (const eq of rig.equipment ?? []) {
            if (eq.kind === "barbell" && eq.mode === "side") {
              expect(dist(eq.left, rig.head), `${label} barbell clears head`).toBeGreaterThanOrEqual(12);
            }
          }
          if (rig.showFarArm) {
            hasFarArm = true;
            maxFarArmSep = Math.max(
              maxFarArmSep,
              dist(rig.handL, rig.handR),
              dist(rig.elbowL, rig.elbowR)
            );
          }
          if (rig.showFarLeg) {
            hasFarLeg = true;
            maxFarLegSep = Math.max(
              maxFarLegSep,
              dist(rig.ankleL, rig.ankleR),
              dist(rig.kneeL, rig.kneeR)
            );
          }
        }

        // 6. Motion amplitude
        if (i > 0) {
          for (const key of JOINT_KEYS) {
            maxJointDelta = Math.max(maxJointDelta, dist(base[key], rig[key]));
          }
          maxPulseDelta = Math.max(
            maxPulseDelta,
            Math.abs((base.pulse ?? 0) - (rig.pulse ?? 0))
          );
        }
      }

      if (hasFarArm) {
        expect(maxFarArmSep, `${guide.name} farArm should meaningfully diverge`).toBeGreaterThanOrEqual(8);
      }
      if (hasFarLeg) {
        expect(maxFarLegSep, `${guide.name} farLeg should meaningfully diverge`).toBeGreaterThanOrEqual(8);
      }

      expect(
        maxJointDelta > 0.5 || maxPulseDelta > 0.1,
        `${guide.name} should animate across cycle`
      ).toBe(true);

      // 7. Loop wrap continuity from t = 0.99 to t = 0
      const endRig = guide.sample(0.99);
      let maxWrapJump = 0;
      for (const key of JOINT_KEYS) {
        maxWrapJump = Math.max(maxWrapJump, dist(endRig[key], base[key]));
      }
      expect(maxWrapJump, `${guide.name} smooth loop wrap`).toBeLessThanOrEqual(18);
    }
  });

  it("renders valid SVG markup with muscle highlights for all 65 guides across all 4 presets", () => {
    for (const guide of EXERCISE_GUIDES) {
      const rig = guide.sample(guide.previewAt);
      for (const preset of VIEW_PRESETS) {
        const html = renderToStaticMarkup(
          createElement(ExerciseFigureSvg, {
            rig,
            highlightZones: guide.highlightZones,
            guideSlug: guide.slug,
            camera: preset.camera,
            interactiveStage: true,
            label: `${guide.name} (${preset.label})`,
          })
        );
        expect(html.startsWith("<svg"), `${guide.name} ${preset.label} renders <svg>`).toBe(true);
        expect(html, `${guide.name} ${preset.label} no NaN`).not.toContain("NaN");
        expect(html, `${guide.name} ${preset.label} no undefined`).not.toContain("undefined");
        expect(html, `${guide.name} ${preset.label} muscle highlight`).toContain("var(--exercise)");
      }
    }
  });

  it("normalizes yaw and shortest angular deltas cleanly across wrap boundaries", () => {
    expect(normalizeYaw(-180)).toBe(-180);
    expect(normalizeYaw(180)).toBe(-180);
    expect(normalizeYaw(270)).toBe(-90);
    expect(normalizeYaw(-270)).toBe(90);
    expect(normalizeYaw(-0)).toBe(0);

    expect(shortestAngleDelta(-170, 170)).toBe(-20);
    expect(shortestAngleDelta(170, -170)).toBe(20);
    expect(shortestAngleDelta(-90, 0)).toBe(90);
    expect(shortestAngleDelta(90, -90)).toBe(-180);
  });

  it("projects 3D points accurately in Side, Front, and Back views and stays in bounds across 1,040 views", () => {
    // At Side (0, 0), center plane x/y matches SVG coordinates 1:1
    const sideOrigin = projectPoint3D({ x: 15, y: 120, z: 0 }, { yawDeg: 0, pitchDeg: 0 });
    expect(sideOrigin.x).toBeCloseTo(135, 3);
    expect(sideOrigin.y).toBeCloseTo(120, 3);

    // At Front (-90, 0), +z (right side) maps left (-rx) and +x (front) moves closer (+z)
    const frontR = projectPoint3D({ x: 10, y: 104, z: 14 }, { yawDeg: -90, pitchDeg: 0 });
    const frontL = projectPoint3D({ x: 10, y: 104, z: -14 }, { yawDeg: -90, pitchDeg: 0 });
    expect(frontR.x).toBeLessThan(120);
    expect(frontL.x).toBeGreaterThan(120);
    expect(frontR.z).toBeGreaterThan(0);

    // At Back (+90, 0), +x (front) moves away (-z) and right/left flip horizontally
    const backR = projectPoint3D({ x: 10, y: 104, z: 14 }, { yawDeg: 90, pitchDeg: 0 });
    const backL = projectPoint3D({ x: 10, y: 104, z: -14 }, { yawDeg: 90, pitchDeg: 0 });
    expect(backR.x).toBeGreaterThan(120);
    expect(backL.x).toBeLessThan(120);
    expect(backR.z).toBeLessThan(0);

    // 65 guides x 4 timestamps x 4 presets = 1,040 views
    const timestamps = [0, 0.25, 0.5, 0.75];
    for (const guide of EXERCISE_GUIDES) {
      for (const t of timestamps) {
        const rig = guide.sample(t);
        const rig3 = liftRigTo3D(rig, guide.slug);
        for (const preset of VIEW_PRESETS) {
          for (const key of JOINT_KEYS) {
            const pt3 = rig3[key];
            expect(Number.isFinite(pt3.x), `${guide.slug} t=${t} ${key}.x`).toBe(true);
            expect(Number.isFinite(pt3.y), `${guide.slug} t=${t} ${key}.y`).toBe(true);
            expect(Number.isFinite(pt3.z), `${guide.slug} t=${t} ${key}.z`).toBe(true);

            const proj = projectPoint3D(pt3, preset.camera, rig3.pivotY);
            expect(proj.x, `${guide.slug} ${preset.id} t=${t} ${key}.x=${proj.x}`).toBeGreaterThanOrEqual(-12);
            expect(proj.x, `${guide.slug} ${preset.id} t=${t} ${key}.x=${proj.x}`).toBeLessThanOrEqual(252);
            expect(proj.y, `${guide.slug} ${preset.id} t=${t} ${key}.y=${proj.y}`).toBeGreaterThanOrEqual(-12);
            expect(proj.y, `${guide.slug} ${preset.id} t=${t} ${key}.y=${proj.y}`).toBeLessThanOrEqual(192);
          }
        }
      }
    }
  });

  it("maintains smooth joint trajectories, constant bone lengths, and zero elbow snaps across 200 frames for all 65 guides", () => {
    const N = 200;
    const d3 = (
      a: { x: number; y: number; z: number },
      b: { x: number; y: number; z: number }
    ) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const armAngleDeg = (a: Point, b: Point) =>
      (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const angleDeltaDeg = (a: number, b: number) =>
      Math.abs((((b - a + 540) % 360) + 360) % 360 - 180);
    const bendCross2D = (s: Point, e: Point, h: Point) =>
      (e[0] - s[0]) * (h[1] - s[1]) - (e[1] - s[1]) * (h[0] - s[0]);

    for (const guide of EXERCISE_GUIDES) {
      const rigs2 = Array.from({ length: N }, (_, i) => guide.sample(i / N));
      const rigs3 = rigs2.map((r) => liftRigTo3D(r, guide.slug));

      let minUA = Number.POSITIVE_INFINITY;
      let maxUA = 0;
      let minFA = Number.POSITIVE_INFINITY;
      let maxFA = 0;
      let prevSignL = 0;
      let prevSignR = 0;

      for (let i = 0; i < N; i += 1) {
        const p3 = rigs3[(i - 1 + N) % N];
        const r = rigs2[i];
        const rN = rigs2[(i + 1) % N];
        const c3 = rigs3[i];
        const n3 = rigs3[(i + 1) % N];

        const maxJump2D = Math.max(
          dist(r.elbowL, rN.elbowL),
          dist(r.elbowR, rN.elbowR),
          dist(r.handL, rN.handL),
          dist(r.handR, rN.handR),
          dist(r.kneeL, rN.kneeL),
          dist(r.kneeR, rN.kneeR)
        );
        expect(maxJump2D, `${guide.slug} 2D frame=${i} jump`).toBeLessThan(4.5);

        const maxJump3D = Math.max(
          d3(c3.elbowL, n3.elbowL),
          d3(c3.elbowR, n3.elbowR),
          d3(c3.handL, n3.handL),
          d3(c3.handR, n3.handR),
          d3(c3.kneeL, n3.kneeL),
          d3(c3.kneeR, n3.kneeR)
        );
        expect(maxJump3D, `${guide.slug} 3D frame=${i} jump`).toBeLessThan(4.5);

        const maxDeg = Math.max(
          angleDeltaDeg(armAngleDeg(r.shoulderL, r.elbowL), armAngleDeg(rN.shoulderL, rN.elbowL)),
          angleDeltaDeg(armAngleDeg(r.shoulderR, r.elbowR), armAngleDeg(rN.shoulderR, rN.elbowR)),
          angleDeltaDeg(armAngleDeg(r.elbowL, r.handL), armAngleDeg(rN.elbowL, rN.handL)),
          angleDeltaDeg(armAngleDeg(r.elbowR, r.handR), armAngleDeg(rN.elbowR, rN.handR))
        );
        expect(maxDeg, `${guide.slug} frame=${i} arm deg step`).toBeLessThan(18);

        const jerkR = Math.hypot(
          n3.elbowR.x - c3.elbowR.x - (c3.elbowR.x - p3.elbowR.x),
          n3.elbowR.y - c3.elbowR.y - (c3.elbowR.y - p3.elbowR.y),
          n3.elbowR.z - c3.elbowR.z - (c3.elbowR.z - p3.elbowR.z)
        );
        const jerkL = Math.hypot(
          n3.elbowL.x - c3.elbowL.x - (c3.elbowL.x - p3.elbowL.x),
          n3.elbowL.y - c3.elbowL.y - (c3.elbowL.y - p3.elbowL.y),
          n3.elbowL.z - c3.elbowL.z - (c3.elbowL.z - p3.elbowL.z)
        );
        expect(Math.max(jerkR, jerkL), `${guide.slug} frame=${i} 3D elbow jerk`).toBeLessThan(2.0);

        for (const side of ["L", "R"] as const) {
          const sPt = side === "L" ? c3.shoulderL : c3.shoulderR;
          const ePt = side === "L" ? c3.elbowL : c3.elbowR;
          const hPt = side === "L" ? c3.handL : c3.handR;
          const ua = d3(sPt, ePt);
          const fa = d3(ePt, hPt);
          minUA = Math.min(minUA, ua);
          maxUA = Math.max(maxUA, ua);
          minFA = Math.min(minFA, fa);
          maxFA = Math.max(maxFA, fa);
        }

        const crossL = bendCross2D(r.shoulderL, r.elbowL, r.handL);
        const crossR = bendCross2D(r.shoulderR, r.elbowR, r.handR);
        const signL = Math.abs(crossL) < 10 ? 0 : Math.sign(crossL);
        const signR = Math.abs(crossR) < 10 ? 0 : Math.sign(crossR);
        if (prevSignL !== 0 && signL !== 0) {
          expect(signL, `${guide.slug} frame=${i} left elbow flip`).toBe(prevSignL);
        }
        if (prevSignR !== 0 && signR !== 0) {
          expect(signR, `${guide.slug} frame=${i} right elbow flip`).toBe(prevSignR);
        }
        if (signL !== 0) prevSignL = signL;
        if (signR !== 0) prevSignR = signR;
      }

      expect(maxUA - minUA, `${guide.slug} 3D upper-arm drift`).toBeLessThanOrEqual(2.5);
      expect(maxFA - minFA, `${guide.slug} 3D forearm drift`).toBeLessThanOrEqual(2.5);
      expect(minUA, `${guide.slug} min 3D upper-arm length`).toBeGreaterThanOrEqual(18);
      expect(minFA, `${guide.slug} min 3D forearm length`).toBeGreaterThanOrEqual(17);
    }
  });

  it("resolves exact names, aliases, custom fallbacks, and phases", () => {
    expect(resolveExerciseGuide("")).toBeNull();
    expect(resolveExerciseGuide("   ", { category: "strength" })).toBeNull();

    const exact = resolveExerciseGuide("  barbell bench press ");
    expect(exact).not.toBeNull();
    expect(exact?.isFallback).toBe(false);
    expect(exact?.guide.name).toBe("Barbell Bench Press");

    const aliases: [string, string][] = [
      ["pushup", "Push-Up"],
      ["pullup", "Pull-Up"],
      ["rdl", "Romanian Deadlift"],
      ["ohp", "Overhead Press"],
      ["bench press", "Barbell Bench Press"],
      ["squat", "Back Squat"],
      ["bicep curl", "Dumbbell Curl"],
      ["tricep dip", "Dip"],
    ];
    for (const [input, expected] of aliases) {
      const resolved = resolveExerciseGuide(input);
      expect(resolved?.isFallback).toBe(false);
      expect(resolved?.guide.name).toBe(expected);
    }

    const custom = resolveExerciseGuide("Landmine Split Belt Press", {
      muscleGroup: "legs",
      category: "strength",
    });
    expect(custom).not.toBeNull();
    expect(custom?.isFallback).toBe(true);
    expect(custom?.guide.muscleGroup).toBe("legs");

    const bench = findExerciseGuide("Barbell Bench Press")!;
    expect(getPhaseAt(bench, 0).label).toBe(bench.phases[0].label);
    expect(getPhaseAt(bench, 0.45).label).toBe(bench.phases[1].label);
    expect(getPhaseAt(bench, 0.85).label).toBe(bench.phases[2].label);
  });
});
