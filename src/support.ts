import { SEAT_HEIGHT } from './figure.js';
import { m3FromEulerYZX, m3Mul, m3MulVec, m3Transpose, v3Sub, type Mat3, type Vec3 } from './math.js';
import type { NormalizedMove, NormalizedWaypoint } from './move.js';

export const SUPPORTS = ['chair', 'stool', 'couch', 'chair-back', 'wall'] as const;
export type Support = typeof SUPPORTS[number];
export type Surface = {
  kind: Support;
  rotation: Mat3;
  centerX: number;
  height: number;
  halfWidth: number;
  back: number;
  front: number;
};

export function isSupport(value: unknown): value is Support {
  return SUPPORTS.some((s) => s === value);
}

// the drawing, contact solver and checker share one stationary surface in world space.
// standing supports face the same way as the first pose.
export function supportSurface(move: NormalizedMove): Surface | null {
  const kind = move.support;
  if (!kind) return null;
  const yaw = kind === 'chair-back' || kind === 'wall' ? move.poses[0].rotDeg.hips?.[1] ?? 0 : 0;
  const rotation = m3FromEulerYZX(0, yaw, 0);
  switch (kind) {
    case 'wall': return { kind, rotation, centerX: 0, height: 1.8, halfWidth: 0.48, back: 0.54, front: 0.54 };
    case 'chair-back': {
      // a one-handed chair stands to that side, clear of the swinging leg.
      const holds = (pose: NormalizedWaypoint) => pose.contacts ?? move.contacts;
      const braced = (hand: 'supportHandL' | 'supportHandR') =>
        move.poses.some(p => holds(p)?.includes(hand) || p.via?.some(v => holds(v)?.includes(hand)));
      const centerX = 0.45 * (Number(braced('supportHandL')) - Number(braced('supportHandR')));
      return { kind, rotation, centerX, height: 1.05, halfWidth: 0.29, back: 0.35, front: 0.41 };
    }
    case 'couch': return { kind, rotation, centerX: 0, height: SEAT_HEIGHT, halfWidth: 0.58, back: -0.5, front: 0.09 };
    case 'stool': return { kind, rotation, centerX: 0, height: SEAT_HEIGHT, halfWidth: 0.28, back: -0.29, front: 0.14 };
    case 'chair': return { kind, rotation, centerX: 0, height: SEAT_HEIGHT, halfWidth: 0.26, back: -0.33, front: 0.13 };
  }
}

export const PALM: Vec3 = [0, -0.06, -0.025];

// capture the position once at touchdown so the arms carry the moving body.
export function braceHand(surface: Surface, wrist: Vec3, orientation: Mat3) {
  if (surface.kind === 'wall') {
    // point the fingers up. the first pose sets the wrist height and spacing.
    const [x, y] = m3MulVec(m3Transpose(surface.rotation), wrist);
    const pos = m3MulVec(surface.rotation, [x, y, surface.front + PALM[2]]);
    const rot = m3Mul(surface.rotation, [1, 0, 0, 0, -1, 0, 0, 0, -1]);
    return { pos, rot };
  }
  const rail = surface.kind === 'chair-back';
  const span = Math.hypot(orientation[1], orientation[7]);
  const x = rail || span < 1e-6 ? surface.rotation[2] : -orientation[1] / span;
  const z = rail || span < 1e-6 ? surface.rotation[8] : -orientation[7] / span;
  const rot: Mat3 = [z, -x, 0, 0, 0, 1, -x, -z, 0];
  const pos: Vec3 = [wrist[0], surface.height - PALM[2], wrist[2]];
  if (rail) {
    const local = m3MulVec(m3Transpose(surface.rotation), wrist);
    const center = m3MulVec(surface.rotation, [local[0], surface.height, (surface.front + surface.back) / 2]);
    return { pos: v3Sub(center, m3MulVec(rot, PALM)), rot };
  }
  return { pos, rot };
}

// slide is measured in the plane of the support. gap is normal to it.
export function supportContact(surface: Surface, world: Vec3) {
  const [x, y, z] = m3MulVec(m3Transpose(surface.rotation), world);
  const edge = Math.max(0, Math.abs(x - surface.centerX) - surface.halfWidth);
  if (surface.kind === 'wall') {
    return { u: x, v: y, gap: surface.front - z, outside: Math.hypot(edge, Math.max(0, -y, y - surface.height)) };
  }
  const outside = Math.hypot(edge, Math.max(0, surface.back - z, z - surface.front));
  return { u: x, v: z, gap: y - surface.height, outside };
}
