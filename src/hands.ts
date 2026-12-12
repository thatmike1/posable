import type { FK, Side } from './figure.js';
import { DEG, m3MulVec, v3Add, v3Lerp, type Vec3 } from './math.js';

// flexion at the big knuckle and the two smaller joints, from palm to tip.
// these four coupled fingers and a thumb sit on the existing hand bone.
export const HAND_SHAPES = {
  open: [0, 0, 0],
  hook: [0, 96, 65],
  tabletop: [88, 0, 0],
  'straight-fist': [78, 98, 0],
  fist: [86, 100, 60],
} satisfies Record<string, Vec3>;
export type FingerShape = keyof typeof HAND_SHAPES | Vec3;
export type Fingers = Partial<Record<Side, Vec3>>;
export type Digit = { name: string; radius: number; joints: Vec3[] };

export function fingerAngles(value: unknown): Vec3 | null {
  if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(HAND_SHAPES, value)) {
    return [...HAND_SHAPES[value as keyof typeof HAND_SHAPES]];
  }
  if (!Array.isArray(value) || value.length !== 3) return null;
  const [big, middle, tip] = value;
  if (![big, middle, tip].every(Number.isFinite) || big < 0 || big > 100 ||
      middle < 0 || middle > 115 || tip < 0 || tip > 90) return null;
  return [big, middle, tip];
}

export function interpolateFingers(a: Fingers | undefined, b: Fingers | undefined, u: number) {
  if (!a && !b) return undefined;
  const result: Fingers = {};
  for (const side of ['L', 'R'] as const) {
    if (a?.[side] || b?.[side]) result[side] = v3Lerp(a?.[side] ?? HAND_SHAPES.open, b?.[side] ?? HAND_SHAPES.open, u);
  }
  return result;
}

// from the wrist, -Y points along the fingers and -Z out of the palm.
// the left thumb is on +X. each phalanx has constant length throughout the curl.
const lengths = [
  ['index',   0.031, 0.087, 0.0093,  4, [0.039, 0.023, 0.017]],
  ['middle',  0.010, 0.091, 0.0095,  1, [0.042, 0.027, 0.018]],
  ['ring',   -0.011, 0.086, 0.0091, -2, [0.039, 0.025, 0.017]],
  ['little', -0.031, 0.076, 0.0083, -7, [0.031, 0.018, 0.014]],
] as const;

export function handGeometry(fk: FK, side: Side, angles: Vec3 = HAND_SHAPES.open) {
  const bone = `hand${side}` as const;
  const wrist = fk.worldPos[bone];
  const rotation = fk.worldRot[bone];
  const sign = side === 'L' ? 1 : -1;
  const at = (x: number, y: number, z: number) => v3Add(wrist, m3MulVec(rotation, [sign * x, y, z]));
  const digits: Digit[] = [];
  for (const [name, x, reach, radius, splay, parts] of lengths) {
    let px: number = x, py = -reach, pz = 0, bend = 0;
    const spread = splay * DEG * (1 - 0.85 * Math.min(1, (angles[0] + angles[1]) / 125));
    const joints = [at(px, py, pz)];
    for (let i = 0; i < 3; i++) {
      bend += angles[i] * DEG;
      px += parts[i] * Math.sin(spread) * Math.cos(bend);
      py -= parts[i] * Math.cos(spread) * Math.cos(bend);
      pz -= parts[i] * Math.sin(bend);
      joints.push(at(px, py, pz));
    }
    digits.push({ name, radius, joints });
  }

  // opposition moves the thumb across the palm, outside the closing fingers.
  const close = Math.min(1, angles[0] / 79, angles[1] / 86);
  const curl = Math.min(close, angles[2] / 60);
  let x = 0.022, y = -0.021, z = -0.006;
  const thumb = [at(x, y, z)];
  for (const [length, angle, depth] of [[0.033, 55 + 10 * close, 17 + 8 * close],
    [0.027, 37 - 3 * close, 12 + 44 * close], [0.021, 27 - 39 * close - 11 * curl, 5 + 11 * close]]) {
    x += length * Math.sin(angle * DEG) * Math.cos(depth * DEG);
    y -= length * Math.cos(angle * DEG) * Math.cos(depth * DEG);
    z -= length * Math.sin(depth * DEG);
    thumb.push(at(x, y, z));
  }
  digits.push({ name: 'thumb', radius: 0.0115, joints: thumb });
  return { wrist, rotation, digits };
}
