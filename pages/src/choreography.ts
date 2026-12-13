import type { Frame, Move, Offsets, Side, Vec3 } from '../../dist/esm/index.js';
import { aimLimb } from '../../dist/esm/reach.js';
import { placeFeet } from '../../dist/esm/stance.js';
import { PALM } from '../../dist/esm/support.js';

export type Rig = Pick<typeof Posable, 'evaluateFK' | 'expandPose' | 'solveMove' | 'normalizeMove'>;
export type Hand = [out: number, up: number];
export type Pose = Record<Side, Hand>;
export const sides: Side[] = ['R', 'L'];
export const sign = (side: Side) => side === 'R' ? -1 : 1;
export const depth = .19;

export const poses: Pose[] = [
  { R: [.25, -.36], L: [.28, .46] },
  { R: [.13, .32], L: [.55, .04] },
  { R: [.41, .37], L: [.39, -.36] },
  { R: [.055, -.28], L: [.18, .16] },
  { R: [.43, .23], L: [.43, .23] },
  { R: [.16, .43], L: [.075, -.53] },
  { R: [.53, -.13], L: [.07, .49] },
];

// a steady side step under the live arms. the same pose data works in the move checker.
function mark(x: number, bend: number, z: number, lean: number, twist: number, tilt: number) {
  return {
    ...placeFeet({
      footL: { x: .23, yaw: 12 }, footR: { x: -.23, yaw: -12 },
      x, z, bend, hips: [2, twist, tilt * .3],
    }),
    spine: [lean, -twist * .8, tilt] as Vec3,
    neck: [-lean / 7, -twist * 1.1, -tilt * .57] as Vec3,
    arm: [-10, 0, 50] as Vec3, elbow: [-32, 0, 0] as Vec3,
  };
}

export const step: Move = {
  id: 'groove', name: 'Side to side', curve: 'smooth', view: 'front', beat: .43, focus: ['legs'],
  poses: [
    mark(0, 20, -.025, 0, 0, 0),
    mark(-.085, 44, -.058, 7, -9, 9),
    mark(0, 20, -.025, 0, 0, 0),
    mark(.085, 44, -.058, 7, 9, -9),
  ],
};

// each hand moves on a plane a little in front of its shoulder. leave room for
// the palm, a slight bend in the elbow and the face between the two hands.
const along = -PALM[1];
export function constrain(out: number, up: number): Hand {
  out = Math.max(.035, out);
  up = Math.min(.55, Math.max(-.55, up));
  const k = .56 / Math.max(.56, Math.hypot(out, up));
  return [out * k, up * k];
}
function mix(a: Hand, b: Hand, t: number, reach = 0, lift = 0): Hand {
  return constrain(a[0] + (b[0] - a[0]) * t + reach, a[1] + (b[1] - a[1]) * t + lift);
}
export function blend(a: Pose, b: Pose, t: number): Pose {
  return { R: mix(a.R, b.R, t), L: mix(a.L, b.L, t) };
}
export function dance(pose: Pose, phase: number): Pose {
  const turn = phase * Math.PI * 2;
  const swap = (1 - Math.cos(turn)) / 2;
  const reach = .14 * Math.sin(turn) ** 2;
  const lift = .09 * Math.sin(turn);
  return {
    R: mix(pose.R, pose.L, swap, reach, lift),
    L: mix(pose.L, pose.R, swap, reach, -lift),
  };
}

export function target(frame: Frame, side: Side, [out, up]: Hand): Vec3 {
  const [x, y, z] = frame.fk.worldPos[`arm${side}`];
  return [x + sign(side) * out, y + up, z + depth];
}

// keep the solved spine and legs intact, even on an exact baked frame. only
// the arms are live. aimLimb returns angles in the author's mirrored convention.
export function poseArms(rig: Rig, frame: Frame, pose: Pose) {
  const angles: Offsets = {};
  const quats: Partial<Frame['quats']> = { ...frame.quats };
  for (const side of sides) {
    const [x, y, z] = frame.fk.worldPos[`arm${side}`];
    const hand = aimLimb(frame.fk, {
      end: `hand${side}`, target: target(frame, side, pose[side]), along,
      bendToward: [x + sign(side) * .45, y - .68, z - .24],
    });
    if (!hand.ok) throw new RangeError('Hand outside reach');
    Object.assign(angles, hand.angles);
    delete quats[`arm${side}`];
    delete quats[`elbow${side}`];
    delete quats[`hand${side}`];
  }
  const { posOffsets, rootOffset } = frame;
  return rig.evaluateFK({ quats, rotDeg: rig.expandPose(angles).rotDeg, posOffsets, rootOffset });
}
