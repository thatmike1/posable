// geometric reach for authoring a single pose in world coordinates.
import { BONE_OFFSETS, BONE_PARENTS, LIMBS, type FK, type Limb } from './figure.js';
import {
  RAD, clamp, m3FromEulerYZX, m3Mul, m3MulVec, m3RotX, m3ToEulerYZX, m3Transpose,
  v3Add, v3Cross, v3Len, v3Norm, v3Scale, v3Sub, type Mat3, type Vec3,
} from './math.js';

export function mirrorAngle([x, y, z]: Vec3): Vec3 { return [x, -y || 0, -z || 0]; }

export type ReachGoal = {
  end: Limb['end'];
  target: Vec3;
  bendToward: Vec3;
} & (
  | { rotation: Vec3; marker?: Vec3; along?: never }
  | { rotation?: undefined; along?: number; marker?: never }
);

export type LimbAngles = Partial<Record<Limb['upper' | 'mid' | 'end'], Vec3>>;
type Miss = { ok: false; distance: number; min: number; max: number };
type Hit = { ok: true; limb: Limb; middle: Vec3; upper: Vec3; mid: Vec3; end: Vec3 };
export type Reach = { ok: true; angles: LimbAngles; middle: Vec3 } | Miss;

export function requireVector(name: string, value: Vec3) {
  if (!Array.isArray(value) || value.length !== 3 || !Number.isFinite(value[0]) ||
      !Number.isFinite(value[1]) || !Number.isFinite(value[2])) {
    throw new RangeError(`${name} must be a finite 3-number vector`);
  }
}

// solve in a plane fixed by the desired elbow or knee. world metres go in,
// side-specific local YZX degrees come out. grounding and collision clearance
// can still move a point, so solve and measure the final move as usual.
export function aimLimb(fk: FK, goal: ReachGoal): Reach {
  const hit = reachSegments(fk, goal);
  if (!hit.ok) return hit;
  const { upper, mid, end } = hit.limb;
  return { ok: true, middle: hit.middle, angles: {
    [upper]: hit.upper, [mid]: hit.mid, [end]: hit.end,
  } };
}

export function reachSegments(fk: FK, goal: ReachGoal): Hit | Miss {
  const limb = LIMBS.find(item => item.end === goal.end);
  if (!limb) throw new RangeError('Choose handL, handR, footL or footR');
  requireVector('target', goal.target);
  requireVector('bendToward', goal.bendToward);
  if (goal.rotation !== undefined && goal.along !== undefined) throw new RangeError('Choose rotation or along');
  if (goal.rotation === undefined && goal.marker !== undefined) throw new RangeError('marker requires rotation');
  const { upper, mid, end, side, sign } = limb;
  const start = fk.worldPos[upper], parent = fk.worldRot[BONE_PARENTS[upper]];
  const first = v3Len(BONE_OFFSETS[mid]);
  const along = goal.rotation === undefined ? goal.along ?? 0 : 0;
  if (!Number.isFinite(along) || along < 0) throw new RangeError('along must be non-negative metres');
  const second = v3Len(BONE_OFFSETS[end]) + along;
  let target = goal.target, rotation: Mat3 | undefined;
  if (goal.rotation !== undefined) {
    requireVector('rotation', goal.rotation);
    rotation = m3FromEulerYZX(...goal.rotation);
    if (goal.marker !== undefined) {
      requireVector('marker', goal.marker);
      target = v3Sub(target, m3MulVec(rotation, goal.marker));
    }
  }
  const delta = v3Sub(target, start), distance = v3Len(delta);
  const min = Math.abs(first - second), max = first + second;
  if (!Number.isFinite(distance) || !distance) throw new RangeError('Give a finite target distinct from the shoulder or hip');
  if (distance > max + 1e-10 || distance < min - 1e-10) return { ok: false, distance, min, max };

  const direction = v3Norm(delta);
  const normal = v3Cross(v3Sub(goal.bendToward, start), direction);
  if (!(v3Len(normal) > 1e-8)) throw new RangeError('bendToward must be off the line to the target');
  const x = v3Scale(v3Norm(normal), sign);
  const pole = v3Scale(v3Cross(direction, x), sign);
  const alongRay = (first * first - second * second + distance * distance) / (2 * distance);
  const height = Math.sqrt(Math.max(0, first * first - alongRay * alongRay));
  const arm = v3Add(v3Scale(direction, alongRay), v3Scale(pole, height));
  const middle = v3Add(start, arm);
  const y = v3Scale(v3Norm(arm), -1), z = v3Cross(x, y);
  const upperWorld: Mat3 = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
  const bend = sign * Math.acos(clamp((distance * distance - first * first - second * second) / (2 * first * second), -1, 1));
  const convert = (local: Mat3) => {
    const angles = m3ToEulerYZX(local);
    return side === 'R' ? mirrorAngle(angles) : angles;
  };
  const elbowOrKnee: Vec3 = [bend * RAD, 0, 0];
  const wristOrAnkle: Vec3 = rotation
    ? convert(m3Mul(m3Transpose(m3Mul(upperWorld, m3RotX(bend))), rotation)) : [0, 0, 0];
  return {
    ok: true, limb, middle, upper: convert(m3Mul(m3Transpose(parent), upperWorld)),
    mid: elbowOrKnee, end: wristOrAnkle,
  };
}
