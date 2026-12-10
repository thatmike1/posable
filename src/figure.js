// The Figure: fixed-length 15-bone human skeleton, anatomical joint limits,
// contact-surface hulls, and forward kinematics.
// Joint coordinates match Desk Break's rig (metres, Y up, Z forward, X figure's left).

import { m3FromEulerYZX, m3FromQuat, m3Identity, m3Mul, m3MulVec, v3Add, v3Dist, v3Sub } from './math.js';

export const BONE_NAMES = [
  'hips', 'spine', 'neck',
  'armL', 'elbowL', 'handL',
  'armR', 'elbowR', 'handR',
  'legL', 'kneeL', 'footL',
  'legR', 'kneeR', 'footR',
];

export const SIDED_BASES = ['arm', 'elbow', 'hand', 'leg', 'knee', 'foot'];

export const SEAT_HEIGHT = 0.45;
export const FIGURE_HEIGHT = 1.75;

/**
 * Rest joint positions in figure-space metres (standing upright, sole at y = 0).
 */
export const REST_JOINTS = {
  hips:   [0, 0.95, 0],
  spine:  [0, 1.06, 0],
  neck:   [0, 1.47, 0],
  armL:   [ 0.205, 1.42, 0],
  elbowL: [ 0.205, 1.13, 0],
  handL:  [ 0.205, 0.88, 0],
  armR:   [-0.205, 1.42, 0],
  elbowR: [-0.205, 1.13, 0],
  handR:  [-0.205, 0.88, 0],
  legL:   [ 0.09,  0.90, 0],
  kneeL:  [ 0.09,  0.48, 0],
  footL:  [ 0.09,  0.08, 0],
  legR:   [-0.09,  0.90, 0],
  kneeR:  [-0.09,  0.48, 0],
  footR:  [-0.09,  0.08, 0],
};

export const BONE_PARENTS = {
  hips: null,
  spine: 'hips',
  neck: 'spine',
  armL: 'spine',
  elbowL: 'armL',
  handL: 'elbowL',
  armR: 'spine',
  elbowR: 'armR',
  handR: 'elbowR',
  legL: 'hips',
  kneeL: 'legL',
  footL: 'kneeL',
  legR: 'hips',
  kneeR: 'legR',
  footR: 'kneeR',
};

/**
 * Fixed local offsets from parent joint to child joint.
 * A limb cannot stretch because FK and IK only rotate around these offsets.
 */
export const BONE_OFFSETS = Object.fromEntries(
  BONE_NAMES.map((name) => {
    const parent = BONE_PARENTS[name];
    return [name, parent ? v3Sub(REST_JOINTS[name], REST_JOINTS[parent]) : [0, 0, 0]];
  })
);

/**
 * Fixed lengths of every anatomical segment (parent -> child), for invariant checks.
 */
export const SEGMENT_LENGTHS = Object.fromEntries(
  BONE_NAMES.filter((n) => BONE_PARENTS[n]).map((n) => [
    `${BONE_PARENTS[n]}->${n}`,
    v3Dist(REST_JOINTS[BONE_PARENTS[n]], REST_JOINTS[n]),
  ])
);

/**
 * Four 2-bone IK limbs: upper, middle, end, hinge sign (+1 for knee, -1 for elbow).
 */
export const LIMBS = [
  { id: 'legL', side: 'L', kind: 'leg', upper: 'legL', mid: 'kneeL', end: 'footL', sign: 1 },
  { id: 'legR', side: 'R', kind: 'leg', upper: 'legR', mid: 'kneeR', end: 'footR', sign: 1 },
  { id: 'armL', side: 'L', kind: 'arm', upper: 'armL', mid: 'elbowL', end: 'handL', sign: -1 },
  { id: 'armR', side: 'R', kind: 'arm', upper: 'armR', mid: 'elbowR', end: 'handR', sign: -1 },
];

/**
 * Contact surface sample points in each bone's local frame (metres).
 * Used for automatic grounding, seated pelvis height, contact anchoring, and floor checks.
 */
