import { fitEnvelope, type ViewBounds } from './framing.js';
export { boundsForView, type ViewBounds } from './framing.js';
import type { Vec3 } from './math.js';
import type { SolvedMove } from './solver.js';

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
  focus:           { azimDeg: 18, elevDeg: 9,  fovDeg: 19 },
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
  view?: View; angles?: CameraAngles; bounds: ViewBounds; width: number; height: number;
  azimuthOffsetDeg?: number; elevOffsetDeg?: number;
};

export function isView(value: unknown): value is View {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(VIEW_PRESETS, value);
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

function direction({ azimDeg, elevDeg }: CameraAngles, turn = 0, tilt = 0): Vec3 {
  const azim = ((azimDeg + turn) * Math.PI) / 180;
  // keep world up and the line of sight independent even at the poles.
  const elev = (Math.max(-89.99, Math.min(89.99, elevDeg + tilt)) * Math.PI) / 180;
  return [
    Math.sin(azim) * Math.cos(elev),
    Math.sin(elev),
    Math.cos(azim) * Math.cos(elev),
  ];
}

/**
 * create a perspective camera framed stably around the move's overall bounding box,
 * so the viewport never jumps or zooms mid-animation.
 */
export function createCamera({ view = 'full', angles, bounds, width, height, azimuthOffsetDeg = 0, elevOffsetDeg = 0 }: CameraOptions) {
  const preset = isView(view) ? VIEW_PRESETS[view] : VIEW_PRESETS.full;
  const dir = direction(angles ?? preset, azimuthOffsetDeg, elevOffsetDeg);
  const fov = (preset.fovDeg * Math.PI) / 180;

  const forward = v3Norm(v3Scale(dir, -1));
  const worldUp: Vec3 = [0, 1, 0];
  const right = v3Norm(v3Cross(forward, worldUp));
  const up = v3Cross(right, forward);

  const aspect = Math.max(1, width) / Math.max(1, height);
  const halfTanV = Math.tan(fov * 0.5);
  const halfTanH = halfTanV * aspect;

  // leave a little room for ink at thumbnail sizes as well as a percentage margin.
  const inset = (pixels: number) => Math.max(0.6, 0.9 - 5 / Math.max(1, pixels));
  const { target: center, distance: reqDist } = bounds.envelope?.length
    ? fitEnvelope(bounds.envelope, bounds.center, dir, right, up, halfTanH * inset(width), halfTanV * inset(height))
    : fitBox(bounds, view, dir, right, up, halfTanH, halfTanV);

  const target: Vec3 = [...center];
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

// preserve the original box-only API for callers without a solved motion.
function fitBox(bounds: ViewBounds, view: View, dir: Vec3, right: Vec3, up: Vec3, halfTanH: number, halfTanV: number) {
  let minY = bounds.min[1];
  let maxY = bounds.max[1];
  const detail = view === 'hands' || view === 'feet' || view === 'focus';
  if (view === 'head' || view === 'upper') {
    const preset = VIEW_PRESETS[view];
    minY = Math.max(minY, preset.cropY[0]);
    maxY = Math.max(minY + 0.35, Math.min(maxY + 0.08, preset.cropY[1]));
  } else if (!detail) {
    minY = Math.min(minY, 0);
  }

  const target: Vec3 = [
    bounds.center[0],
    (minY + maxY) * 0.5,
    bounds.center[2],
  ];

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
  return { target, distance: reqDist };
}

export function secondaryViewFor(primaryView: View, angles?: CameraAngles): View {
  if (angles) {
    // a custom angle can be exactly side-on even when the preset says full.
    // looking down the same line from behind hides the same depth.
    const axis = direction(angles);
    const alignment = (view: View) => Math.abs(v3Dot(axis, direction(VIEW_PRESETS[view])));
    if (primaryView === 'floor' && alignment('overhead') < Math.SQRT1_2) return 'overhead';
    return alignment('front') < alignment('side') ? 'front' : 'side';
  }
  if (primaryView === 'side') return 'front';
  if (primaryView === 'front') return 'three-quarter';
  if (primaryView === 'floor') return 'overhead';
  if (primaryView === 'overhead') return 'floor';
  return 'side';
}
