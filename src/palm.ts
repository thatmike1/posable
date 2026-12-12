// plan a palm contact once, at authoring time. the move stores only the resulting angles.
import { ARM_SKIN } from './arm-clearance.js';
import { armPenetration, bodyVolumes, quatAxisAngle } from './body.js';
import { violations } from './check.js';
import { JOINT_LIMITS, boneLowestY, type FK, type Side } from './figure.js';
import { worstCrossing } from './limb-crossing.js';
import {
  DEG, m3FromEulerYZX, m3FromQuat, m3Mul, m3MulVec, m3ToEulerYZX, m3Transpose,
  v3Add, v3Cross, v3Dist, v3Len, v3Norm, v3Scale, v3Sub, type Mat3, type Vec3,
} from './math.js';
import { mirrorAngle, reachSegments, requireVector, type Reach } from './reach.js';
import { PALM } from './support.js';

export interface PalmGoal {
  end: `hand${Side}`;
  target: Vec3;
  bendToward?: Vec3;
  palmNormal: Vec3;
  fingerDirection: Vec3;
}

type Hit = Extract<Reach, { ok: true }>;
export type PalmReach = Hit
  | (Extract<Reach, { ok: false }> & { reason: 'out-of-reach' })
  | { ok: false; reason: 'joint-limits' | 'obstruction' };

// the flat of either palm faces local -Z. project the fingers into the
// plane of the surface, so a rough direction is enough.
function handBasis({ palmNormal, fingerDirection }: PalmGoal): Mat3 {
  requireVector('palmNormal', palmNormal);
  requireVector('fingerDirection', fingerDirection);
  const z = v3Scale(v3Norm(palmNormal), -1);
  const across = v3Cross(z, v3Norm(fingerDirection));
  if (v3Len(across) < 1e-8) throw new RangeError('palmNormal and fingerDirection must be nonzero and not parallel');
  const x = v3Norm(across), y = v3Cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

export function aimPalm(fk: FK, goal: PalmGoal): PalmReach {
  const { end, target } = goal;
  if (end !== 'handL' && end !== 'handR') throw new RangeError('Choose handL or handR');
  requireVector('target', target);
  const side = end === 'handL' ? 'L' : 'R';
  const upper = `arm${side}` as const, mid = `elbow${side}` as const;
  const bendToward = goal.bendToward === undefined ? fk.worldPos[mid] : goal.bendToward;
  requireVector('bendToward', bendToward);
  const hand = handBasis(goal);
  const wrist = v3Sub(target, m3MulVec(hand, PALM));
  const start = fk.worldPos[upper], axis = v3Norm(v3Sub(wrist, start));
  const sign = side === 'R' ? -1 : 1;
  let guide = v3Sub(bendToward, start);
  if (v3Len(v3Cross(guide, axis)) < 1e-7) {
    // a straight arm has no bend plane. use its existing twist as a guide.
    guide = m3MulVec(fk.worldRot[upper], [0, 0, -1]);
    if (v3Len(v3Cross(guide, axis)) < 1e-7) guide = m3MulVec(fk.worldRot[upper], [sign, 0, 0]);
  }
  const initial = reachSegments(fk, { end, target: wrist, bendToward: v3Add(start, guide) });
  if (!initial.ok) return { ...initial, reason: 'out-of-reach' };
  const preferred = initial.middle;
  if (violations(...initial.mid, JOINT_LIMITS.elbow).length) return { ok: false, reason: 'joint-limits' };

  const reflect = (v: Vec3) => side === 'R' ? mirrorAngle(v) : v;
  const vols = bodyVolumes(fk);
  // the wrist position and the hand rotation are fixed. only the elbow
  // position and arm rotations vary during the search.
  const trial = {
    ...fk, worldPos: { ...fk.worldPos, [end]: wrist }, worldRot: { ...fk.worldRot, [end]: hand },
  };
  if (boneLowestY(trial, end) < -1e-8) return { ok: false, reason: 'obstruction' };

  let best: Hit | undefined;
  let least = Infinity, bestTurn = 0, bestRoll = 0, blocked = false;
  function tryElbow(turn: number, from: number, to: number, step: number) {
    // swivel the elbow around the shoulder-wrist line without changing the reach.
    const swivel = m3FromQuat(quatAxisAngle(axis, turn * sign * DEG));
    const pole = v3Add(start, m3MulVec(swivel, guide));
    const hit = reachSegments(fk, { end, target: wrist, bendToward: pole });
    if (!hit.ok || violations(...hit.upper, JOINT_LIMITS.arm).length) return;
    trial.worldPos[mid] = hit.middle;
    trial.worldRot[upper] = m3Mul(fk.worldRot.spine, m3FromEulerYZX(...reflect(hit.upper)));
    const overlap = boneLowestY(trial, upper) < -1e-8 ||
      (armPenetration(trial, side, { vols })?.depth ?? 0) > ARM_SKIN || worstCrossing(trial, 0, 'arms', null);
    if (overlap && (blocked || best)) return;
    const bend = hit.mid[0];
    const deviation = 1000 * v3Dist(hit.middle, preferred);
    // roll the forearm about its own axis. compensate at the wrist to
    // preserve both world directions, preferring a small wrist bend.
    for (let roll = from; roll <= to; roll += step) {
      trial.worldRot[mid] = m3Mul(trial.worldRot[upper], m3FromEulerYZX(bend, roll * sign, 0));
      const local = m3Mul(m3Transpose(trial.worldRot[mid]), hand);
      const angles = reflect(m3ToEulerYZX(local));
      if (violations(...angles, JOINT_LIMITS.hand).length) continue;
      if (overlap || boneLowestY(trial, mid) < -1e-8) {
        blocked = true;
        if (overlap) return;
        continue;
      }
      const [x, y, z] = angles;
      const score = deviation + Math.hypot(x * 0.5, y, z) + Math.abs(roll) * 0.2;
      if (score >= least) continue;
      least = score;
      bestTurn = turn;
      bestRoll = roll;
      best = { ok: true, middle: hit.middle, angles: {
        [upper]: hit.upper, [mid]: [bend, roll, 0], [end]: angles,
      } };
    }
  }

  const [low, high] = JOINT_LIMITS.elbow.y;
  for (let turn = -180; turn < 180; turn += 5) tryElbow(turn, low, high, 5);
  if (!best) return { ok: false, reason: blocked ? 'obstruction' : 'joint-limits' };
  const t = bestTurn, r = bestRoll;
  for (let turn = t - 4; turn <= t + 4; turn++) {
    tryElbow(turn, Math.max(low, r - 4), Math.min(high, r + 4), 1);
  }
  return best;
}
