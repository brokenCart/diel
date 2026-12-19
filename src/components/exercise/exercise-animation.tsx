"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { getPhaseAt, type ExerciseGuide } from "@/lib/health/exercise-guides";
import {
  FLOOR_Y,
  HEAD_RADIUS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type LimbRig,
  type MuscleZone,
} from "@/lib/health/exercise-kinematics";
import {
  buildMuscleTargets3D,
  clampPitch,
  getDefaultCamera,
  liftRigTo3D,
  normalizeYaw,
  projectDiscPolygon,
  projectPoint3D,
  shortestAngleDelta,
  VIEW_PRESETS,
  type CameraAngles,
  type ProjectedPoint,
  type Vec3,
} from "@/lib/health/exercise-3d";
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  Pause,
  Play,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
}

interface DrawItem {
  readonly key: string;
  readonly z: number;
  readonly bias: number;
  readonly node: ReactNode;
}

function depthOpacity(z: number, torsoZ: number): number {
  const delta = z - torsoZ;
  if (delta >= -2) return 1;
  return Math.max(0.46, Math.min(1, 0.9 + delta * 0.015));
}

function midPoint2D(a: ProjectedPoint, b: ProjectedPoint): ProjectedPoint {
  return {
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5,
    z: (a.z + b.z) * 0.5,
    scale: (a.scale + b.scale) * 0.5,
  };
}

function avgVec3(pts: readonly Vec3[]): Vec3 {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
    sz += p.z;
  }
  const n = pts.length || 1;
  return { x: sx / n, y: sy / n, z: sz / n };
}

function renderProjectedCapsule(
  a: ProjectedPoint,
  b: ProjectedPoint,
  width: number,
  options?: {
    opacity?: number;
    halo?: boolean;
    stroke?: string;
  }
): ReactNode {
  const scale = (a.scale + b.scale) * 0.5;
  const w = width * scale;
  const stroke = options?.stroke ?? "currentColor";
  const opacity = options?.opacity ?? 1;
  return (
    <>
      {options?.halo ? (
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke="var(--svg-halo)"
          strokeWidth={w + 4.2 * scale}
          strokeLinecap="round"
        />
      ) : null}
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke={stroke}
        strokeWidth={w}
        strokeLinecap="round"
        opacity={opacity}
      />
    </>
  );
}

