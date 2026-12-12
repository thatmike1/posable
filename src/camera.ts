import { getWorldContactPoints, type Bounds } from './figure.js';
import type { Vec3 } from './math.js';
import type { SolvedMove } from './solver.js';
import { handGeometry } from './hands.js';

// perspective camera presets and stable whole-move framing.
// right-handed Y-up, figure faces +Z, +X is figure's left.

import { v3Add, v3Cross, v3Dot, v3Norm, v3Scale, v3Sub } from './math.js';

export const VIEW_PRESETS = {
  full:            { azimDeg: 18, elevDeg: 9,  fovDeg: 33 },
  front:           { azimDeg: 0,  elevDeg: 6,  fovDeg: 33 },
  'three-quarter': { azimDeg: 38, elevDeg: 14, fovDeg: 33 },
  side:            { azimDeg: 82, elevDeg: 9,  fovDeg: 33 },
  floor:           { azimDeg: 75, elevDeg: 15, fovDeg: 34 },
  overhead:        { azimDeg: 0,  elevDeg: 68, fovDeg: 33 },
  upper:           { azimDeg: 16, elevDeg: 7,  fovDeg: 31, cropY: [0.85, 1.80] },
  head:            { azimDeg: 16, elevDeg: 5,  fovDeg: 27, cropY: [1.32, 1.82] },
  hands:           { azimDeg: 0,  elevDeg: 13, fovDeg: 20 },
  feet:            { azimDeg: 37, elevDeg: 22, fovDeg: 25 },
};

export type View = keyof typeof VIEW_PRESETS;
export interface CameraAngles {
  azimDeg: number;
  elevDeg: number;
}
export type Camera = ReturnType<typeof createCamera>;
export type Projection = ReturnType<Camera['project']>;
export type CameraOptions = {
  view?: View; angles?: CameraAngles; bounds: Bounds; width: number; height: number;
  azimuthOffsetDeg?: number; elevOffsetDeg?: number;
};

export function isView(value: unknown): value is View {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(VIEW_PRESETS, value);
}

// fit the whole gesture once. a closing fist or pointing foot must not change the zoom.
const detailBounds = {
  hands: new WeakMap<SolvedMove, Bounds>(),
  feet: new WeakMap<SolvedMove, Bounds>(),
};
export function boundsForView(solved: SolvedMove, view: View): Bounds {
  if (view !== 'hands' && view !== 'feet') return solved.overallBounds;
  const cached = detailBounds[view].get(solved);
  if (cached) return cached;
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const include = (p: Vec3, radius: number) => {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i] - radius);
      max[i] = Math.max(max[i], p[i] + radius);
    }
  };
  for (const { fk, fingers } of solved.frames) {
    if (view === 'feet') {
      for (const { pos } of getWorldContactPoints(fk, ['footL', 'footR'])) include(pos, 0.02);
      for (const side of ['L', 'R'] as const) {
        const ankle = fk.worldPos[`foot${side}`];
        include(ankle, 0.056);
        const shin = v3Sub(fk.worldPos[`knee${side}`], ankle);
        include(v3Add(ankle, v3Scale(shin, 0.4)), 0.06);
      }
      continue;
    }
    for (const side of ['L', 'R'] as const) {
      if (fingers && !fingers[side]) continue;
      const { wrist, digits } = handGeometry(fk, side, fingers?.[side]);
      include(wrist, 0.036);
      const forearm = v3Sub(fk.worldPos[`elbow${side}`], wrist);
      include(v3Add(wrist, v3Scale(forearm, 0.22)), 0.027);
      for (const { joints, radius } of digits) for (const p of joints) include(p, radius);
    }
  }
  const bounds = { min, max, center: v3Scale(v3Add(min, max), 0.5) };
  detailBounds[view].set(solved, bounds);
  return bounds;
}

/**
 * pick the default camera view for a solved move.
 * uses the move's declared view when present; if omitted on a low floor move,
 * automatically selects the side-on `floor` view so thigh, shin, and torso separate.
 */
export function defaultViewFor(solved: Pick<SolvedMove, 'move' | 'overallBounds'>): View {
  const move = solved && solved.move;
  if (move && move.explicitView && move.view) return move.view;
  if (move && !move.seated && solved.overallBounds && solved.overallBounds.max[1] < 1.35) {
    return 'floor';
  }
  return (move && move.view) || 'full';
}

