import { BONE_OFFSETS, BONE_PARENTS, type FK, type Limb } from './figure.js';
import {
  clamp, m3Mul, m3MulVec, m3RotX, m3Swing, m3ToEulerYZX, m3Transpose, v3Add,
  v3Dist, v3Len, v3Sub, type Vec3,
} from './math.js';

/**
 * closed-form 2-bone IK: bends the middle joint around local X (never stretching bones)
 * and swings the upper bone so the end joint reaches target `targetWorld`.
 * returns updated local rotation matrices for upper & mid bones and achieved end position.
 */
export function solveTwoBoneIK(fk: FK, limb: Limb, targetWorld: Vec3) {
  const { upper, mid, end, sign } = limb;
  const parentName = BONE_PARENTS[upper];
  const parentRot = fk.worldRot[parentName];
  const H = fk.worldPos[upper];
  const offM = BONE_OFFSETS[mid];
  const offE = BONE_OFFSETS[end];
  const L1 = v3Len(offM);
  const L2 = v3Len(offE);

  const want = v3Dist(H, targetWorld);
  const maxReach = Math.max(1e-4, L1 + L2 - 1e-4);
  const minReach = Math.abs(L1 - L2) + 0.04;
  const clampedWant = clamp(want, minReach, maxReach);

  // law of cosines for bend angle theta at middle joint (0 = straight, +/- pi = folded)
  const cosTheta = clamp((clampedWant * clampedWant - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const bendMag = clamp(Math.acos(cosTheta), 0, 2.75);
  const theta = sign * bendMag;

  // preserve existing twist/side components of mid joint, replace only its X bend
  const curMidEuler = m3ToEulerYZX(fk.localRot[mid]);
  const midRest = m3Mul(m3RotX((-curMidEuler[0] * Math.PI) / 180), fk.localRot[mid]);
  const newMidLocal = m3Mul(m3RotX(theta), midRest);

  // current end vector in upper-bone space after new mid bend
  const endInUpper = v3Add(offM, m3MulVec(newMidLocal, offE));
  const curWorldVec = m3MulVec(fk.worldRot[upper], endInUpper);
  const desiredVec = v3Sub(targetWorld, H);
  const swing = m3Swing(curWorldVec, desiredVec);

  const newUpperWorld = m3Mul(swing, fk.worldRot[upper]);
  const newUpperLocal = m3Mul(m3Transpose(parentRot), newUpperWorld);
  const newMidWorld = m3Mul(newUpperWorld, newMidLocal);
  const newMidPos = v3Add(H, m3MulVec(newUpperWorld, offM));
  const achievedEnd = v3Add(newMidPos, m3MulVec(newMidWorld, offE));

  return {
    upperLocal: newUpperLocal,
    upperWorld: newUpperWorld,
    midLocal: newMidLocal,
    midWorld: newMidWorld,
    midPos: newMidPos,
    endPos: achievedEnd,
  };
}
