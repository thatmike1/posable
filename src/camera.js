// Perspective camera presets and stable whole-move framing.
// Right-handed Y-up, figure faces +Z, +X is figure's left.

import { v3Add, v3Cross, v3Dot, v3Norm, v3Scale, v3Sub } from './math.js';

export const VIEW_PRESETS = {
  full:            { azimDeg: 18, elevDeg: 9,  fovDeg: 33 },
  front:           { azimDeg: 0,  elevDeg: 6,  fovDeg: 33 },
  'three-quarter': { azimDeg: 38, elevDeg: 14, fovDeg: 33 },
  side:            { azimDeg: 82, elevDeg: 9,  fovDeg: 33 },
  floor:           { azimDeg: 75, elevDeg: 15, fovDeg: 34 },
  upper:           { azimDeg: 16, elevDeg: 7,  fovDeg: 31, cropY: [0.85, 1.80] },
  head:            { azimDeg: 16, elevDeg: 5,  fovDeg: 27, cropY: [1.32, 1.82] },
};

/**
 * Pick the default camera view for a solved move.
 * Uses the move's declared view when present; if omitted on a low floor move,
 * automatically selects the side-on `floor` view so thigh, shin, and torso separate.
 */
export function defaultViewFor(solved) {
  const move = solved && solved.move;
  if (move && move.explicitView && move.view) return move.view;
  if (move && !move.seated && solved.overallBounds && solved.overallBounds.max[1] < 1.35) {
    return 'floor';
  }
  return (move && move.view) || 'full';
}

/**
 * Create a perspective camera framed stably around the move's overall bounding box,
 * so the viewport never jumps or zooms mid-animation.
 */
export function createCamera({ view = 'full', bounds, width, height, azimuthOffsetDeg = 0, elevOffsetDeg = 0 }) {
  const preset = VIEW_PRESETS[view] || VIEW_PRESETS.full;
  const azim = ((preset.azimDeg + azimuthOffsetDeg) * Math.PI) / 180;
  const elev = ((preset.elevDeg + elevOffsetDeg) * Math.PI) / 180;
  const fov = (preset.fovDeg * Math.PI) / 180;

  let minY = bounds.min[1];
  let maxY = bounds.max[1];
  if (preset.cropY) {
    minY = Math.max(minY, preset.cropY[0]);
    maxY = Math.max(minY + 0.35, Math.min(maxY + 0.08, preset.cropY[1]));
  } else {
    minY = Math.min(minY, 0);
  }

  const target = [
    bounds.center[0],
    (minY + maxY) * 0.5,
    bounds.center[2],
  ];

  const dir = [
    Math.sin(azim) * Math.cos(elev),
    Math.sin(elev),
    Math.cos(azim) * Math.cos(elev),
  ];

  const forward = v3Norm(v3Scale(dir, -1));
  const worldUp = [0, 1, 0];
  const right = v3Norm(v3Cross(forward, worldUp));
  const up = v3Cross(right, forward);

  const aspect = Math.max(0.4, width / Math.max(1, height));
  const halfTanV = Math.tan(fov * 0.5);
  const halfTanH = halfTanV * aspect;

  const xs = [bounds.min[0] - 0.08, bounds.max[0] + 0.08];
  const ys = [minY - 0.04, maxY + 0.08];
  const zs = [bounds.min[2] - 0.08, bounds.max[2] + 0.08];

  let reqDist = 1.45;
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

  function project(worldPt) {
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

  function worldToCam(worldPt) {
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

export function secondaryViewFor(primaryView) {
  if (primaryView === 'side') return 'front';
  if (primaryView === 'front') return 'three-quarter';
  if (primaryView === 'floor') return 'front';
  return 'side';
}
