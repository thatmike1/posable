import type { FK, Side } from './figure.js';
import { SIDES } from './figure.js';
import type { Mat3, Quat, Vec3 } from './math.js';

type Volume =
  | { type: 'sphere'; id: 'head'; c: Vec3; r: number }
  | { type: 'capsule'; id: `thigh${Side}` | `shin${Side}`; a: Vec3; b: Vec3; r: number }
  | { type: 'box'; id: 'chest' | 'pelvis'; c: Vec3; R: Mat3; half: Vec3; taper?: [number, number] };
type ArmSphere = { part: 'upperArm' | 'elbow' | 'forearm' | 'hand'; p: Vec3; r: number };

// collision volumes of the drawn figure, so the solver can keep arms out of the body and the
// checker can flag a limb that passes through it. Sizes follow the round look (the fuller of the
// two), slightly trimmed so a hand resting on the head or a thigh counts as touching, not inside.

import { clamp, m3MulVec, m3Transpose, v3Add, v3Dist, v3Dot, v3Len, v3Lerp, v3Scale, v3Sub } from './math.js';

export const HEAD_RADIUS = 0.132;
export const HEAD_OFFSET: Vec3 = [0, 0.186, 0.01];
const CHEST_OFFSET: Vec3 = [0, 0.215, 0];
const CHEST_HALF: Vec3 = [0.196, 0.2, 0.09];
const CHEST_TAPER: [number, number] = [0.8, 1.06];   // width scale at the bottom and top of the chest, as drawn
const PELVIS_OFFSET: Vec3 = [0, 0.015, 0];
const PELVIS_HALF: Vec3 = [0.15, 0.09, 0.085];
const THIGH_R = 0.06;
const SHIN_R = 0.054;
const UPPER_ARM_R = 0.05;
const FOREARM_R = 0.045;
const HAND_R = 0.04;
const HAND_OFFSET: Vec3 = [0, -0.058, 0.012];

/** body volumes an arm can collide with, in world space. */
export function bodyVolumes(fk: FK) {
  const vols: Volume[] = [
    { id: 'head', type: 'sphere', c: v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, HEAD_OFFSET)), r: HEAD_RADIUS },
    { id: 'chest', type: 'box', c: v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, CHEST_OFFSET)), R: fk.worldRot.spine, half: CHEST_HALF, taper: CHEST_TAPER },
    { id: 'pelvis', type: 'box', c: v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, PELVIS_OFFSET)), R: fk.worldRot.hips, half: PELVIS_HALF },
  ];
  for (const s of SIDES) {
    vols.push({ id: `thigh${s}`, type: 'capsule', a: fk.worldPos[`leg${s}`], b: fk.worldPos[`knee${s}`], r: THIGH_R });
    vols.push({ id: `shin${s}`, type: 'capsule', a: fk.worldPos[`knee${s}`], b: fk.worldPos[`foot${s}`], r: SHIN_R });
  }
  return vols;
}

/**
 * sample spheres along one arm, from the middle of the upper arm out to the hand. The half by the
 * shoulder is left out: it is joined to the chest and always overlaps it.
 */
export function armSpheres(fk: FK, side: Side): ArmSphere[] {
  const S = fk.worldPos[`arm${side}`];
  const E = fk.worldPos[`elbow${side}`];
  const H = fk.worldPos[`hand${side}`];
  return [
    { part: 'upperArm', p: v3Lerp(S, E, 0.6), r: UPPER_ARM_R },
    { part: 'elbow', p: E, r: UPPER_ARM_R },
    { part: 'forearm', p: v3Lerp(E, H, 0.35), r: FOREARM_R },
    { part: 'forearm', p: v3Lerp(E, H, 0.7), r: FOREARM_R },
    { part: 'hand', p: v3Add(H, m3MulVec(fk.worldRot[`hand${side}`], HAND_OFFSET)), r: HAND_R },
  ];
}

export function closestOnSegment(p: Vec3, a: Vec3, b: Vec3) {
  const ab = v3Sub(b, a);
  const len2 = v3Dot(ab, ab);
  const t = len2 > 1e-12 ? Math.max(0, Math.min(1, v3Dot(v3Sub(p, a), ab) / len2)) : 0;
  return v3Add(a, v3Scale(ab, t));
}

// minimum distance between finite segments, including when the closest
// points are both in the middle (two shins crossing, for example).
export function segmentDistance(a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  const u = v3Sub(b, a), v = v3Sub(d, c), w = v3Sub(c, a);
  const uu = v3Dot(u, u), vv = v3Dot(v, v), uv = v3Dot(u, v);
  if (!uu) return v3Dist(a, closestOnSegment(a, c, d));
  if (!vv) return v3Dist(c, closestOnSegment(c, a, b));
  const uw = v3Dot(u, w), vw = v3Dot(v, w);
  const det = uu * vv - uv * uv;
  // start at one end for parallel segments. for skew lines, project
  // their closest point onto the first segment. if the second parameter
  // clamps to an end, project that end back onto the first segment.
  const s = det > Number.EPSILON * uu * vv ? clamp((uw * vv - uv * vw) / det, 0, 1) : 0;
  const t = clamp((s * uv - vw) / vv, 0, 1);
  const nearest = clamp((uw + t * uv) / uu, 0, 1);
  return v3Dist(v3Lerp(a, b, nearest), v3Lerp(c, d, t));
}

/**
 * signed distance from point p to the surface of a volume, and the outward direction there.
 * negative inside.
 */
export function volumeDistance(p: Vec3, vol: Volume): { dist: number; normal: Vec3; core: Vec3 } {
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
  const outside: Vec3 = [Math.max(0, q[0]), Math.max(0, q[1]), Math.max(0, q[2])];
  const outLen = v3Len(outside);
  let nLocal: Vec3;
  let dist;
  if (outLen > 0) {
    dist = outLen;
    const component = (i: number) => (outside[i] / outLen) * Math.sign(local[i] || 1);
    nLocal = [component(0), component(1), component(2)];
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

// use the same signed distances for projection during the solve and for the final check.
export function armPenetration(fk: FK, side: Side, { vols = bodyVolumes(fk) }: { vols?: Volume[] } = {}) {
  let worst = null;
  for (const s of armSpheres(fk, side)) {
    for (const vol of vols) {
      const { dist, normal, core } = volumeDistance(s.p, vol);
      const depth = s.r - dist;
      if (depth <= 0 || (worst && depth <= worst.depth)) continue;
      worst = { depth, part: s.part, against: vol.id, point: s.p, normal, core, shape: vol.type };
    }
  }
  return worst;
}

/** rotation of `angle` radians about unit `axis`, as a quaternion [w, x, y, z]. */
export function quatAxisAngle(axis: Vec3, angle: number): Quat {
  const h = angle / 2;
  const s = Math.sin(h);
  return [Math.cos(h), axis[0] * s, axis[1] * s, axis[2] * s];
}