export const CONTACT_POINTS = {
  hips: [
    [ 0.12, -0.09, -0.08],
    [-0.12, -0.09, -0.08],
    [ 0.12, -0.09,  0.07],
    [-0.12, -0.09,  0.07],
    [ 0.0,  -0.10, -0.09],
    [ 0.0,  -0.10,  0.07],
    [ 0.14,  0.0,   0.0],
    [-0.14,  0.0,   0.0],
  ],
  spine: [
    [ 0.14, 0.22, -0.09],
    [-0.14, 0.22, -0.09],
    [ 0.15, 0.36, -0.09],
    [-0.15, 0.36, -0.09],
    [ 0.14, 0.22,  0.09],
    [-0.14, 0.22,  0.09],
    [ 0.15, 0.36,  0.09],
    [-0.15, 0.36,  0.09],
  ],
  neck: [
    [0, 0.17, -0.10],
    [0, 0.17,  0.10],
    [ 0.09, 0.17, 0],
    [-0.09, 0.17, 0],
    [0, 0.28,  0.0],
  ],
  armL: [
    [ 0.05,  0.0,  0.0],
    [ 0.0,  -0.15, -0.045],
    [ 0.0,  -0.15,  0.045],
  ],
  armR: [
    [-0.05,  0.0,  0.0],
    [ 0.0,  -0.15, -0.045],
    [ 0.0,  -0.15,  0.045],
  ],
  elbowL: [
    [0,  0.0,  -0.045],
    [0, -0.12, -0.04],
  ],
  elbowR: [
    [0,  0.0,  -0.045],
    [0, -0.12, -0.04],
  ],
  handL: [
    [ 0.035, -0.06,  0.025],
    [-0.035, -0.06,  0.025],
    [ 0.035, -0.06, -0.025],
    [-0.035, -0.06, -0.025],
    [ 0.0,   -0.14,  0.0],
  ],
  handR: [
    [ 0.035, -0.06,  0.025],
    [-0.035, -0.06,  0.025],
    [ 0.035, -0.06, -0.025],
    [-0.035, -0.06, -0.025],
    [ 0.0,   -0.14,  0.0],
  ],
  legL: [
    [ 0.055, -0.20, 0],
    [ 0.0,   -0.20, -0.06],
    [ 0.0,   -0.20,  0.06],
  ],
  legR: [
    [-0.055, -0.20, 0],
    [ 0.0,   -0.20, -0.06],
    [ 0.0,   -0.20,  0.06],
  ],
  kneeL: [
    [ 0.0,   0.0,  0.055],
    [ 0.05,  0.0,  0.0],
    [ 0.0,  -0.20, -0.048],
    [ 0.0,  -0.20,  0.048],
  ],
  kneeR: [
    [ 0.0,   0.0,  0.055],
    [-0.05,  0.0,  0.0],
    [ 0.0,  -0.20, -0.048],
    [ 0.0,  -0.20,  0.048],
  ],
  footL: [
    [ 0.042, -0.08, -0.045],
    [-0.042, -0.08, -0.045],
    [ 0.042, -0.08,  0.155],
    [-0.042, -0.08,  0.155],
    [ 0.0,   -0.02,  0.165],
  ],
  footR: [
    [ 0.042, -0.08, -0.045],
    [-0.042, -0.08, -0.045],
    [ 0.042, -0.08,  0.155],
    [-0.042, -0.08,  0.155],
    [ 0.0,   -0.02,  0.165],
  ],
};

/**
 * Anatomical range-of-motion limits (in unmirrored / left-side degrees).
 * Generous enough for real stretches and yoga poses; catches impossible bends.
 */
export const JOINT_LIMITS = {
  spine: { x: [-50, 105], y: [-75, 75], z: [-55, 55] },
  neck:  { x: [-65, 70],  y: [-90, 90], z: [-60, 60] },
  arm:   { x: [-185, 85], y: [-130, 130], z: [-75, 180] },
  elbow: { x: [-155, 12], y: [-110, 110], z: [-25, 25] },
  hand:  { x: [-95, 95],  y: [-55, 55], z: [-55, 55] },
  leg:   { x: [-150, 55], y: [-75, 75], z: [-50, 115] },
  knee:  { x: [-12, 160], y: [-35, 35], z: [-20, 20] },
  foot:  { x: [-60, 90],  y: [-45, 45], z: [-45, 45] },
};