export function ExerciseFigureSvg({
  rig,
  highlightZones,
  guideSlug,
  camera,
  interactiveStage = false,
  label,
  className,
}: {
  rig: LimbRig;
  highlightZones: readonly MuscleZone[];
  guideSlug?: string;
  camera?: CameraAngles;
  interactiveStage?: boolean;
  label?: string;
  className?: string;
}) {
  const cam = camera ?? getDefaultCamera(rig.view, guideSlug);
  const rig3 = liftRigTo3D(rig, guideSlug);
  const p = (pt: Vec3) => projectPoint3D(pt, cam, rig3.pivotY);

  const head = p(rig3.head);
  const neck = p(rig3.neck);
  const sL = p(rig3.shoulderL);
  const sR = p(rig3.shoulderR);
  const eL = p(rig3.elbowL);
  const eR = p(rig3.elbowR);
  const hL = p(rig3.handL);
  const hR = p(rig3.handR);
  const hpL = p(rig3.hipL);
  const hpR = p(rig3.hipR);
  const kL = p(rig3.kneeL);
  const kR = p(rig3.kneeR);
  const aL = p(rig3.ankleL);
  const aR = p(rig3.ankleR);
  const fL = p(rig3.footL);
  const fR = p(rig3.footR);

  const sMid = midPoint2D(sL, sR);
  const hpMid = midPoint2D(hpL, hpR);
  const torsoZ = (sMid.z + hpMid.z) * 0.5;
  const showFloor = !rig3.hasWater && !rig3.hasIncline && !rig3.hasWall;

  // Ground turntable ring / reference floor
  const floorLeft = p({ x: -88, y: FLOOR_Y, z: 0 });
  const floorRight = p({ x: 88, y: FLOOR_Y, z: 0 });
  const ringPointsAttr = interactiveStage
    ? projectDiscPolygon(
        { x: 0, y: FLOOR_Y, z: 0 },
        { x: 0, y: 1, z: 0 },
        44,
        cam,
        rig3.pivotY,
        24
      ).pointsAttr
    : null;
  const frontTickA = p({ x: 44, y: FLOOR_Y, z: 0 });
  const frontTickB = p({ x: 50, y: FLOOR_Y, z: 0 });

  const drawList: DrawItem[] = [];

  // Torso core quad + spine capsule
  const torsoScale = (sMid.scale + hpMid.scale) * 0.5;
  drawList.push({
    key: "torso",
    z: torsoZ,
    bias: 0,
    node: (
      <g key="torso">
        <line
          x1={sMid.x}
          y1={sMid.y}
          x2={hpMid.x}
          y2={hpMid.y}
          stroke="currentColor"
          strokeWidth={11.2 * torsoScale}
          strokeLinecap="round"
        />
        <polygon
          points={`${sL.x.toFixed(1)},${sL.y.toFixed(1)} ${sR.x.toFixed(1)},${sR.y.toFixed(1)} ${hpR.x.toFixed(1)},${hpR.y.toFixed(1)} ${hpL.x.toFixed(1)},${hpL.y.toFixed(1)}`}
          fill="currentColor"
          stroke="currentColor"
          strokeWidth={4.5 * torsoScale}
          strokeLinejoin="round"
        />
        {renderProjectedCapsule(sMid, neck, 5)}
      </g>
    ),
  });

  // Head with subtle separation halo
  drawList.push({
    key: "head",
    z: head.z,
    bias: 0.02,
    node: (
      <g key="head">
        <circle
          cx={head.x}
          cy={head.y}
          r={(HEAD_RADIUS + 1.2) * head.scale}
          fill="var(--svg-halo)"
        />
        <circle cx={head.x} cy={head.y} r={HEAD_RADIUS * head.scale} fill="currentColor" />
      </g>
    ),
  });

  // Bilateral 3D limb chains
  const addSegment = (
    key: string,
    ptA: ProjectedPoint,
    ptB: ProjectedPoint,
    width: number,
    bias = 0.04
  ) => {
    const z = (ptA.z + ptB.z) * 0.5;
    const isNear = z > torsoZ + 2.5;
    drawList.push({
      key,
      z,
      bias,
      node: (
        <g key={key}>
          {renderProjectedCapsule(ptA, ptB, width, {
            opacity: depthOpacity(z, torsoZ),
            halo: isNear,
          })}
        </g>
      ),
    });
  };

  addSegment("thigh-L", hpL, kL, 8.5, 0.03);
  addSegment("shin-L", kL, aL, 7, 0.03);
  addSegment("foot-L", aL, fL, 5, 0.03);
  addSegment("thigh-R", hpR, kR, 8.5, 0.03);
  addSegment("shin-R", kR, aR, 7, 0.03);
  addSegment("foot-R", aR, fR, 5, 0.03);

  addSegment("uarm-L", sL, eL, 7, 0.05);
  addSegment("farm-L", eL, hL, 6, 0.05);
  addSegment("uarm-R", sR, eR, 7, 0.05);
  addSegment("farm-R", eR, hR, 6, 0.05);

  // 3D Muscle target highlights participating in Z sort
  highlightZones.forEach((zone, zIdx) => {
    const targets = buildMuscleTargets3D(zone, rig3);
    targets.forEach((target, tIdx) => {
      if (target.kind === "deltoid") {
        const pt = p(target.points[0]);
        const op = pt.z < torsoZ - 2 ? 0.32 : 0.9;
        drawList.push({
          key: `mz-${zone}-${zIdx}-${tIdx}`,
          z: pt.z,
          bias: 0.08,
          node: (
            <circle
              key={`mz-${zone}-${zIdx}-${tIdx}`}
              cx={pt.x}
              cy={pt.y}
              r={(target.width * 0.5) * pt.scale}
              fill="var(--exercise)"
              opacity={op}
            />
          ),
        });
      } else {
        const pa = p(target.points[0]);
        const pb = p(target.points[1] ?? target.points[0]);
        const avgZ = (pa.z + pb.z) * 0.5;
        const op = avgZ < torsoZ - 2 ? 0.3 : 0.9;
        drawList.push({
          key: `mz-${zone}-${zIdx}-${tIdx}`,
          z: avgZ,
          bias: 0.08,
          node: (
            <g key={`mz-${zone}-${zIdx}-${tIdx}`}>
              {renderProjectedCapsule(pa, pb, target.width, {
                stroke: "var(--exercise)",
                opacity: op,
              })}
            </g>
          ),
        });
      }
    });
  });

  // 3D Equipment geometry
  rig3.equipment.forEach((spec, idx) => {
    const baseKey = `eq-${spec.kind}-${idx}`;
    switch (spec.kind) {
      case "mat": {
        const pts = spec.corners.map(p);
        const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25 - 32;
        drawList.push({
          key: baseKey,
          z: avgZ,
          bias: -1,
          node: (
            <polygon
              key={baseKey}
              points={pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ")}
              fill="var(--fill)"
              stroke="var(--separator)"
              strokeWidth={1.4}
              strokeLinejoin="round"
            />
          ),
        });
        break;
      }
      case "quad": {
        const pts = spec.corners.map(p);
        const center = avgVec3(spec.corners);
        const isHorizontalSupport =
          spec.role === "bg" &&
          Math.abs(spec.corners[0].y - spec.corners[2].y) <= 10 &&
          center.y >= FLOOR_Y - 46;
        const rawZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
        const z = isHorizontalSupport ? rawZ - 11 : spec.fill === "water" ? rawZ - 18 : rawZ;
        const fill =
          spec.fill === "water" || spec.fill === "exercise"
            ? "var(--exercise)"
            : spec.fill === "card"
            ? "var(--surface)"
            : "var(--fill)";
        const fillOpacity = spec.fill === "water" ? 0.14 : spec.fill === "wall" ? 0.6 : 1;
        drawList.push({
          key: baseKey,
          z,
          bias: spec.role === "bg" ? -0.3 : 0.3,
          node: (
            <polygon
              key={baseKey}
              points={pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ")}
              fill={fill}
              fillOpacity={fillOpacity}
              stroke={spec.fill === "water" ? "var(--exercise)" : "var(--secondary)"}
              strokeWidth={spec.strokeWidth ?? 1.4}
              strokeLinejoin="round"
              opacity={spec.opacity ?? 1}
            />
          ),
        });
        break;
      }
      case "line": {
        const a = p(spec.a);
        const b = p(spec.b);
        const scale = (a.scale + b.scale) * 0.5;
        const avgZ = (a.z + b.z) * 0.5;
        drawList.push({
          key: baseKey,
          z: avgZ,
          bias: spec.role === "bg" ? -0.25 : 0.2,
          node: (
            <line
              key={baseKey}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={spec.accent ? "var(--exercise)" : "var(--secondary)"}
              strokeWidth={spec.width * scale}
              strokeLinecap="round"
              opacity={spec.opacity ?? (spec.accent ? 0.85 : 0.82)}
            />
          ),
        });
        break;
      }
      case "capsule": {
        const a = p(spec.a);
        const b = p(spec.b);
        const avgZ = (a.z + b.z) * 0.5;
        const stroke =
          spec.fill === "exercise"
            ? "var(--exercise)"
            : spec.fill === "card"
            ? "var(--surface)"
            : spec.fill === "fill"
            ? "var(--fill)"
            : "var(--secondary)";
        drawList.push({
          key: baseKey,
          z: avgZ,
          bias: spec.role === "bg" ? -0.2 : 0.22,
          node: (
            <g key={baseKey}>
              {renderProjectedCapsule(a, b, spec.width, {
                stroke,
                opacity: 0.9,
              })}
            </g>
          ),
        });
        break;
      }
      case "disc": {
        const poly = projectDiscPolygon(spec.center, spec.normal, spec.radius, cam, rig3.pivotY);
        const center2 = p(spec.center);
        const isBall = spec.variant === "ball";
        const isPlate = spec.variant === "plate";
        const isHold = spec.variant === "hold";
        drawList.push({
          key: baseKey,
          z: isPlate || isHold ? poly.avgZ : center2.z,
          bias: spec.role === "bg" ? -0.2 : 0.25,
          node: isBall ? (
            <g key={baseKey}>
              <circle
                cx={center2.x}
                cy={center2.y}
                r={spec.radius * center2.scale}
                fill="var(--exercise)"
                fillOpacity={spec.basketball ? 0.82 : 0.22}
                stroke={spec.basketball ? "var(--exercise)" : "currentColor"}
                strokeWidth={1.8 * center2.scale}
              />
            </g>
          ) : (
            <polygon
              key={baseKey}
              points={poly.pointsAttr}
              fill={isHold || isPlate ? "var(--exercise)" : "var(--surface)"}
              fillOpacity={isHold ? 0.8 : isPlate ? 0.82 : 0.9}
              stroke={isPlate ? "var(--exercise)" : "var(--secondary)"}
              strokeWidth={(isPlate ? 1.4 : 2) * center2.scale}
              strokeLinejoin="round"
            />
          ),
        });
        break;
      }
      case "polyline": {
        const pts = spec.points.map(p);
        let zSum = 0;
        for (const q of pts) zSum += q.z;
        const avgZ = zSum / (pts.length || 1);
        drawList.push({
          key: baseKey,
          z: avgZ,
          bias: spec.role === "bg" ? -0.15 : 0.2,
          node: (
            <polyline
              key={baseKey}
              points={pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ")}
              fill="none"
              stroke={spec.accent ? "var(--exercise)" : "var(--secondary)"}
              strokeWidth={spec.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={spec.opacity ?? 0.8}
            />
          ),
        });
        break;
      }
      case "racketHead": {
        const coords: string[] = [];
        let zSum = 0;
        const segs = 12;
        for (let i = 0; i < segs; i++) {
          const theta = (i / segs) * Math.PI * 2;
          const c = Math.cos(theta);
          const s = Math.sin(theta);
          const pt3: Vec3 = {
            x: spec.center.x + spec.axisU.x * c + spec.axisV.x * s,
            y: spec.center.y + spec.axisU.y * c + spec.axisV.y * s,
            z: spec.center.z + spec.axisU.z * c + spec.axisV.z * s,
          };
          const q = p(pt3);
          zSum += q.z;
          coords.push(`${q.x.toFixed(1)},${q.y.toFixed(1)}`);
        }
        drawList.push({
          key: baseKey,
          z: zSum / segs,
          bias: spec.role === "bg" ? -0.15 : 0.25,
          node: (
            <polygon
              key={baseKey}
              points={coords.join(" ")}
              fill="var(--exercise)"
              fillOpacity={0.14}
              stroke="var(--secondary)"
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
          ),
        });
        break;
      }
    }
  });

  drawList.sort((a, b) => a.z - b.z || a.bias - b.bias);

  // Project guide overlay cleanly
  let guideNode: ReactNode = null;
  if (rig3.guide) {
    if (rig3.guide.kind === "line" && rig3.guide.points.length >= 2) {
      const a = p(rig3.guide.points[0]);
      const b = p(rig3.guide.points[1]);
      guideNode = (
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke="var(--exercise)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          strokeLinecap="round"
          opacity={0.45}
        />
      );
    } else if (rig3.guide.kind === "pulse" && rig3.guide.points.length >= 1) {
      const c = p(rig3.guide.points[0]);
      guideNode = (
        <circle
          cx={c.x}
          cy={c.y}
          r={((rig3.guide.radius ?? 14) + rig3.pulse * 4) * c.scale}
          fill="none"
          stroke="var(--exercise)"
          strokeWidth={1.5}
          opacity={0.35}
        />
      );
    } else if (rig3.guide.kind === "arc" && rig3.guide.points.length >= 2) {
      const pts = rig3.guide.points.map(p);
      const d =
        pts.length === 3
          ? `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} Q ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)} ${pts[2].x.toFixed(1)} ${pts[2].y.toFixed(1)}`
          : `M ${pts.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" L ")}`;
      guideNode = (
        <path
          d={d}
          fill="none"
          stroke="var(--exercise)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          strokeLinecap="round"
          opacity={0.45}
        />
      );
    }
  }

  return (
    <svg
      viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("block h-full w-full text-label select-none", className)}
    >
      {/* Turntable floor ring / baseline */}
      {showFloor ? (
        <g aria-hidden="true">
          {ringPointsAttr ? (
            <>
              <polygon
                points={ringPointsAttr}
                fill="none"
                stroke="var(--separator)"
                strokeWidth={1.2}
                opacity={0.85}
              />
              <line
                x1={frontTickA.x}
                y1={frontTickA.y}
                x2={frontTickB.x}
                y2={frontTickB.y}
                stroke="var(--exercise)"
                strokeWidth={1.8}
                strokeLinecap="round"
                opacity={0.65}
              />
            </>
          ) : (
            <line
              x1={floorLeft.x}
              y1={floorLeft.y}
              x2={floorRight.x}
              y2={floorRight.y}
              stroke="var(--separator)"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          )}
        </g>
      ) : null}

      {guideNode}

      {drawList.map((item) => item.node)}
    </svg>
  );
}

export function ExerciseThumbnail({
  guide,
  active = false,
  className,
}: {
  guide: ExerciseGuide;
  active?: boolean;
  className?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [animT, setAnimT] = useState(guide.previewAt);
  const tRef = useRef(guide.previewAt);
  const shouldAnimate = active && !reducedMotion;

  useEffect(() => {
    if (!shouldAnimate) return;
    tRef.current = guide.previewAt;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      const next = (tRef.current + dt / guide.cycleMs) % 1;
      tRef.current = next;
      setAnimT(next);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [shouldAnimate, guide.cycleMs, guide.previewAt]);

  const displayT = shouldAnimate ? animT : guide.previewAt;
  const rig = guide.sample(displayT);

  return (
    <div
      className={cn(
        "relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-canvas [--svg-halo:var(--canvas)] dark:bg-group dark:[--svg-halo:var(--group)]",
        className
      )}
    >
      <ExerciseFigureSvg
        rig={rig}
        highlightZones={guide.highlightZones}
        guideSlug={guide.slug}
      />
    </div>
  );
}

function isSameCamera(a: CameraAngles, b: CameraAngles): boolean {
  return (
    Math.abs(shortestAngleDelta(a.yawDeg, b.yawDeg)) < 4 &&
    Math.abs(a.pitchDeg - b.pitchDeg) < 4
  );
}

export function ExerciseAnimation({
  guide,
  compact = false,
  paused = false,
  className,
}: {
  guide: ExerciseGuide;
  compact?: boolean;
  paused?: boolean;
  className?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);

  const initialDefault = getDefaultCamera(guide.sample(guide.previewAt).view, guide.slug);
  const [guideStateKey, setGuideStateKey] = useState(guide.slug);
  const [t, setT] = useState(guide.previewAt);
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState === "visible"
  );

  const [camera, setCamera] = useState<CameraAngles>(initialDefault);
  const [tweenTarget, setTweenTarget] = useState<CameraAngles | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasRotated, setHasRotated] = useState(false);

  if (guideStateKey !== guide.slug) {
    const nextDefault = getDefaultCamera(guide.sample(guide.previewAt).view, guide.slug);
    setGuideStateKey(guide.slug);
    setT(guide.previewAt);
    setUserPlaying(null);
    setCamera(nextDefault);
    setTweenTarget(null);
    setIsDragging(false);
  }

  const playing = userPlaying ?? !reducedMotion;
  const activePlay = playing && !paused;
  const tRef = useRef(t);
  const cameraRef = useRef(camera);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setInView(entries[0].isIntersecting);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => {
      setTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (!activePlay || !inView || !tabVisible) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      const next = (tRef.current + (dt * speed) / guide.cycleMs) % 1;
      tRef.current = next;
      setT(next);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activePlay, inView, tabVisible, speed, guide.cycleMs]);

  useEffect(() => {
    if (!tweenTarget) return;
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(50, Math.max(1, now - last));
      last = now;
      const curr = cameraRef.current;
      const dYaw = shortestAngleDelta(curr.yawDeg, tweenTarget.yawDeg);
      const dPitch = tweenTarget.pitchDeg - curr.pitchDeg;

      if (Math.abs(dYaw) < 0.35 && Math.abs(dPitch) < 0.35) {
        cameraRef.current = tweenTarget;
        setCamera(tweenTarget);
        setTweenTarget(null);
        return;
      }

      const alpha = 1 - Math.exp(-dt * 0.016);
      const next: CameraAngles = {
        yawDeg: normalizeYaw(curr.yawDeg + dYaw * alpha),
        pitchDeg: clampPitch(curr.pitchDeg + dPitch * alpha),
      };
      cameraRef.current = next;
      setCamera(next);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [tweenTarget]);

  const rig = guide.sample(t);
  const phase = getPhaseAt(guide, t);
  const defaultCam = getDefaultCamera(rig.view, guide.slug);
  const isCustomView = !isSameCamera(camera, defaultCam);

  function togglePlay() {
    setUserPlaying((curr) => !(curr ?? !reducedMotion));
  }

  function resetPose() {
    tRef.current = 0;
    setT(0);
    setUserPlaying(true);
  }

  function jumpToPhase(focusAt: number) {
    tRef.current = focusAt;
    setT(focusAt);
    setUserPlaying(false);
  }

  function goToCamera(target: CameraAngles) {
    setHasRotated(true);
    if (reducedMotion) {
      cameraRef.current = target;
      setCamera(target);
      setTweenTarget(null);
      return;
    }
    setTweenTarget(target);
  }

  useEffect(() => {
    function clearDrag() {
      if (dragRef.current === null) return;
      dragRef.current = null;
      setIsDragging(false);
    }
    window.addEventListener("blur", clearDrag);
    return () => window.removeEventListener("blur", clearDrag);
  }, []);

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || dragRef.current !== null) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    setTweenTarget(null);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture may be refused on synthetic or cancelled pointers.
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const totalDist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (!drag.moved && totalDist <= 4) return;

    if (!drag.moved) {
      drag.moved = true;
      setIsDragging(true);
      setHasRotated(true);
    }

    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;

    const next: CameraAngles = {
      yawDeg: normalizeYaw(cameraRef.current.yawDeg + dx * 0.75),
      pitchDeg: clampPitch(cameraRef.current.pitchDeg + dy * 0.45),
    };
    cameraRef.current = next;
    setCamera(next);
  }

  function handlePointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasTap = !drag.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (e.type === "pointerup" && wasTap) {
      togglePlay();
    }
  }

  function handleStageKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    switch (e.key) {
      case "ArrowLeft": {
        e.preventDefault();
        setTweenTarget(null);
        setHasRotated(true);
        const next: CameraAngles = {
          yawDeg: normalizeYaw(cameraRef.current.yawDeg - 15),
          pitchDeg: cameraRef.current.pitchDeg,
        };
        cameraRef.current = next;
        setCamera(next);
        break;
      }
      case "ArrowRight": {
        e.preventDefault();
        setTweenTarget(null);
        setHasRotated(true);
        const next: CameraAngles = {
          yawDeg: normalizeYaw(cameraRef.current.yawDeg + 15),
          pitchDeg: cameraRef.current.pitchDeg,
        };
        cameraRef.current = next;
        setCamera(next);
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        setTweenTarget(null);
        setHasRotated(true);
        const next: CameraAngles = {
          yawDeg: cameraRef.current.yawDeg,
          pitchDeg: clampPitch(cameraRef.current.pitchDeg + 8),
        };
        cameraRef.current = next;
        setCamera(next);
        break;
      }
      case "ArrowDown": {
        e.preventDefault();
        setTweenTarget(null);
        setHasRotated(true);
        const next: CameraAngles = {
          yawDeg: cameraRef.current.yawDeg,
          pitchDeg: clampPitch(cameraRef.current.pitchDeg - 8),
        };
        cameraRef.current = next;
        setCamera(next);
        break;
      }
      case "r":
      case "R": {
        e.preventDefault();
        goToCamera(defaultCam);
        break;
      }
      case " ":
      case "Enter": {
        e.preventDefault();
        togglePlay();
        break;
      }
      default:
        break;
    }
  }

  const sliderPercent = Math.min(100, Math.max(0, Math.round(t * 100)));

  return (
    <div
      ref={containerRef}
      className={cn(
        "space-y-3 rounded-2xl bg-fill/75",
        compact ? "p-3" : "p-4",
        className
      )}
    >
      <div
        role="application"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
        onKeyDown={handleStageKeyDown}
        aria-label={`${guide.name} 3D view. Drag or use arrow keys to rotate, R to reset angle, space to pause or play.`}
        className={cn(
          "relative block w-full touch-none overflow-hidden rounded-xl bg-group [--svg-halo:var(--group)] focus-visible:outline-2 focus-visible:outline-exercise",
          isDragging ? "cursor-grabbing" : "cursor-grab",
          compact ? "aspect-[16/10]" : "aspect-[4/3]"
        )}
      >
        <ExerciseFigureSvg
          rig={rig}
          highlightZones={guide.highlightZones}
          guideSlug={guide.slug}
          camera={camera}
          interactiveStage
          label={`${guide.name}: ${phase.label}`}
        />

        {!hasRotated && !reducedMotion ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-fill/90 px-2.5 py-0.5 text-cap font-medium text-secondary"
          >
            Drag to rotate
          </span>
        ) : null}

        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-fill px-2 py-0.5 text-cap font-semibold text-secondary"
        >
          {playing ? `${speed}×` : "Paused"}
        </span>
      </div>

      {/* 3D Camera Angle Presets */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div
          role="group"
          aria-label="Camera angle"
          className="inline-flex items-center rounded-full bg-group p-0.5"
        >
          {VIEW_PRESETS.map((preset) => {
            const active = isSameCamera(camera, preset.camera);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => goToCamera(preset.camera)}
                className={cn(
                  "h-7 rounded-full px-2.5 text-cap font-semibold transition duration-150 ease-ios active:scale-95",
                  active
                    ? "bg-orange-500/15 text-exercise"
                    : "text-secondary hover:text-label"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => goToCamera(defaultCam)}
          disabled={!isCustomView}
          aria-label="Reset camera angle"
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-full bg-group px-2.5 text-cap font-semibold text-secondary transition duration-150 ease-ios active:scale-95",
            isCustomView ? "hover:text-label" : "opacity-40"
          )}
        >
          <ArrowsClockwise className="size-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Live synchronized phase cue */}
      <div className="min-h-10 px-0.5">
        <p className="text-foot font-semibold text-exercise">{phase.label}</p>
        <p className="text-foot text-secondary">{phase.cue}</p>
      </div>

      {/* Scrubber */}
      <div className="px-0.5">
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={sliderPercent}
          aria-label={`${guide.name} movement progress`}
          aria-valuetext={`${sliderPercent}%, ${phase.label}`}
          onChange={(e) => {
            const nextT = Number(e.target.value) / 100;
            tRef.current = nextT;
            setT(nextT);
            setUserPlaying(false);
          }}
          className="guide-scrubber"
          style={
            {
              "--scrubber-pct": `${(t * 100).toFixed(1)}%`,
            } as CSSProperties
          }
        />
      </div>

      {/* Controls & phase steps */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Pause" : "Play"}
            className="flex h-8 items-center gap-1 rounded-full bg-label px-3 text-foot font-semibold text-inverse transition duration-150 ease-ios hover:opacity-90 active:scale-95"
          >
            {playing ? (
              <>
                <Pause weight="fill" className="size-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play weight="fill" className="size-3.5" aria-hidden="true" />
                Play
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 0.5 : 1))}
            aria-label={speed === 1 ? "Switch to half speed" : "Switch to normal speed"}
            className={cn(
              "h-8 rounded-full px-2.5 text-foot font-semibold tabular-nums transition duration-150 ease-ios active:scale-95",
              speed === 0.5
                ? "bg-orange-500/15 text-exercise"
                : "bg-group text-secondary hover:text-label"
            )}
          >
            {speed === 0.5 ? "0.5×" : "1×"}
          </button>
          <button
            type="button"
            onClick={resetPose}
            aria-label="Restart animation"
            className="flex size-8 items-center justify-center rounded-full bg-group text-secondary transition duration-150 ease-ios hover:text-label active:scale-90"
          >
            <ArrowCounterClockwise
              weight="bold"
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {guide.phases.map((p) => {
            const isCurrent = p.label === phase.label;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={!playing && isCurrent}
                onClick={() => jumpToPhase(p.focusAt)}
                className={cn(
                  "h-7 rounded-full px-2.5 text-cap font-semibold transition duration-150 ease-ios active:scale-95",
                  isCurrent
                    ? "bg-orange-500/15 text-exercise"
                    : "bg-group text-secondary hover:text-label"
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
