import type { FK, Side } from './figure.js';
import { DEG, m3MulVec, v3Add, v3Lerp, type Vec3 } from './math.js';

// flexion at the big knuckle and the two smaller joints, from palm to tip.
// the four fingers and thumb sit on the existing hand bone.
export const HAND_SHAPES = {
  open: [0, 0, 0],
  hook: [0, 96, 65],
  tabletop: [88, 0, 0],
  'straight-fist': [78, 98, 0],
  fist: [86, 100, 60],
} satisfies Record<string, Vec3>;
const names = ['index', 'middle', 'ring', 'little'] as const;
export type Finger = typeof names[number];
export type FingerBend = keyof typeof HAND_SHAPES | Vec3;
export type FingerShape = FingerBend | (Partial<Record<'all' | Finger, FingerBend>> & { thumb?: number });
type Thumb = [opposition: number, curl: number];
type Individual = Record<Finger, Vec3> & { all: Vec3; thumb?: Thumb };
export type HandAngles = Vec3 | Individual;
export type Fingers = Partial<Record<Side, HandAngles>>;
export type Digit = { name: Finger | 'thumb'; radius: number; joints: Vec3[] };

function bend(value: unknown): Vec3 | null {
  if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(HAND_SHAPES, value)) {
    return [...HAND_SHAPES[value as keyof typeof HAND_SHAPES]];
  }
  if (!Array.isArray(value) || value.length !== 3) return null;
  const [big, middle, tip] = value;
  if (![big, middle, tip].every(Number.isFinite) || big < 0 || big > 100 ||
      middle < 0 || middle > 115 || tip < 0 || tip > 90) return null;
  return [big, middle, tip];
}

function thumbFor({ all: angles, thumb }: Individual): Thumb {
  if (thumb) return thumb;
  const close = Math.min(1, angles[0] / 79, angles[1] / 86);
  return [close, Math.min(close, angles[2] / 60)];
}

// length, spread and bend for each thumb bone. sweep around the index
// before bringing the tip across the closed fingers.
function thumbBones([close, curl]: Thumb) {
  const wrap = curl ** 4;
  return [
    [0.043, 53 + 17 * close - 14 * wrap, 15 + 20 * close + 11 * wrap],
    [0.032, 34 - 13 * close - 41 * wrap, 9 + 52 * close + 4 * wrap],
    [0.023, 20 - 16 * close - 64 * wrap, 3 + 9 * close + 6 * wrap],
  ];
}

function individual(a: HandAngles): Individual {
  if (!Array.isArray(a)) return a;
  return { all: a, index: a, middle: a, ring: a, little: a };
}

export function fingerAngles(value: unknown): HandAngles | string {
  const expected = 'expected a hand shape or three bends in [0..100, 0..115, 0..90] degrees';
  if (!value || typeof value !== 'object' || Array.isArray(value)) return bend(value) ?? expected;
  const shape = value as Record<string, unknown>;
  const keys = Object.keys(shape);
  if (!keys.length) return 'specify a hand shape or at least one finger';
  for (const key of keys) {
    if (key !== 'all' && key !== 'thumb' && !names.some(n => n === key)) return 'unknown finger "' + key + '"';
  }
  const all = bend(keys.includes('all') ? shape.all : 'open');
  if (!all) return 'all: ' + expected;
  const angles = individual(all);
  for (const name of names) {
    if (!keys.includes(name)) continue;
    const finger = bend(shape[name]);
    if (!finger) return name + ': ' + expected;
    angles[name] = finger;
  }
  if (keys.includes('thumb')) {
    const t = shape.thumb;
    if (typeof t !== 'number' || !(t >= 0 && t <= 1)) return 'thumb: expected opposition from 0 to 1';
    angles.thumb = [t, t];
  }
  return angles;
}

function blend(a: HandAngles, b: HandAngles, u: number): HandAngles {
  if (Array.isArray(a) && Array.isArray(b)) return v3Lerp(a, b, u);
  const x = individual(a), y = individual(b);
  const result = individual(v3Lerp(x.all, y.all, u));
  for (const name of names) result[name] = v3Lerp(x[name], y[name], u);
  if (x.thumb || y.thumb) {
    const [p, q] = thumbFor(x), [r, s] = thumbFor(y);
    result.thumb = [p + (r - p) * u, q + (s - q) * u];
  }
  return result;
}

export function interpolateFingers(a: Fingers | undefined, b: Fingers | undefined, u: number) {
  if (!a && !b) return undefined;
  const result: Fingers = {};
  for (const side of ['L', 'R'] as const) {
    if (a?.[side] || b?.[side]) result[side] = blend(a?.[side] ?? HAND_SHAPES.open, b?.[side] ?? HAND_SHAPES.open, u);
  }
  return result;
}

export function curlChange(a: Fingers | undefined, b: Fingers | undefined, side: Side) {
  const first = a?.[side], second = b?.[side];
  if (!first || !second) return 0;
  const x = individual(first), y = individual(second);
  const before = thumbBones(thumbFor(x)), after = thumbBones(thumbFor(y));
  let max = 0;
  for (let i = 0; i < before.length; i++) {
    max = Math.max(max, Math.abs(before[i][1] - after[i][1]), Math.abs(before[i][2] - after[i][2]));
  }
  for (const name of names) {
    for (let i = 0; i < 3; i++) max = Math.max(max, Math.abs(x[name][i] - y[name][i]));
  }
  return max;
}

// from the wrist, -Y points along the fingers and -Z out of the palm.
// when the upright palms face the viewer, the thumbs face each other.
export const thumbSide = (side: Side) => side === 'L' ? -1 : 1;

// each phalanx has constant length throughout the curl.
const lengths = [
  ['index',   0.031, 0.087, 0.0093,  4, [0.039, 0.023, 0.017]],
  ['middle',  0.010, 0.091, 0.0095,  1, [0.042, 0.027, 0.018]],
  ['ring',   -0.011, 0.086, 0.0091, -2, [0.039, 0.025, 0.017]],
  ['little', -0.031, 0.076, 0.0083, -7, [0.031, 0.018, 0.014]],
] as const;

export function handGeometry(fk: FK, side: Side, pose: HandAngles = HAND_SHAPES.open) {
  const bone = `hand${side}` as const;
  const wrist = fk.worldPos[bone];
  const rotation = fk.worldRot[bone];
  const sign = thumbSide(side);
  const at = (x: number, y: number, z: number) => v3Add(wrist, m3MulVec(rotation, [sign * x, y, z]));
  const digits: Digit[] = [];
  const fingers = individual(pose);
  for (const [name, x, reach, radius, splay, parts] of lengths) {
    const angles = fingers[name];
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
  let x = 0.022, y = -0.021, z = -0.006;
  const thumb = [at(x, y, z)];
  for (const [length, angle, depth] of thumbBones(thumbFor(fingers))) {
    x += length * Math.sin(angle * DEG) * Math.cos(depth * DEG);
    y -= length * Math.cos(angle * DEG) * Math.cos(depth * DEG);
    z -= length * Math.sin(depth * DEG);
    thumb.push(at(x, y, z));
  }
  digits.push({ name: 'thumb', radius: 0.0115, joints: thumb });
  return { wrist, rotation, digits };
}