export function baseBoneName(bone) {
  if (bone.endsWith('L') || bone.endsWith('R')) {
    const base = bone.slice(0, -1);
    if (SIDED_BASES.includes(base)) return base;
  }
  return bone;
}

export function isRightBone(bone) {
  return bone.endsWith('R') && SIDED_BASES.includes(bone.slice(0, -1));
}

/**
 * Evaluate forward kinematics for all 15 bones.
 * Accepts local rotations as either Euler YZX degrees (`rotDeg`) or quaternions (`quats`),
 * plus optional local bone position offsets (`posOffsets`) and root world translation (`rootOffset`).
 */
export function evaluateFK({ rotDeg = {}, quats = null, posOffsets = {}, rootOffset = [0, 0, 0] }) {
  const worldPos = {};
  const worldRot = {};
  const localRot = {};

  for (const name of BONE_NAMES) {
    const parent = BONE_PARENTS[name];
    let Rlocal;
    if (quats && quats[name]) {
      Rlocal = m3FromQuat(quats[name]);
    } else if (rotDeg[name]) {
      const [rx, ry, rz] = rotDeg[name];
      Rlocal = m3FromEulerYZX(rx, ry, rz);
    } else {
      Rlocal = m3Identity();
    }
    localRot[name] = Rlocal;

    const pOff = posOffsets[name] || [0, 0, 0];
    if (!parent) {
      worldPos[name] = v3Add(v3Add(REST_JOINTS.hips, pOff), rootOffset);
      worldRot[name] = Rlocal;
    } else {
      const parentPos = worldPos[parent];
      const parentRot = worldRot[parent];
      const localStep = v3Add(BONE_OFFSETS[name], pOff);
      worldPos[name] = v3Add(parentPos, m3MulVec(parentRot, localStep));
      worldRot[name] = m3Mul(parentRot, Rlocal);
    }
  }

  return { worldPos, worldRot, localRot };
}

/**
 * Compute world-space contact sample points for a subset (or all) of bones.
 */
export function getWorldContactPoints(fk, boneList = BONE_NAMES) {
  const out = [];
  for (const name of boneList) {
    const pts = CONTACT_POINTS[name];
    if (!pts) continue;
    const p = fk.worldPos[name];
    const R = fk.worldRot[name];
    for (let i = 0; i < pts.length; i++) {
      const w = v3Add(p, m3MulVec(R, pts[i]));
      out.push({ bone: name, index: i, pos: w });
    }
  }
  return out;
}

/**
 * Minimum Y across all body contact points (or only pelvis when `onlyPelvis` is true).
 */
export function lowestContactY(fk, onlyPelvis = false) {
  const list = onlyPelvis ? ['hips'] : BONE_NAMES;
  let minY = Infinity;
  for (const name of list) {
    const pts = CONTACT_POINTS[name];
    if (!pts) continue;
    const p = fk.worldPos[name];
    const R = fk.worldRot[name];
    for (let i = 0; i < pts.length; i++) {
      const y = p[1] + R[3] * pts[i][0] + R[4] * pts[i][1] + R[5] * pts[i][2];
      if (y < minY) minY = y;
    }
  }
  return minY;
}

/**
 * Axis-aligned bounding box of all body contact points.
 */
export function figureBounds(fk) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const name of BONE_NAMES) {
    const pts = CONTACT_POINTS[name] || [[0, 0, 0]];
    const p = fk.worldPos[name];
    const R = fk.worldRot[name];
    for (let i = 0; i < pts.length; i++) {
      const x = p[0] + R[0] * pts[i][0] + R[1] * pts[i][1] + R[2] * pts[i][2];
      const y = p[1] + R[3] * pts[i][0] + R[4] * pts[i][1] + R[5] * pts[i][2];
      const z = p[2] + R[6] * pts[i][0] + R[7] * pts[i][1] + R[8] * pts[i][2];
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    center: [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
  };
}
