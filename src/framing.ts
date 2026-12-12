import type { FocusWeights } from './focus.js';
import type { View } from './camera.js';
import { SEAT_HEIGHT, SIDES, type Bounds, type Bone } from './figure.js';
import { propBounds } from './equipment.js';
import { handGeometry } from './hands.js';
import { m3MulVec, v3Add, v3Dot, v3Lerp, v3Scale, type Vec3 } from './math.js';
import type { SolvedMove } from './solver.js';
import { supportSurface } from './support.js';

// centres and radii of the parts to keep visible, in world metres. the camera
// fits these across the whole motion, including the return to the first pose.
export type ViewBounds = Bounds & { envelope?: Float32Array };
type Region = 'full' | 'upper' | 'head' | 'hands' | 'feet' | 'focus';
const regions = new WeakMap<SolvedMove, Partial<Record<Region, ViewBounds>>>();

export function boundsForView(solved: SolvedMove, view: View): ViewBounds {
  const region = view === 'focus' || view === 'hands' || view === 'feet' || view === 'head' || view === 'upper'
    ? view : 'full';
  const cache = regions.get(solved) ?? {};
  if (cache[region]) return cache[region];
  regions.set(solved, cache);

  // include both sides through a change in highlights. a moving camera would
  // hide a subtle weight shift, even if it kept the working joint centred.
  const focus: FocusWeights | null = region === 'focus' ? {} : null;
  if (focus) {
    for (const { focusWeights } of solved.frames) Object.assign(focus, focusWeights);
    if (!Object.keys(focus).length) {
      cache.focus = boundsForView(solved, 'full');
      return cache.focus;
    }
  }
  const visible = (bone: Bone) => !focus || !!focus[bone];

  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const points: number[] = [];
  const include = (p: Vec3, radius: number) => {
    points.push(p[0], p[1], p[2], radius);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i] - radius);
      max[i] = Math.max(max[i], p[i] + radius);
    }
  };

  for (const { fk, fingers, props } of solved.frames) {
    if (props && region !== 'feet' && region !== 'head') {
      const held = focus ? props.filter(p => {
        if (p.kind === 'band' || p.heldBy === 'hands') return focus.handL || focus.handR;
        return p.heldBy && focus[p.heldBy];
      }) : props;
      propBounds(held, include);
    }
    const w = fk.worldPos;
    const local = (bone: Bone, offset: Vec3, radius: number) =>
      include(v3Add(w[bone], m3MulVec(fk.worldRot[bone], offset)), radius);
    if (region === 'hands') {
      for (const side of SIDES) {
        if (fingers && !fingers[side]) continue;
        const { wrist, digits } = handGeometry(fk, side, fingers?.[side]);
        include(wrist, 0.036);
        include(v3Lerp(wrist, w[`elbow${side}`], 0.22), 0.027);
        for (const { joints, radius } of digits) for (const p of joints) include(p, radius);
      }
      continue;
    }

    if (region !== 'feet') {
      if (visible('neck')) {
        local('neck', [0, 0.186, 0.01], 0.158);
        include(w.neck, 0.061);
      }
      for (const side of SIDES) {
        const shoulder = `arm${side}` as const;
        if (visible('neck') || visible('spine') || visible(shoulder)) include(w[shoulder], 0.075);
      }
      if (region === 'head') {
        local('spine', [0, 0.25, 0], 0.06);
        continue;
      }
      if (visible('spine')) include(w.spine, 0.152);
      if (focus?.spine) include(w.neck, 0.068);
      for (const side of SIDES) {
        const elbow = `elbow${side}` as const, wrist = `hand${side}` as const;
        if (visible(elbow)) {
          include(w[elbow], 0.061);
          include(w[wrist], 0.06);
        } else if (visible(wrist)) {
          include(w[wrist], 0.06);
          include(v3Lerp(w[wrist], w[elbow], 0.32), 0.054);
        }
        if (!visible(wrist)) continue;
        local(wrist, [0, -0.10, 0.01], 0.075);
        if (fingers?.[side]) {
          const { digits } = handGeometry(fk, side, fingers[side]);
          for (const { joints, radius } of digits) for (const p of joints) include(p, radius);
        }
      }
      if (region === 'upper') continue;
      if (visible('hips')) include(w.hips, 0.184);
      if (focus?.hips) {
        // include torso and thigh references to tell which way the waist tilts.
        local('spine', [0, 0.15, 0], 0.11);
        for (const side of SIDES) include(v3Lerp(w[`leg${side}`], w[`knee${side}`], 0.55), 0.08);
      }
    }
    for (const side of SIDES) {
      const foot = `foot${side}` as const;
      const knee = `knee${side}` as const;
      const hip = `leg${side}` as const;
      if (region !== 'feet') {
        if (visible(hip)) include(w[hip], 0.085);
        if (visible(knee)) {
          include(w[knee], 0.077);
          if (!visible(foot)) include(w[foot], 0.069);
        }
      }
      if (!visible(foot)) continue;
      if (region === 'feet' || focus) include(v3Lerp(w[foot], w[knee], 0.4), 0.06);
      include(w[foot], 0.072);
      local(foot, [0, -0.04, -0.018], 0.089);
      local(foot, [0, -0.04, 0.128], 0.089);
    }
  }
  const surface = region === 'full' && supportSurface(solved.move);
  if (surface) {
    const { centerX, halfWidth, front, back, rotation, kind, height } = surface;
    const edge = kind === 'chair-back' ? front + 0.43 : front;
    for (const x of [centerX - halfWidth, centerX + halfWidth]) {
      for (const z of [back, edge]) {
        include(m3MulVec(rotation, [x, 0, z]), 0.01);
        include(m3MulVec(rotation, [x, SEAT_HEIGHT, z]), 0.01);
      }
      include(m3MulVec(rotation, [x, kind === 'chair' ? 0.95 : height, back]), 0.01);
    }
  }
  const result = { min, max, center: v3Lerp(min, max, 0.5), envelope: Float32Array.from(points) };
  cache[region] = result;
  return result;
}