/**
 * create a perspective camera framed stably around the move's overall bounding box,
 * so the viewport never jumps or zooms mid-animation.
 */
export function createCamera({ view = 'full', angles, bounds, width, height, azimuthOffsetDeg = 0, elevOffsetDeg = 0 }: CameraOptions) {
  const preset = VIEW_PRESETS[view] || VIEW_PRESETS.full;
  const { azimDeg, elevDeg } = angles ?? preset;
  const azim = ((azimDeg + azimuthOffsetDeg) * Math.PI) / 180;
  // keep world up and the line of sight independent even at the poles.
  const elev = (Math.max(-89.99, Math.min(89.99, elevDeg + elevOffsetDeg)) * Math.PI) / 180;
  const fov = (preset.fovDeg * Math.PI) / 180;

  let minY = bounds.min[1];
  let maxY = bounds.max[1];
  if ('cropY' in preset) {
    minY = Math.max(minY, preset.cropY[0]);
    maxY = Math.max(minY + 0.35, Math.min(maxY + 0.08, preset.cropY[1]));
  } else if (view !== 'hands' && view !== 'feet') {
    minY = Math.min(minY, 0);
  }

  const target: Vec3 = [
    bounds.center[0],
    (minY + maxY) * 0.5,
    bounds.center[2],
  ];

  const dir: Vec3 = [
    Math.sin(azim) * Math.cos(elev),
    Math.sin(elev),
    Math.cos(azim) * Math.cos(elev),
  ];

  const forward = v3Norm(v3Scale(dir, -1));
  const worldUp: Vec3 = [0, 1, 0];
  const right = v3Norm(v3Cross(forward, worldUp));
  const up = v3Cross(right, forward);

  const aspect = Math.max(0.4, width / Math.max(1, height));
  const halfTanV = Math.tan(fov * 0.5);
  const halfTanH = halfTanV * aspect;

  const detail = view === 'hands' || view === 'feet';
  const margin = detail ? 0.006 : 0.08;
  const xs = [bounds.min[0] - margin, bounds.max[0] + margin];
  const ys = [minY - margin / 2, maxY + margin];
  const zs = [bounds.min[2] - margin, bounds.max[2] + margin];

  let reqDist = detail ? 0.36 : 1.45;
  const pad = 1.09;
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const rel = v3Sub([x, y, z], target);
        const rx = Math.abs(v3Dot(rel, right));
        const ry = Math.abs(v3Dot(rel, up));
        const rz = v3Dot(rel, dir);
        const dH = (rx * pad) / halfTanH + rz;
        const dV = (ry * pad) / halfTanV + rz;
        if (dH > reqDist) reqDist = dH;
        if (dV > reqDist) reqDist = dV;
      }
    }
  }

  const pos = v3Add(target, v3Scale(dir, reqDist));
  const focal = (height * 0.5) / halfTanV;
  const cx = width * 0.5;
  const cy = height * 0.5;

  function project(worldPt: Vec3) {
    const rel = v3Sub(worldPt, pos);
    const x = v3Dot(rel, right);
    const y = v3Dot(rel, up);
    const depth = v3Dot(rel, forward);
    const safeDepth = Math.max(0.15, depth);
    const scale = focal / safeDepth;
    return {
      x: cx + x * scale,
      y: cy - y * scale,
      depth,
      scale,
    };
  }

  function worldToCam(worldPt: Vec3): Vec3 {
    const rel = v3Sub(worldPt, pos);
    return [v3Dot(rel, right), v3Dot(rel, up), v3Dot(rel, forward)];
  }

  return {
    view,
    pos,
    target,
    right,
    up,
    forward,
    focal,
    width,
    height,
    distance: reqDist,
    project,
    worldToCam,
  };
}

export function secondaryViewFor(primaryView: View): View {
  if (primaryView === 'side') return 'front';
  if (primaryView === 'front') return 'three-quarter';
  if (primaryView === 'floor') return 'overhead';
  if (primaryView === 'overhead') return 'floor';
  return 'side';
}
