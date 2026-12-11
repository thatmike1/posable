// Collision volumes of the drawn figure, so the solver can keep arms out of the body and the
// checker can flag a limb that passes through it. Sizes follow the round look (the fuller of the
// two), slightly trimmed so a hand resting on the head or a thigh counts as touching, not inside.

import { m3MulVec, m3Transpose, v3Add, v3Cross, v3Dot, v3Len, v3Norm, v3Scale, v3Sub } from './math.js';

export const HEAD_RADIUS = 0.132;
const HEAD_OFFSET = [0, 0.186, 0.01];
const CHEST_OFFSET = [0, 0.215, 0];
const CHEST_HALF = [0.196, 0.2, 0.09];
const CHEST_TAPER = [0.8, 1.06];   // width scale at the bottom and top of the chest, as drawn
const PELVIS_OFFSET = [0, 0.015, 0];
const PELVIS_HALF = [0.15, 0.09, 0.085];
const THIGH_R = 0.06;
const SHIN_R = 0.054;
const UPPER_ARM_R = 0.05;
const FOREARM_R = 0.045;
const HAND_R = 0.04;
const HAND_OFFSET = [0, -0.058, 0.012];

/** Body volumes an arm can collide with, in world space. */
export function bodyVolumes(fk) {
  const vols = [
    { id: 'head', type: 'sphere', c: v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, HEAD_OFFSET)), r: HEAD_RADIUS },
    { id: 'chest', type: 'box', c: v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, CHEST_OFFSET)), R: fk.worldRot.spine, half: CHEST_HALF, taper: CHEST_TAPER },
    { id: 'pelvis', type: 'box', c: v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, PELVIS_OFFSET)), R: fk.worldRot.hips, half: PELVIS_HALF },
  ];
  for (const s of ['L', 'R']) {
    vols.push({ id: `thigh${s}`, type: 'capsule', a: fk.worldPos[`leg${s}`], b: fk.worldPos[`knee${s}`], r: THIGH_R });
    vols.push({ id: `shin${s}`, type: 'capsule', a: fk.worldPos[`knee${s}`], b: fk.worldPos[`foot${s}`], r: SHIN_R });
  }
  return vols;
}

/**
 * Sample spheres along one arm, from the middle of the upper arm out to the hand. The half by the
 * shoulder is left out: it is joined to the chest and always overlaps it.
 */
export function armSpheres(fk, side) {
  const S = fk.worldPos[`arm${side}`];
  const E = fk.worldPos[`elbow${side}`];
  const H = fk.worldPos[`hand${side}`];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return [
    { part: 'upperArm', p: lerp(S, E, 0.6), r: UPPER_ARM_R },
    { part: 'elbow', p: E, r: UPPER_ARM_R },
    { part: 'forearm', p: lerp(E, H, 0.35), r: FOREARM_R },
    { part: 'forearm', p: lerp(E, H, 0.7), r: FOREARM_R },
    { part: 'hand', p: v3Add(H, m3MulVec(fk.worldRot[`hand${side}`], HAND_OFFSET)), r: HAND_R },
  ];
}

function closestOnSegment(p, a, b) {
  const ab = v3Sub(b, a);
  const len2 = v3Dot(ab, ab);
  const t = len2 > 1e-12 ? Math.max(0, Math.min(1, v3Dot(v3Sub(p, a), ab) / len2)) : 0;
  return v3Add(a, v3Scale(ab, t));
}

/**
 * Signed distance from point p to the surface of a volume, and the outward direction there.
 * Negative inside.
 */