type Fit = { target: Vec3; distance: number };
const lastFit = new WeakMap<Float32Array, { dir: Vec3; h: number; v: number; fit: Fit }>();

// for a sphere at screen-axis coordinate x and depth z toward the viewer,
// the right plane must clear x + h*z + r*hypot(1,h). the opposite plane gives
// the lower bound. their midpoint centres even a strongly foreshortened pose.
export function fitEnvelope(points: Float32Array, center: Vec3, dir: Vec3, right: Vec3, up: Vec3, h: number, v: number): Fit {
  const prev = lastFit.get(points);
  if (prev && prev.h === h && prev.v === v && dir.every((x, i) => x === prev.dir[i])) return prev.fit;
  const rx = Math.hypot(1, h), ry = Math.hypot(1, v);
  let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
  for (let i = 0; i < points.length; i += 4) {
    const x = points[i], y = points[i + 1], z = points[i + 2], radius = points[i + 3];
    const px = right[0] * x + right[1] * y + right[2] * z;
    const py = up[0] * x + up[1] * y + up[2] * z;
    const depth = dir[0] * x + dir[1] * y + dir[2] * z;
    const ex = h * depth + radius * rx, ey = v * depth + radius * ry;
    l = Math.min(l, px - ex);
    r = Math.max(r, px + ex);
    b = Math.min(b, py - ey);
    t = Math.max(t, py + ey);
  }
  const d = v3Dot(center, dir);
  const target = v3Add(v3Scale(dir, d), v3Add(v3Scale(right, (r + l) / 2), v3Scale(up, (t + b) / 2)));
  const distance = Math.max(0.35, (r - l) / (2 * h) - d, (t - b) / (2 * v) - d);
  const fit = { target, distance };
  lastFit.set(points, { dir, h, v, fit });
  return fit;
}
