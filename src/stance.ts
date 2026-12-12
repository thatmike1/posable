// author two legs together. a footprint is where the ankle would stand
// over a flat sole before any roll onto the heel or toes.
import {
  BONE_OFFSETS, JOINT_LIMITS, evaluateFK, type Side,
} from './figure.js';
import {
  DEG, m3Mul, m3MulVec, m3RotX, m3RotY, m3ToEulerYZX, v3Add, v3Len, v3Sub, type Vec3,
} from './math.js';
import { edgeRotation, pivotOffset, type Contact, type Foot } from './contacts.js';
import { reachSegments, requireVector } from './reach.js';

export interface FootTarget {
  x: number;
  z?: number;
  yaw?: number;
  pitch?: number;
  lift?: number;
  kneeYaw?: number;
}

export interface Stance {
  footL: FootTarget;
  footR: FootTarget;
  x?: number;
  z?: number;
  hips?: Vec3;
  bend?: number;
}

export type StancePose = Record<`${'leg' | 'knee' | 'foot'}${Side}` | 'hips' | 'pos', Vec3> & {
  contacts: Contact[];
};

function footprint(foot: Foot, spec: FootTarget) {
  if (!spec || !Number.isFinite(spec.x)) throw new RangeError(`Give ${foot} a finite x position`);
  const { x, z = 0, yaw = 0, pitch = 0, lift = 0, kneeYaw = yaw } = spec;
  if (![z, yaw, pitch, lift, kneeYaw].every(Number.isFinite) || lift < 0) {
    throw new RangeError(`Use finite numbers and a non-negative lift for ${foot}`);
  }
  const side: Side = foot === 'footL' ? 'L' : 'R';
  const edge = `${pitch < 0 ? 'heel' : 'toe'}${side}` as const;
  const level = m3RotY(yaw * DEG), rotation = m3Mul(level, m3RotX(pitch * DEG));
  if (Math.abs(pitch) > 90 || Math.abs(rotation[5] - edgeRotation(edge, rotation)[5]) > 1e-10) {
    throw new RangeError(`Reduce the pitch of ${foot} to keep the shoe above the floor`);
  }
  const target = v3Sub([x, lift, z], pivotOffset(foot, rotation, level));
  const guide = m3MulVec(m3RotY(kneeYaw * DEG), [0, 0, 1]);
  return {
    end: foot, side, x, z, target, guide, rotation: m3ToEulerYZX(rotation),
    contact: lift ? undefined : pitch ? edge : foot,
  };
}

// the longer reach sets the height. the nearer knee can bend farther.
// horizontal root travel is authored. the player supplies vertical grounding.
export function placeFeet({ footL, footR, x, z, hips = [0, 0, 0], bend = 15 }: Stance): StancePose {
  const feet = [footprint('footL', footL), footprint('footR', footR)] as const;
  const [l, r] = feet;
  if (!l.contact && !r.contact) throw new RangeError('Keep at least one foot on the floor');
  requireVector('hips', hips);
  const center = (a: number, b: number) => !l.contact ? b : !r.contact ? a : (a + b) / 2;
  const pos: Vec3 = [x ?? center(l.x, r.x), 0, z ?? center(l.z, r.z)];
  requireVector('hip position', pos);
  if (!Number.isFinite(bend) || bend < 0 || bend > JOINT_LIMITS.knee.x[1]) {
    throw new RangeError('Choose a knee bend from 0 to 160 degrees');
  }
  const rotDeg = { hips };
  const base = evaluateFK({ rotDeg, rootOffset: pos });
  const heights = feet.map(({ target, side, end }) => {
    const a = v3Len(BONE_OFFSETS[`knee${side}`]), b = v3Len(BONE_OFFSETS[end]);
    const [dx, dy, dz] = v3Sub(target, base.worldPos[`leg${side}`]);
    const square = a * a + b * b + 2 * a * b * Math.cos(bend * DEG) - dx * dx - dz * dz;
    if (square < -1e-10) throw new RangeError(`Move ${end} closer to the hip or reduce bend`);
    return dy + Math.sqrt(Math.max(0, square));
  });
  const fk = evaluateFK({ rotDeg, rootOffset: [pos[0], Math.min(...heights), pos[2]] });
  const contacts: Contact[] = [];
  function leg({ end, side, target, rotation, guide, contact }: ReturnType<typeof footprint>) {
    const start = fk.worldPos[`leg${side}`];
    const hit = reachSegments(fk, { end, target, rotation, bendToward: v3Add(start, guide) });
    if (!hit.ok) throw new RangeError(`Cannot reach ${end} from this hip height`);
    if (contact) contacts.push(contact);
    return hit;
  }
  const left = leg(l), right = leg(r);
  return {
    pos, hips: [...hips], contacts,
    legL: angles(left.upper), kneeL: angles(left.mid), footL: angles(left.end),
    legR: angles(right.upper), kneeR: angles(right.mid), footR: angles(right.end),
  };
}

function angles([x, y, z]: Vec3): Vec3 {
  const round = (angle: number) => Number(angle.toFixed(3)) || 0;
  return [round(x), round(y), round(z)];
}