export function volumeDistance(p, vol) {
  if (vol.type === 'sphere' || vol.type === 'capsule') {
    const core = vol.type === 'sphere' ? vol.c : closestOnSegment(p, vol.a, vol.b);
    const d = v3Sub(p, core);
    const len = v3Len(d);
    return { dist: len - vol.r, normal: len > 1e-9 ? v3Scale(d, 1 / len) : [0, 0, 1], core };
  }
  const local = m3MulVec(m3Transpose(vol.R), v3Sub(p, vol.c));
  const half = vol.half.slice();
  if (vol.taper) {
    const u = Math.max(0, Math.min(1, (local[1] + half[1]) / (2 * half[1])));
    half[0] *= vol.taper[0] + (vol.taper[1] - vol.taper[0]) * u;
  }
  const q = local.map((v, i) => Math.abs(v) - half[i]);
  const outside = q.map((v) => Math.max(v, 0));
  const outLen = v3Len(outside);
  let nLocal;
  let dist;
  if (outLen > 0) {
    dist = outLen;
    nLocal = outside.map((v, i) => (v / outLen) * Math.sign(local[i] || 1));
  } else {
    let axis = 0;
    if (q[1] > q[axis]) axis = 1;
    if (q[2] > q[axis]) axis = 2;
    dist = q[axis];
    nLocal = [0, 0, 0];
    nLocal[axis] = Math.sign(local[axis] || 1);
  }
  return { dist, normal: m3MulVec(vol.R, nLocal), core: vol.c };
}

/**
 * How far a sphere at p (radius r) must travel along unit n to clear a volume: going back out the
 * side it came in can be further than the overlap depth, which only measures the nearest way out.
 */
function exitDistance(p, r, vol, n, depth) {
  if (vol.type === 'box') {
    let t = depth;
    for (let i = 0; i < 12 && volumeDistance(v3Add(p, v3Scale(n, t)), vol).dist < r; i++) t += 0.01;
    return t;
  }
  const core = vol.type === 'sphere' ? vol.c : closestOnSegment(p, vol.a, vol.b);
  const d = v3Sub(p, core);
  const R = vol.r + r;
  const b = v3Dot(d, n);
  const c = v3Dot(d, d) - R * R;
  return Math.max(depth, -b + Math.sqrt(Math.max(0, b * b - c)));
}

/**
 * Deepest overlap of one arm with the rest of the body. `prevSpheres` (the same arm's spheres a
 * frame earlier, already clear) decides which side to push back out to, so an arm that slides
 * across the head keeps to the side it came from instead of popping through.
 */
export function armPenetration(fk, side, { vols = bodyVolumes(fk), prevSpheres = null } = {}) {
  const spheres = armSpheres(fk, side);
  let worst = null;
  for (let i = 0; i < spheres.length; i++) {
    const s = spheres[i];
    for (const vol of vols) {
      const { dist, normal } = volumeDistance(s.p, vol);
      const depth = s.r - dist;
      if (depth <= 0) continue;
      let n = normal;
      let exit = depth; // distance along n that clears it
      if (prevSpheres) {
        const prev = volumeDistance(prevSpheres[i].p, vol);
        if (prev.dist > -s.r * 0.5 && v3Dot(prev.normal, normal) < 0.2) {
          n = prev.normal;
          exit = exitDistance(s.p, s.r, vol, n, depth);
        }
      }
      if (!worst || depth > worst.depth) worst = { depth, exit, part: s.part, against: vol.id, point: s.p, normal: n, index: i };
    }
  }
  return worst;
}

/** Axis and angle that swing `point` about `pivot` by `dist` along `dir`. */
export function swingAbout(pivot, point, dir, dist) {
  const arm = v3Sub(point, pivot);
  const len = v3Len(arm);
  if (len < 1e-6) return null;
  // only the part of dir across the arm moves the point
  const across = v3Sub(dir, v3Scale(arm, v3Dot(dir, arm) / (len * len)));
  const acrossLen = v3Len(across);
  if (acrossLen < 1e-6) return null;
  const axis = v3Norm(v3Cross(arm, across));
  return { axis, angle: Math.min(0.35, dist / (len * Math.max(acrossLen, 0.35))) };
}

/** Rotation of `angle` radians about unit `axis`, as a quaternion [w, x, y, z]. */
export function quatAxisAngle(axis, angle) {
  const h = angle / 2;
  const s = Math.sin(h);
  return [Math.cos(h), axis[0] * s, axis[1] * s, axis[2] * s];
}
