/* posable v0.1.0 — zero-dependency static browser bundle (MIT) */
var Posable = (function (global) {
  'use strict';

// --- src/math.js ---
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
function clamp(v, lo, hi) {
 return v < lo ? lo : v > hi ? hi : v;
}
function smoothstep(t) {
 const x = clamp(t, 0, 1);
 return x * x * (3 - 2 * x);
}
function v3(x = 0, y = 0, z = 0) {
 return [x, y, z];
}
function v3Add(a, b) {
 return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function v3Sub(a, b) {
 return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function v3Scale(a, s) {
 return [a[0] * s, a[1] * s, a[2] * s];
}
function v3Lerp(a, b, t) {
 return [
 a[0] + (b[0] - a[0]) * t,
 a[1] + (b[1] - a[1]) * t,
 a[2] + (b[2] - a[2]) * t,
 ];
}
function v3Dot(a, b) {
 return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function v3Cross(a, b) {
 return [
 a[1] * b[2] - a[2] * b[1],
 a[2] * b[0] - a[0] * b[2],
 a[0] * b[1] - a[1] * b[0],
 ];
}
function v3Len(a) {
 return Math.hypot(a[0], a[1], a[2]);
}
function v3Dist(a, b) {
 return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
function v3Norm(a) {
 const l = v3Len(a);
 if (l < 1e-12) return [0, 0, 0];
 return [a[0] / l, a[1] / l, a[2] / l];
}
function m3Identity() {
 return [1, 0, 0, 0, 1, 0, 0, 0, 1];
}
function m3Mul(a, b) {
 return [
 a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
 a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
 a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
 a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
 a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
 a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
 a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
 a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
 a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
 ];
}
function m3MulVec(m, v) {
 return [
 m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
 m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
 m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
 ];
}
function m3Transpose(m) {
 return [
 m[0], m[3], m[6],
 m[1], m[4], m[7],
 m[2], m[5], m[8],
 ];
}
function m3RotX(rad) {
 const c = Math.cos(rad);
 const s = Math.sin(rad);
 return [
 1, 0, 0,
 0, c, -s,
 0, s, c,
 ];
}
function m3RotY(rad) {
 const c = Math.cos(rad);
 const s = Math.sin(rad);
 return [
 c, 0, s,
 0, 1, 0,
 -s, 0, c,
 ];
}
function m3RotZ(rad) {
 const c = Math.cos(rad);
 const s = Math.sin(rad);
 return [
 c, -s, 0,
 s, c, 0,
 0, 0, 1,
 ];
}
function m3FromEulerYZX(rxDeg, ryDeg, rzDeg) {
 const rx = rxDeg * DEG;
 const ry = ryDeg * DEG;
 const rz = rzDeg * DEG;
 const cx = Math.cos(rx), sx = Math.sin(rx);
 const cy = Math.cos(ry), sy = Math.sin(ry);
 const cz = Math.cos(rz), sz = Math.sin(rz);
 return [
 cz * cy,                   -sz,      cz * sy,
 cx * sz * cy + sx * sy,    cx * cz,  cx * sz * sy - sx * cy,
 sx * sz * cy - cx * sy,    sx * cz,  sx * sz * sy + cx * cy,
 ];
}
function m3ToEulerYZX(m) {
 const sz = clamp(-m[1], -1, 1);
 const rz = Math.asin(sz);
 const cz = Math.cos(rz);
 let rx, ry;
 if (Math.abs(cz) > 1e-6) {
 rx = Math.atan2(m[7], m[4]);
 ry = Math.atan2(m[2], m[0]);
 } else {
 ry = 0;
 rx = Math.atan2(-m[5], m[8]);
 }
 return [rx * RAD, ry * RAD, rz * RAD];
}
function m3Swing(a, b) {
 const u = v3Norm(a);
 const v = v3Norm(b);
 const c = clamp(v3Dot(u, v), -1, 1);
 const ax = v3Cross(u, v);
 const s = v3Len(ax);
 if (s < 1e-8) {
 if (c > 0) return m3Identity();
 const perp = Math.abs(u[0]) < 0.9 ? v3Cross(u, [1, 0, 0]) : v3Cross(u, [0, 1, 0]);
 const k = v3Norm(perp);
 return [
 2 * k[0] * k[0] - 1, 2 * k[0] * k[1],     2 * k[0] * k[2],
 2 * k[1] * k[0],     2 * k[1] * k[1] - 1, 2 * k[1] * k[2],
 2 * k[2] * k[0],     2 * k[2] * k[1],     2 * k[2] * k[2] - 1,
 ];
 }
 const kx = ax[0] / s;
 const ky = ax[1] / s;
 const kz = ax[2] / s;
 const omc = 1 - c;
 return [
 c + kx * kx * omc,       kx * ky * omc - kz * s,  kx * kz * omc + ky * s,
 ky * kx * omc + kz * s,  c + ky * ky * omc,       ky * kz * omc - kx * s,
 kz * kx * omc - ky * s,  kz * ky * omc + kx * s,  c + kz * kz * omc,
 ];
}
function quatIdentity() {
 return [1, 0, 0, 0];
}
function quatFromM3(m) {
 const trace = m[0] + m[4] + m[8];
 let w, x, y, z;
 if (trace > 0) {
 const s = Math.sqrt(trace + 1.0) * 2;
 w = 0.25 * s;
 x = (m[7] - m[5]) / s;
 y = (m[2] - m[6]) / s;
 z = (m[3] - m[1]) / s;
 } else if (m[0] > m[4] && m[0] > m[8]) {
 const s = Math.sqrt(1.0 + m[0] - m[4] - m[8]) * 2;
 w = (m[7] - m[5]) / s;
 x = 0.25 * s;
 y = (m[1] + m[3]) / s;
 z = (m[2] + m[6]) / s;
 } else if (m[4] > m[8]) {
 const s = Math.sqrt(1.0 + m[4] - m[0] - m[8]) * 2;
 w = (m[2] - m[6]) / s;
 x = (m[1] + m[3]) / s;
 y = 0.25 * s;
 z = (m[5] + m[7]) / s;
 } else {
 const s = Math.sqrt(1.0 + m[8] - m[0] - m[4]) * 2;
 w = (m[3] - m[1]) / s;
 x = (m[2] + m[6]) / s;
 y = (m[5] + m[7]) / s;
 z = 0.25 * s;
 }
 return quatNorm([w, x, y, z]);
}
function m3FromQuat(q) {
 const [w, x, y, z] = q;
 const xx = x * x, yy = y * y, zz = z * z;
 const xy = x * y, xz = x * z, yz = y * z;
 const wx = w * x, wy = w * y, wz = w * z;
 return [
 1 - 2 * (yy + zz), 2 * (xy - wz),     2 * (xz + wy),
 2 * (xy + wz),     1 - 2 * (xx + zz), 2 * (yz - wx),
 2 * (xz - wy),     2 * (yz + wx),     1 - 2 * (xx + yy),
 ];
}
function quatNorm(q) {
 const l = Math.hypot(q[0], q[1], q[2], q[3]);
 if (l < 1e-12) return [1, 0, 0, 0];
 return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
function quatDot(a, b) {
 return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}
function quatNeg(q) {
 return [-q[0], -q[1], -q[2], -q[3]];
}
function quatSlerp(a, b, t) {
 let dot = quatDot(a, b);
 let bx = b[1], by = b[2], bz = b[3], bw = b[0];
 if (dot < 0) {
 dot = -dot;
 bw = -bw; bx = -bx; by = -by; bz = -bz;
 }
 if (dot > 0.9995) {
 return quatNorm([
 a[0] + (bw - a[0]) * t,
 a[1] + (bx - a[1]) * t,
 a[2] + (by - a[2]) * t,
 a[3] + (bz - a[3]) * t,
 ]);
 }
 const theta = Math.acos(clamp(dot, -1, 1));
 const sinT = Math.sin(theta);
 const wa = Math.sin((1 - t) * theta) / sinT;
 const wb = Math.sin(t * theta) / sinT;
 return [
 wa * a[0] + wb * bw,
 wa * a[1] + wb * bx,
 wa * a[2] + wb * by,
 wa * a[3] + wb * bz,
 ];
}
function quatAngleDeg(a, b) {
 const d = Math.abs(clamp(quatDot(a, b), -1, 1));
 return 2 * Math.acos(d) * RAD;
}

// --- src/figure.js ---
const BONE_NAMES = [
 'hips', 'spine', 'neck',
 'armL', 'elbowL', 'handL',
 'armR', 'elbowR', 'handR',
 'legL', 'kneeL', 'footL',
 'legR', 'kneeR', 'footR',
];
const SIDED_BASES = ['arm', 'elbow', 'hand', 'leg', 'knee', 'foot'];
const SEAT_HEIGHT = 0.45;
const FIGURE_HEIGHT = 1.75;
const REST_JOINTS = {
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
const BONE_PARENTS = {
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
const BONE_OFFSETS = Object.fromEntries(
 BONE_NAMES.map((name) => {
 const parent = BONE_PARENTS[name];
 return [name, parent ? v3Sub(REST_JOINTS[name], REST_JOINTS[parent]) : [0, 0, 0]];
 })
);
const SEGMENT_LENGTHS = Object.fromEntries(
 BONE_NAMES.filter((n) => BONE_PARENTS[n]).map((n) => [
 `${BONE_PARENTS[n]}->${n}`,
 v3Dist(REST_JOINTS[BONE_PARENTS[n]], REST_JOINTS[n]),
 ])
);
const LIMBS = [
 { id: 'legL', side: 'L', kind: 'leg', upper: 'legL', mid: 'kneeL', end: 'footL', sign: 1 },
 { id: 'legR', side: 'R', kind: 'leg', upper: 'legR', mid: 'kneeR', end: 'footR', sign: 1 },
 { id: 'armL', side: 'L', kind: 'arm', upper: 'armL', mid: 'elbowL', end: 'handL', sign: -1 },
 { id: 'armR', side: 'R', kind: 'arm', upper: 'armR', mid: 'elbowR', end: 'handR', sign: -1 },
];
const CONTACT_POINTS = {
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
const JOINT_LIMITS = {
 spine: { x: [-50, 105], y: [-75, 75], z: [-55, 55] },
 neck:  { x: [-65, 70],  y: [-90, 90], z: [-60, 60] },
 arm:   { x: [-185, 85], y: [-130, 130], z: [-75, 180] },
 elbow: { x: [-155, 12], y: [-110, 110], z: [-25, 25] },
 hand:  { x: [-95, 95],  y: [-55, 55], z: [-55, 55] },
 leg:   { x: [-150, 55], y: [-75, 75], z: [-50, 115] },
 knee:  { x: [-12, 160], y: [-35, 35], z: [-20, 20] },
 foot:  { x: [-60, 90],  y: [-45, 45], z: [-45, 45] },
};
function baseBoneName(bone) {
 if (bone.endsWith('L') || bone.endsWith('R')) {
 const base = bone.slice(0, -1);
 if (SIDED_BASES.includes(base)) return base;
 }
 return bone;
}
function isRightBone(bone) {
 return bone.endsWith('R') && SIDED_BASES.includes(bone.slice(0, -1));
}
function evaluateFK({ rotDeg = {}, quats = null, posOffsets = {}, rootOffset = [0, 0, 0] }) {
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
function getWorldContactPoints(fk, boneList = BONE_NAMES) {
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
function lowestContactY(fk, onlyPelvis = false) {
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
function figureBounds(fk) {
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

// --- src/body.js ---
const HEAD_RADIUS = 0.132;
const HEAD_OFFSET = [0, 0.186, 0.01];
const CHEST_OFFSET = [0, 0.215, 0];
const CHEST_HALF = [0.196, 0.2, 0.09];
const CHEST_TAPER = [0.8, 1.06];   // width scale at the bottom and top of the chest, as drawn
const PELVIS_OFFSET = [0, 0.015, 0];
const PELVIS_HALF = [0.15, 0.09, 0.085];
const THIGH_R = 0.06;
const SHIN_R = 0.054;
const UPPER_ARM_R = 0.05;
const FOREARM_R = 0.045;
const HAND_R = 0.04;
const HAND_OFFSET = [0, -0.058, 0.012];
function bodyVolumes(fk) {
 const vols = [
 { id: 'head', type: 'sphere', c: v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, HEAD_OFFSET)), r: HEAD_RADIUS },
 { id: 'chest', type: 'box', c: v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, CHEST_OFFSET)), R: fk.worldRot.spine, half: CHEST_HALF, taper: CHEST_TAPER },
 { id: 'pelvis', type: 'box', c: v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, PELVIS_OFFSET)), R: fk.worldRot.hips, half: PELVIS_HALF },
 ];
 for (const s of ['L', 'R']) {
 vols.push({ id: `thigh${s}`, type: 'capsule', a: fk.worldPos[`leg${s}`], b: fk.worldPos[`knee${s}`], r: THIGH_R });
 vols.push({ id: `shin${s}`, type: 'capsule', a: fk.worldPos[`knee${s}`], b: fk.worldPos[`foot${s}`], r: SHIN_R });
 }
 return vols;
}
function armSpheres(fk, side) {
 const S = fk.worldPos[`arm${side}`];
 const E = fk.worldPos[`elbow${side}`];
 const H = fk.worldPos[`hand${side}`];
 const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
 return [
 { part: 'upperArm', p: lerp(S, E, 0.6), r: UPPER_ARM_R },
 { part: 'elbow', p: E, r: UPPER_ARM_R },
 { part: 'forearm', p: lerp(E, H, 0.35), r: FOREARM_R },
 { part: 'forearm', p: lerp(E, H, 0.7), r: FOREARM_R },
 { part: 'hand', p: v3Add(H, m3MulVec(fk.worldRot[`hand${side}`], HAND_OFFSET)), r: HAND_R },
 ];
}
function closestOnSegment(p, a, b) {
 const ab = v3Sub(b, a);
 const len2 = v3Dot(ab, ab);
 const t = len2 > 1e-12 ? Math.max(0, Math.min(1, v3Dot(v3Sub(p, a), ab) / len2)) : 0;
 return v3Add(a, v3Scale(ab, t));
}
function volumeDistance(p, vol) {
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
 const outside = q.map((v) => Math.max(v, 0));
 const outLen = v3Len(outside);
 let nLocal;
 let dist;
 if (outLen > 0) {
 dist = outLen;
 nLocal = outside.map((v, i) => (v / outLen) * Math.sign(local[i] || 1));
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
function exitDistance(p, r, vol, n, depth) {
 if (vol.type === 'box') {
 let t = depth;
 for (let i = 0; i < 12 && volumeDistance(v3Add(p, v3Scale(n, t)), vol).dist < r; i++) t += 0.01;
 return t;
 }
 const core = vol.type === 'sphere' ? vol.c : closestOnSegment(p, vol.a, vol.b);
 const d = v3Sub(p, core);
 const R = vol.r + r;
 const b = v3Dot(d, n);
 const c = v3Dot(d, d) - R * R;
 return Math.max(depth, -b + Math.sqrt(Math.max(0, b * b - c)));
}
function armPenetration(fk, side, { vols = bodyVolumes(fk), prevSpheres = null } = {}) {
 const spheres = armSpheres(fk, side);
 let worst = null;
 for (let i = 0; i < spheres.length; i++) {
 const s = spheres[i];
 for (const vol of vols) {
 const { dist, normal } = volumeDistance(s.p, vol);
 const depth = s.r - dist;
 if (depth <= 0) continue;
 let n = normal;
 let exit = depth; // distance along n that clears it
 if (prevSpheres) {
 const prev = volumeDistance(prevSpheres[i].p, vol);
 if (prev.dist > -s.r * 0.5 && v3Dot(prev.normal, normal) < 0.2) {
 n = prev.normal;
 exit = exitDistance(s.p, s.r, vol, n, depth);
 }
 }
 if (!worst || depth > worst.depth) worst = { depth, exit, part: s.part, against: vol.id, point: s.p, normal: n, index: i };
 }
 }
 return worst;
}
function swingAbout(pivot, point, dir, dist) {
 const arm = v3Sub(point, pivot);
 const len = v3Len(arm);
 if (len < 1e-6) return null;
 const across = v3Sub(dir, v3Scale(arm, v3Dot(dir, arm) / (len * len)));
 const acrossLen = v3Len(across);
 if (acrossLen < 1e-6) return null;
 const axis = v3Norm(v3Cross(arm, across));
 return { axis, angle: Math.min(0.35, dist / (len * Math.max(acrossLen, 0.35))) };
}
function quatAxisAngle(axis, angle) {
 const h = angle / 2;
 const s = Math.sin(h);
 return [Math.cos(h), axis[0] * s, axis[1] * s, axis[2] * s];
}

// --- src/move.js ---
const DEFAULT_REST_POSE = {
 arm: [0, 0, 6],
 elbow: [-6, 0, 0],
};
const KNOWN_BONES = new Set(BONE_NAMES);
const VALID_VIEWS = new Set(['full', 'front', 'side', 'three-quarter', 'floor', 'upper', 'head']);
const CURVES = new Set(['ease', 'linear', 'smooth', 'arc']);
const RESERVED_POSE_KEYS = new Set([
 'label', 'hold', 'lift', 'pos', 'contacts', 'focus', 'bones', 'prop', 'propRot', 'curve',
]);
function expandPose(rawPose, { useRestPose = true } = {}) {
 const rotDeg = {};
 const posOffsets = {};
 const errors = [];
 const source = rawPose.bones && typeof rawPose.bones === 'object' ? rawPose.bones : rawPose;
 const merged = useRestPose ? { ...DEFAULT_REST_POSE, ...source } : { ...source };
 const applyEntry = (key, val) => {
 if (RESERVED_POSE_KEYS.has(key)) return;
 let k = key;
 if (k === 'pos') k = 'hips.pos';
 const isPos = k.endsWith('.pos');
 const name = isPos ? k.slice(0, -4) : k;
 if (!Array.isArray(val) || val.length !== 3 || val.some((n) => typeof n !== 'number' || Number.isNaN(n))) {
 errors.push(`Invalid 3-number tuple for "${key}"`);
 return;
 }
 let targets;
 if (SIDED_BASES.includes(name)) {
 targets = [[`${name}L`, false], [`${name}R`, true]];
 } else {
 const mirror = name.endsWith('R') && SIDED_BASES.includes(name.slice(0, -1));
 targets = [[name, mirror]];
 }
 for (const [bone, mirror] of targets) {
 if (!KNOWN_BONES.has(bone)) {
 errors.push(`Unknown bone "${bone}" (from key "${key}")`);
 continue;
 }
 if (isPos) {
 posOffsets[bone] = mirror ? [-val[0] || 0, val[1], val[2]] : [val[0], val[1], val[2]];
 } else {
 rotDeg[bone] = mirror ? [val[0], -val[1] || 0, -val[2] || 0] : [val[0], val[1], val[2]];
 }
 }
 };
 for (const [key, val] of Object.entries(merged)) {
 applyEntry(key, val);
 }
 for (const [key, val] of Object.entries(source)) {
 if (RESERVED_POSE_KEYS.has(key)) continue;
 const isPos = key.endsWith('.pos');
 const name = isPos ? key.slice(0, -4) : key;
 if ((name.endsWith('L') || name.endsWith('R')) && SIDED_BASES.includes(name.slice(0, -1))) {
 applyEntry(key, val);
 }
 }
 if (rawPose.pos && !posOffsets.hips) {
 if (Array.isArray(rawPose.pos) && rawPose.pos.length === 3) {
 posOffsets.hips = [...rawPose.pos];
 } else {
 errors.push('Invalid pose.pos (expected [x, y, z])');
 }
 }
 return {
 label: typeof rawPose.label === 'string' ? rawPose.label : null,
 hold: typeof rawPose.hold === 'number' && rawPose.hold > 0 ? rawPose.hold : 0,
 lift: typeof rawPose.lift === 'number' ? rawPose.lift : 0,
 contacts: Array.isArray(rawPose.contacts) ? [...rawPose.contacts] : null,
 focus: Array.isArray(rawPose.focus) ? [...rawPose.focus] : null,
 rotDeg,
 posOffsets,
 errors,
 };
}
function normalizeMove(raw) {
 if (!raw || typeof raw !== 'object') {
 throw new Error('Move must be a JSON object');
 }
 const rawPoses = Array.isArray(raw.poses) ? raw.poses : Array.isArray(raw.keys) ? raw.keys : null;
 if (!rawPoses || rawPoses.length === 0) {
 throw new Error(`Move "${raw.id || 'unnamed'}" must have a non-empty "poses" or "keys" array`);
 }
 const errors = [];
 const id = String(raw.id || 'untitled-move');
 const name = String(raw.name || raw.en || raw.id || 'Untitled Move');
 const beat = typeof raw.beat === 'number' && raw.beat > 0 ? raw.beat : 1.2;
 const loop = raw.loop !== undefined ? Boolean(raw.loop) : !Boolean(raw.once);
 const linear = Boolean(raw.linear);
 const curveOf = (c, where) => {
 if (c === undefined || c === null) return null;
 if (!CURVES.has(c)) {
 errors.push(`${where}: curve must be one of ${[...CURVES].join(', ')}, got "${c}"`);
 return null;
 }
 return c === 'arc' ? 'smooth' : c;
 };
 const seated = Boolean(raw.seated);
 const explicitView = Boolean(raw.view && VALID_VIEWS.has(raw.view));
 const view = explicitView ? raw.view : 'full';
 const useRestPose = raw.restPose !== 'zero';
 const poses = [];
 for (let i = 0; i < rawPoses.length; i++) {
 const expanded = expandPose(rawPoses[i] || {}, { useRestPose });
 for (const err of expanded.errors) {
 errors.push(`pose[${i}]: ${err}`);
 }
 poses.push({
 index: i,
 label: expanded.label || `Pose ${i + 1}`,
 hold: expanded.hold,
 lift: expanded.lift,
 contacts: expanded.contacts,
 focus: expanded.focus,
 rotDeg: expanded.rotDeg,
 posOffsets: expanded.posOffsets,
 curve: curveOf((rawPoses[i] || {}).curve, `pose[${i}]`),
 });
 }
 const curve = curveOf(raw.curve, 'move') || (linear ? 'linear' : 'ease');
 return {
 id,
 name,
 category: raw.category || null,
 source: raw.source || (raw.he ? 'desk-break' : 'custom'),
 steps: Array.isArray(raw.steps_en) ? raw.steps_en : Array.isArray(raw.steps) ? raw.steps : [],
 beat,
 loop,
 linear,
 curve,
 seated,
 view,
 explicitView,
 contacts: Array.isArray(raw.contacts) ? [...raw.contacts] : null,
 focus: Array.isArray(raw.focus) ? [...raw.focus] : null,
 definingPose: typeof raw.definingPose === 'number' ? raw.definingPose : (poses.length > 1 ? 1 : 0),
 poses,
 schemaErrors: errors,
 };
}

// --- src/solver.js ---
const ARM_SKIN = 0.012;    // metres an arm may sink into the body before it is pushed out (a hand resting on it)
const ARM_PUSH_ITERS = 8;
const ARM_MAX_BEND_STEP = 20; // degrees the push-out may change the elbow bend by in one frame
const BAKE_FPS = 30;
const TOUCH_Y = 0.02;
const LIFT_LO = 0.018;
const LIFT_HI = 0.07;
const SLIDE_RELEASE = 0.16;
const SETTLED_SPEED = 0.18;
const FADE_FRAMES = 7;
const MAX_PELVIS_DROP = 0.06;
function boneLowestY(fk, boneName) {
 const pts = CONTACT_POINTS[boneName];
 if (!pts) return fk.worldPos[boneName][1];
 const p = fk.worldPos[boneName];
 const R = fk.worldRot[boneName];
 let minY = Infinity;
 for (let i = 0; i < pts.length; i++) {
 const y = p[1] + R[3] * pts[i][0] + R[4] * pts[i][1] + R[5] * pts[i][2];
 if (y < minY) minY = y;
 }
 return minY;
}
function boneLowestContact(fk, boneName) {
 const pts = CONTACT_POINTS[boneName] || [[0, 0, 0]];
 const p = fk.worldPos[boneName];
 const R = fk.worldRot[boneName];
 let bestY = Infinity;
 let bestIdx = 0;
 let bestWorld = p;
 for (let i = 0; i < pts.length; i++) {
 const w = v3Add(p, m3MulVec(R, pts[i]));
 if (w[1] < bestY) {
 bestY = w[1];
 bestIdx = i;
 bestWorld = w;
 }
 }
 return { index: bestIdx, local: pts[bestIdx], world: bestWorld, y: bestY };
}
function solveTwoBoneIK(fk, limb, targetWorld) {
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
 const cosTheta = clamp((clampedWant * clampedWant - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
 const bendMag = clamp(Math.acos(cosTheta), 0, 2.75);
 const theta = sign * bendMag;
 const curMidEuler = m3ToEulerYZX(fk.localRot[mid]);
 const midRest = m3Mul(m3RotX((-curMidEuler[0] * Math.PI) / 180), fk.localRot[mid]);
 const newMidLocal = m3Mul(m3RotX(theta), midRest);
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
function buildTimeline(move) {
 const poseList = move.loop ? [...move.poses, { ...move.poses[0], hold: 0, isLoopClose: true }] : [...move.poses];
 const keyframes = [];
 const poseTimes = [];
 let t = 0;
 const prevQuats = {};
 for (let i = 0; i < poseList.length; i++) {
 const pose = poseList[i];
 const quats = {};
 for (const bone of BONE_NAMES) {
 const deg = pose.rotDeg[bone];
 let q = deg ? quatFromM3(m3FromEulerYZX(deg[0], deg[1], deg[2])) : quatIdentity();
 if (prevQuats[bone] && quatDot(prevQuats[bone], q) < 0) {
 q = quatNeg(q);
 }
 prevQuats[bone] = q;
 quats[bone] = q;
 }
 const rawFk = evaluateFK({ quats, posOffsets: pose.posOffsets });
 let rootY = 0;
 if (move.seated) {
 rootY = SEAT_HEIGHT - lowestContactY(rawFk, true);
 } else {
 rootY = -lowestContactY(rawFk, false);
 }
 rootY += pose.lift || 0;
 const rootOffset = [0, rootY, 0];
 const activeContacts = pose.contacts || move.contacts || null;
 const activeFocus = pose.focus || move.focus || null;
 if (!pose.isLoopClose) {
 poseTimes.push({
 index: pose.index,
 label: pose.label,
 time: Number(t.toFixed(4)),
 holdEnd: Number((t + (pose.hold || 0)).toFixed(4)),
 });
 }
 keyframes.push({
 time: t,
 poseIndex: pose.index,
 label: pose.label,
 quats,
 posOffsets: pose.posOffsets,
 rootOffset,
 lift: pose.lift || 0,
 contacts: activeContacts,
 focus: activeFocus,
 curve: pose.curve || move.curve || 'ease',
 held: false,
 });
 if (pose.hold > 0) {
 t += pose.hold;
 keyframes.push({
 time: t,
 poseIndex: pose.index,
 label: pose.label,
 quats,
 posOffsets: pose.posOffsets,
 rootOffset,
 lift: pose.lift || 0,
 contacts: activeContacts,
 focus: activeFocus,
 curve: pose.curve || move.curve || 'ease',
 held: true,
 });
 keyframes[keyframes.length - 2].holdStart = true;
 }
 if (i < poseList.length - 1) {
 t += move.beat;
 }
 }
 const duration = keyframes.length > 1 ? keyframes[keyframes.length - 1].time : move.beat;
 return { keyframes, poseTimes, duration, loop: move.loop };
}
function focusListToWeights(list) {
 const w = {};
 if (!list || list.length === 0) return w;
 for (const f of list) {
 if (f === 'armL') { w.armL = 1; w.elbowL = 1; w.handL = 1; }
 else if (f === 'armR') { w.armR = 1; w.elbowR = 1; w.handR = 1; }
 else if (f === 'legL') { w.legL = 1; w.kneeL = 1; w.footL = 1; }
 else if (f === 'legR') { w.legR = 1; w.kneeR = 1; w.footR = 1; }
 else if (f === 'arms') {
 w.armL = 1; w.elbowL = 1; w.handL = 1;
 w.armR = 1; w.elbowR = 1; w.handR = 1;
 } else if (f === 'legs') {
 w.legL = 1; w.kneeL = 1; w.footL = 1;
 w.legR = 1; w.kneeR = 1; w.footR = 1;
 } else if (f === 'torso') { w.hips = 1; w.spine = 1; }
 else { w[f] = 1; }
 }
 return w;
}
function lerpFocusWeights(wa, wb, u) {
 const out = {};
 const keys = new Set([...Object.keys(wa), ...Object.keys(wb)]);
 for (const k of keys) {
 const val = (wa[k] || 0) * (1 - u) + (wb[k] || 0) * u;
 if (val > 0.005) out[k] = val;
 }
 return out;
}
function sampleRawAt(timeline, t, linear) {
 const { keyframes } = timeline;
 if (keyframes.length === 1 || t <= keyframes[0].time) {
 const k = keyframes[0];
 return {
 quats: { ...k.quats },
 posOffsets: { ...k.posOffsets },
 rootOffset: [...k.rootOffset],
 lift: k.lift,
 poseIndex: k.poseIndex,
 label: k.label,
 contacts: k.contacts,
 focus: k.focus,
 focusWeights: focusListToWeights(k.focus),
 };
 }
 const last = keyframes[keyframes.length - 1];
 if (t >= last.time) {
 return {
 quats: { ...last.quats },
 posOffsets: { ...last.posOffsets },
 rootOffset: [...last.rootOffset],
 lift: last.lift,
 poseIndex: last.poseIndex,
 label: last.label,
 contacts: last.contacts,
 focus: last.focus,
 focusWeights: focusListToWeights(last.focus),
 };
 }
 let idx = 0;
 for (let i = 0; i < keyframes.length - 1; i++) {
 if (t >= keyframes[i].time && t <= keyframes[i + 1].time) {
 idx = i;
 break;
 }
 }
 const a = keyframes[idx];
 const b = keyframes[idx + 1];
 const span = Math.max(1e-6, b.time - a.time);
 const rawU = clamp((t - a.time) / span, 0, 1);
 const curve = linear && a.curve === 'ease' ? 'linear' : a.curve;
 const u = curve === 'ease' ? smoothstep(rawU) : rawU;
 const quats = {};
 const posOffsets = {};
 if (curve === 'smooth') {
 const n = keyframes.length;
 let p0 = keyframes[idx - 1];
 let p3 = keyframes[idx + 2];
 if (!p0) p0 = timeline.loop && n > 2 ? keyframes[n - 2] : a;
 if (!p3) p3 = timeline.loop && n > 2 ? keyframes[1] : b;
 if (a.held || p0.holdStart) p0 = a;
 if (b.holdStart) p3 = b;
 for (const bone of BONE_NAMES) {
 quats[bone] = quatCatmullRom(p0.quats[bone], a.quats[bone], b.quats[bone], p3.quats[bone], u);
 const pa = a.posOffsets[bone];
 const pb = b.posOffsets[bone];
 if (pa || pb) {
 const z = [0, 0, 0];
 posOffsets[bone] = v3CatmullRom(p0.posOffsets[bone] || z, pa || z, pb || z, p3.posOffsets[bone] || z, u);
 }
 }
 return finishRaw(a, b, rawU, u, quats, posOffsets, v3CatmullRom(p0.rootOffset, a.rootOffset, b.rootOffset, p3.rootOffset, u));
 }
 for (const bone of BONE_NAMES) {
 quats[bone] = quatSlerp(a.quats[bone], b.quats[bone], u);
 const pa = a.posOffsets[bone];
 const pb = b.posOffsets[bone];
 if (pa || pb) {
 posOffsets[bone] = v3Lerp(pa || [0, 0, 0], pb || [0, 0, 0], u);
 }
 }
 return finishRaw(a, b, rawU, u, quats, posOffsets, v3Lerp(a.rootOffset, b.rootOffset, u));
}
function catmullRom(p0, p1, p2, p3, u) {
 const u2 = u * u;
 const u3 = u2 * u;
 return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}
function v3CatmullRom(p0, p1, p2, p3, u) {
 return [0, 1, 2].map((i) => catmullRom(p0[i], p1[i], p2[i], p3[i], u));
}
function quatCatmullRom(q0, q1, q2, q3, u) {
 const align = (q, ref) => (quatDot(q, ref) < 0 ? quatNeg(q) : q);
 const b1 = q1;
 const b2 = align(q2, b1);
 const b0 = align(q0, b1);
 const b3 = align(q3, b2);
 const out = [0, 1, 2, 3].map((i) => catmullRom(b0[i], b1[i], b2[i], b3[i], u));
 const len = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
 return out.map((x) => x / len);
}
function finishRaw(a, b, rawU, u, quats, posOffsets, rootOffset) {
 let contacts = null;
 if (a.contacts && b.contacts) {
 const setB = new Set(b.contacts);
 contacts = a.contacts.filter((c) => setB.has(c));
 } else {
 contacts = rawU < 0.5 ? a.contacts : b.contacts;
 }
 return {
 quats,
 posOffsets,
 rootOffset,
 lift: a.lift + (b.lift - a.lift) * u,
 poseIndex: rawU < 0.5 ? a.poseIndex : b.poseIndex,
 label: rawU < 0.5 ? a.label : b.label,
 contacts,
 focus: rawU < 0.5 ? a.focus : b.focus,
 focusWeights: lerpFocusWeights(focusListToWeights(a.focus), focusListToWeights(b.focus), u),
 };
}
function framesMatch(a, b) {
 for (const name of BONE_NAMES) {
 const p = a.fk.worldPos[name];
 const q = b.fk.worldPos[name];
 if (Math.abs(p[0] - q[0]) > 5e-4 || Math.abs(p[1] - q[1]) > 5e-4 || Math.abs(p[2] - q[2]) > 5e-4) return false;
 }
 return true;
}
function solveMove(move, { fps = BAKE_FPS } = {}) {
 const timeline = buildTimeline(move);
 const numFrames = Math.max(2, Math.round(timeline.duration * fps) + 1);
 const rawSamples = [];
 const shifts = [];
 const stillBones = ['hips', 'spine', 'neck', 'kneeL', 'kneeR', 'elbowL', 'elbowR'];
 let prevAnchorPts = null;
 let accumXZ = [0, 0];
 for (let f = 0; f < numFrames; f++) {
 const t = (f / (numFrames - 1)) * timeline.duration;
 const raw = sampleRawAt(timeline, t, move.linear);
 const fk = evaluateFK({
 quats: raw.quats,
 posOffsets: raw.posOffsets,
 rootOffset: raw.rootOffset,
 });
 let dy = 0;
 if (move.seated) {
 dy = Math.max(0, SEAT_HEIGHT - lowestContactY(fk, true));
 } else {
 const targetFloor = raw.lift;
 dy = Math.max(0, targetFloor - lowestContactY(fk, false));
 }
 const restingPts = new Map();
 const checkBones = move.seated ? ['hips'] : stillBones;
 const floorRef = move.seated ? SEAT_HEIGHT + 0.02 : 0.025;
 for (const bName of checkBones) {
 const pts = CONTACT_POINTS[bName];
 if (!pts) continue;
 const p = fk.worldPos[bName];
 const R = fk.worldRot[bName];
 for (let i = 0; i < pts.length; i++) {
 const w = v3Add(p, m3MulVec(R, pts[i]));
 if (w[1] + dy < floorRef) {
 restingPts.set(`${bName}:${i}`, [w[0], w[2]]);
 }
 }
 }
 if (prevAnchorPts && restingPts.size > 0) {
 const perBone = new Map();
 for (const [key, curXZ] of restingPts) {
 const prevXZ = prevAnchorPts.get(key);
 if (!prevXZ) continue;
 const bName = key.slice(0, key.indexOf(':'));
 const acc = perBone.get(bName) || [0, 0, 0];
 acc[0] += prevXZ[0] - curXZ[0];
 acc[1] += prevXZ[1] - curXZ[1];
 acc[2]++;
 perBone.set(bName, acc);
 }
 let best = null;
 for (const acc of perBone.values()) {
 const d = [acc[0] / acc[2], acc[1] / acc[2]];
 const step = Math.hypot(d[0] - accumXZ[0], d[1] - accumXZ[1]);
 if (!best || step < best.step) best = { d, step };
 }
 if (best) accumXZ = best.d;
 }
 const shiftedPts = new Map();
 for (const [key, xz] of restingPts) {
 shiftedPts.set(key, [xz[0] + accumXZ[0], xz[1] + accumXZ[1]]);
 }
 prevAnchorPts = shiftedPts;
 const restingLimb = LIMBS.map((limb) => {
 const uY = boneLowestY(fk, limb.upper) + dy;
 const mY = boneLowestY(fk, limb.mid) + dy;
 return uY < 0.025 || mY < 0.025;
 });
 rawSamples.push({ t, raw, fk, anchored: restingPts.size > 0, restingLimb });
 shifts.push([accumXZ[0], dy, accumXZ[1]]);
 }
 if (move.loop && numFrames > 1) {
 const endDx = shifts[numFrames - 1][0] - shifts[0][0];
 const endDz = shifts[numFrames - 1][2] - shifts[0][2];
 for (let f = 0; f < numFrames; f++) {
 const alpha = f / (numFrames - 1);
 shifts[f][0] -= endDx * alpha;
 shifts[f][2] -= endDz * alpha;
 }
 }
 const fkEnds = rawSamples.map((s, f) =>
 LIMBS.map((limb) => v3Add(s.fk.worldPos[limb.end], shifts[f]))
 );
 const endSpeeds = fkEnds.map((row, f) =>
 row.map((pos, li) => (f === 0 ? 0 : v3Dist(pos, fkEnds[f - 1][li]) * fps))
 );
 const limbState = LIMBS.map(() => ({ mode: 'free' }));
 const armPrev = { L: null, R: null };
 let bakedFrames = [];
 const cyclic = move.loop && numFrames > 2;
 const cycleFrames = cyclic ? numFrames - 1 : numFrames;
 const maxPasses = cyclic ? 6 : 1;
 let prevFirst = null;
 for (let pass = 0; pass < maxPasses; pass++) {
 bakedFrames = [];
 for (let f = 0; f < cycleFrames; f++) {
 const sample = rawSamples[f];
 const shift = shifts[f];
 const baseRoot = v3Add(sample.raw.rootOffset, shift);
 const quats = { ...sample.raw.quats };
 let fk = evaluateFK({ quats, posOffsets: sample.raw.posOffsets, rootOffset: baseRoot });
 const declared = sample.raw.contacts ? new Set(sample.raw.contacts) : null;
 const goals = new Map();
 const plantedNow = new Set();
 for (let li = 0; li < LIMBS.length; li++) {
 const limb = LIMBS[li];
 const st = limbState[li];
 const hfk = fk.worldPos[limb.end];
 const Rfk = fk.worldRot[limb.end];
 const low = boneLowestContact(fk, limb.end);
 const yMin = low.y;
 const speed = endSpeeds[f][li];
 const explicitlyPlanted = declared ? declared.has(limb.end) : false;
 const explicitlyFree = declared ? !declared.has(limb.end) : false;
 const hipsInv = m3Transpose(fk.worldRot.hips);
 const rel = m3MulVec(hipsInv, v3Sub(hfk, fk.worldPos.hips));
 if (st.mode === 'plant') {
 const moved = v3Sub(hfk, st.fk0);
 const relDelta = v3Sub(rel, st.rel0);
 const byBody = v3Sub(moved, m3MulVec(fk.worldRot.hips, relDelta));
 const movedLen = v3Len(moved);
 const byBodyLen = v3Len(byBody);
 const slid =
 !explicitlyPlanted &&
 yMin < 2 * TOUCH_Y &&
 movedLen > SLIDE_RELEASE &&
 byBodyLen < 0.5 * movedLen;
 const lifted = explicitlyPlanted ? 0 : Math.min(yMin, yMin - byBody[1]);
 if (explicitlyFree || lifted > LIFT_HI) {
 st.mode = 'free';
 } else if (sample.restingLimb[li] || slid) {
 st.mode = 'fade';
 st.fadeStep = 0;
 st.dp = v3Sub(st.lastEndPos || hfk, hfk);
 st.dq = quatFromM3(m3Mul(st.lastEndRot || Rfk, m3Transpose(Rfk)));
 } else {
 st.lifted = lifted;
 }
 }
 let targetPos = hfk;
 let targetRot = Rfk;
 if (st.mode === 'fade') {
 st.fadeStep++;
 if (st.fadeStep > FADE_FRAMES) {
 st.mode = 'free';
 } else {
 const w = 1 - smoothstep(st.fadeStep / FADE_FRAMES);
 targetPos = v3Add(hfk, [st.dp[0] * w, st.dp[1] * w, st.dp[2] * w]);
 targetRot = m3Mul(m3FromQuat(quatSlerp(quatIdentity(), st.dq, w)), Rfk);
 }
 }
 const shouldAutoPlant =
 !declared &&
 st.mode !== 'plant' &&
 yMin < TOUCH_Y &&
 !sample.restingLimb[li] &&
 speed < SETTLED_SPEED;
 const shouldExplicitPlant = explicitlyPlanted && st.mode !== 'plant';
 if (shouldExplicitPlant || shouldAutoPlant) {
 const anchorWorld = [low.world[0], Math.max(0, Math.min(low.world[1], 0.002)), low.world[2]];
 st.mode = 'plant';
 st.anchorWorld = anchorWorld;
 st.anchorLocal = low.local;
 st.anchorRot = Rfk;
 st.fk0 = hfk;
 st.rel0 = rel;
 st.lifted = 0;
 }
 if (st.mode === 'plant') {
 const plantedRot = st.anchorRot;
 const plantedEndPos = v3Sub(st.anchorWorld, m3MulVec(plantedRot, st.anchorLocal));
 const s = explicitlyPlanted
 ? 1
 : smoothstep(clamp((LIFT_HI - (st.lifted || 0)) / (LIFT_HI - LIFT_LO), 0, 1));
 targetPos = v3Lerp(hfk, plantedEndPos, s);
 const qBlend = quatSlerp(quatFromM3(Rfk), quatFromM3(plantedRot), s);
 targetRot = m3FromQuat(qBlend);
 if (s > 0.5) plantedNow.add(limb.end);
 }
 if (st.mode !== 'free') {
 goals.set(li, { pos: targetPos, rot: targetRot });
 }
 }
 let drop = 0;
 if (!sample.anchored && !move.seated) {
 for (const [li, goal] of goals) {
 const limb = LIMBS[li];
 if (limb.kind !== 'leg') continue;
 const H = fk.worldPos[limb.upper];
 const maxR = v3Len(BONE_OFFSETS[limb.mid]) + v3Len(BONE_OFFSETS[limb.end]) - 0.003;
 const hor = Math.hypot(goal.pos[0] - H[0], goal.pos[2] - H[2]);
 if (hor < maxR) {
 const needDrop = (H[1] - goal.pos[1]) - Math.sqrt(maxR * maxR - hor * hor) + 0.002;
 if (needDrop > drop) drop = needDrop;
 }
 }
 drop = clamp(drop, 0, MAX_PELVIS_DROP);
 if (drop > 1e-5) {
 fk = evaluateFK({
 quats,
 posOffsets: sample.raw.posOffsets,
 rootOffset: [baseRoot[0], baseRoot[1] - drop, baseRoot[2]],
 });
 }
 }
 for (const [li, goal] of goals) {
 const limb = LIMBS[li];
 const solved = solveTwoBoneIK(fk, limb, goal.pos);
 quats[limb.upper] = quatFromM3(solved.upperLocal);
 quats[limb.mid] = quatFromM3(solved.midLocal);
 const endLocal = m3Mul(m3Transpose(solved.midWorld), goal.rot);
 quats[limb.end] = quatFromM3(endLocal);
 const st = limbState[li];
 st.lastEndPos = solved.endPos;
 st.lastEndRot = goal.rot;
 }
 let finalRoot = [baseRoot[0], baseRoot[1] - drop, baseRoot[2]];
 let finalFk = evaluateFK({
 quats,
 posOffsets: sample.raw.posOffsets,
 rootOffset: finalRoot,
 });
 if (!move.seated) {
 const minY = lowestContactY(finalFk, false);
 if (minY < -0.003 && (sample.raw.lift || 0) === 0) {
 finalRoot = [finalRoot[0], finalRoot[1] - minY, finalRoot[2]];
 finalFk = evaluateFK({
 quats,
 posOffsets: sample.raw.posOffsets,
 rootOffset: finalRoot,
 });
 }
 }
 for (const side of ['L', 'R']) {
 const li = LIMBS.findIndex((l) => l.kind === 'arm' && l.side === side);
 if (goals.has(li)) {
 armPrev[side] = null;
 continue;
 }
 const upper = `arm${side}`;
 const vols = bodyVolumes(finalFk);
 const limb = LIMBS[li];
 for (let it = 0; it < ARM_PUSH_ITERS; it++) {
 const hit = armPenetration(finalFk, side, { vols, prevSpheres: armPrev[side] });
 if (!hit || hit.depth <= ARM_SKIN) break;
 const push = hit.exit - ARM_SKIN * 0.5;
 const S = finalFk.worldPos[upper];
 const H = finalFk.worldPos[limb.end];
 const before = { u: quats[upper], m: quats[limb.mid], e: quats[limb.end] };
 let solved = null;
 let gentle = false;
 if (hit.part === 'hand' || hit.part === 'forearm') {
 solved = solveTwoBoneIK(finalFk, limb, v3Add(H, v3Scale(hit.normal, push)));
 const bendBefore = m3ToEulerYZX(finalFk.localRot[limb.mid])[0];
 const bendAfter = m3ToEulerYZX(solved.midLocal)[0];
 gentle = Math.abs(bendAfter - bendBefore) <= ARM_MAX_BEND_STEP && v3Dist(solved.endPos, H) > 0.5 * push;
 }
 const swing = gentle ? null : swingAbout(S, hit.point, hit.normal, push);
 if (!gentle && !swing && !solved) break;
 if (gentle || !swing) {
 quats[upper] = quatFromM3(solved.upperLocal);
 quats[limb.mid] = quatFromM3(solved.midLocal);
 quats[limb.end] = quatFromM3(m3Mul(m3Transpose(solved.midWorld), finalFk.worldRot[limb.end]));
 } else {
 const parentRot = finalFk.worldRot[BONE_PARENTS[upper]];
 const newWorld = m3Mul(m3FromQuat(quatAxisAngle(swing.axis, swing.angle)), finalFk.worldRot[upper]);
 quats[upper] = quatFromM3(m3Mul(m3Transpose(parentRot), newWorld));
 }
 const pushed = evaluateFK({ quats, posOffsets: sample.raw.posOffsets, rootOffset: finalRoot });
 if (Math.min(boneLowestY(pushed, `hand${side}`), boneLowestY(pushed, `elbow${side}`)) < -0.004) {
 quats[upper] = before.u;
 quats[limb.mid] = before.m;
 quats[limb.end] = before.e;
 break;
 }
 finalFk = pushed;
 }
 armPrev[side] = armSpheres(finalFk, side);
 }
 for (let li = 0; li < LIMBS.length; li++) {
 if (!goals.has(li)) {
 const limb = LIMBS[li];
 limbState[li].lastEndPos = finalFk.worldPos[limb.end];
 limbState[li].lastEndRot = finalFk.worldRot[limb.end];
 }
 }
 for (const b of ['kneeL', 'kneeR']) {
 if (boneLowestY(finalFk, b) < 0.025) plantedNow.add(b);
 }
 bakedFrames.push({
 time: sample.t,
 poseIndex: sample.raw.poseIndex,
 label: sample.raw.label,
 quats,
 posOffsets: sample.raw.posOffsets,
 rootOffset: finalRoot,
 fk: finalFk,
 bounds: figureBounds(finalFk),
 planted: [...plantedNow],
 declaredContacts: sample.raw.contacts ? [...sample.raw.contacts] : [],
 focus: sample.raw.focus,
 focusWeights: sample.raw.focusWeights,
 });
 }
 if (!cyclic) break;
 const first = bakedFrames[0];
 if (prevFirst && pass >= 1 && framesMatch(prevFirst, first)) break;
 prevFirst = first;
 }
 if (cyclic) {
 const last = rawSamples[numFrames - 1];
 bakedFrames.push({ ...bakedFrames[0], time: last.t });
 }
 const overallBounds = {
 min: [Infinity, Infinity, Infinity],
 max: [-Infinity, -Infinity, -Infinity],
 };
 for (const frame of bakedFrames) {
 for (let i = 0; i < 3; i++) {
 if (frame.bounds.min[i] < overallBounds.min[i]) overallBounds.min[i] = frame.bounds.min[i];
 if (frame.bounds.max[i] > overallBounds.max[i]) overallBounds.max[i] = frame.bounds.max[i];
 }
 }
 overallBounds.center = [
 (overallBounds.min[0] + overallBounds.max[0]) * 0.5,
 (overallBounds.min[1] + overallBounds.max[1]) * 0.5,
 (overallBounds.min[2] + overallBounds.max[2]) * 0.5,
 ];
 function sampleAt(timeSec) {
 const dur = timeline.duration;
 let t = timeSec;
 if (move.loop && dur > 0) {
 t = ((t % dur) + dur) % dur;
 } else {
 t = clamp(t, 0, dur);
 }
 const pos = dur > 0 ? (t / dur) * (bakedFrames.length - 1) : 0;
 const i0 = Math.floor(pos);
 const i1 = Math.min(bakedFrames.length - 1, i0 + 1);
 const alpha = pos - i0;
 if (alpha < 1e-4 || i0 === i1) {
 return bakedFrames[i0];
 }
 const f0 = bakedFrames[i0];
 const f1 = bakedFrames[i1];
 const quats = {};
 const posOffsets = {};
 for (const b of BONE_NAMES) {
 quats[b] = quatSlerp(f0.quats[b], f1.quats[b], alpha);
 if (f0.posOffsets[b] || f1.posOffsets[b]) {
 posOffsets[b] = v3Lerp(f0.posOffsets[b] || [0, 0, 0], f1.posOffsets[b] || [0, 0, 0], alpha);
 }
 }
 const rootOffset = v3Lerp(f0.rootOffset, f1.rootOffset, alpha);
 const fk = evaluateFK({ quats, posOffsets, rootOffset });
 return {
 time: t,
 poseIndex: alpha < 0.5 ? f0.poseIndex : f1.poseIndex,
 label: alpha < 0.5 ? f0.label : f1.label,
 quats,
 posOffsets,
 rootOffset,
 fk,
 bounds: figureBounds(fk),
 planted: alpha < 0.5 ? f0.planted : f1.planted,
 focus: alpha < 0.5 ? f0.focus : f1.focus,
 focusWeights: lerpFocusWeights(f0.focusWeights || {}, f1.focusWeights || {}, alpha),
 };
 }
 return {
 move,
 fps,
 duration: timeline.duration,
 poseTimes: timeline.poseTimes,
 frames: bakedFrames,
 overallBounds,
 sampleAt,
 };
}

// --- src/camera.js ---
const VIEW_PRESETS = {
 full:            { azimDeg: 18, elevDeg: 9,  fovDeg: 33 },
 front:           { azimDeg: 0,  elevDeg: 6,  fovDeg: 33 },
 'three-quarter': { azimDeg: 38, elevDeg: 14, fovDeg: 33 },
 side:            { azimDeg: 82, elevDeg: 9,  fovDeg: 33 },
 floor:           { azimDeg: 75, elevDeg: 15, fovDeg: 34 },
 upper:           { azimDeg: 16, elevDeg: 7,  fovDeg: 31, cropY: [0.85, 1.80] },
 head:            { azimDeg: 16, elevDeg: 5,  fovDeg: 27, cropY: [1.32, 1.82] },
};
function defaultViewFor(solved) {
 const move = solved && solved.move;
 if (move && move.explicitView && move.view) return move.view;
 if (move && !move.seated && solved.overallBounds && solved.overallBounds.max[1] < 1.35) {
 return 'floor';
 }
 return (move && move.view) || 'full';
}
function createCamera({ view = 'full', bounds, width, height, azimuthOffsetDeg = 0, elevOffsetDeg = 0 }) {
 const preset = VIEW_PRESETS[view] || VIEW_PRESETS.full;
 const azim = ((preset.azimDeg + azimuthOffsetDeg) * Math.PI) / 180;
 const elev = ((preset.elevDeg + elevOffsetDeg) * Math.PI) / 180;
 const fov = (preset.fovDeg * Math.PI) / 180;
 let minY = bounds.min[1];
 let maxY = bounds.max[1];
 if (preset.cropY) {
 minY = Math.max(minY, preset.cropY[0]);
 maxY = Math.max(minY + 0.35, Math.min(maxY + 0.08, preset.cropY[1]));
 } else {
 minY = Math.min(minY, 0);
 }
 const target = [
 bounds.center[0],
 (minY + maxY) * 0.5,
 bounds.center[2],
 ];
 const dir = [
 Math.sin(azim) * Math.cos(elev),
 Math.sin(elev),
 Math.cos(azim) * Math.cos(elev),
 ];
 const forward = v3Norm(v3Scale(dir, -1));
 const worldUp = [0, 1, 0];
 const right = v3Norm(v3Cross(forward, worldUp));
 const up = v3Cross(right, forward);
 const aspect = Math.max(0.4, width / Math.max(1, height));
 const halfTanV = Math.tan(fov * 0.5);
 const halfTanH = halfTanV * aspect;
 const xs = [bounds.min[0] - 0.08, bounds.max[0] + 0.08];
 const ys = [minY - 0.04, maxY + 0.08];
 const zs = [bounds.min[2] - 0.08, bounds.max[2] + 0.08];
 let reqDist = 1.45;
 const pad = 1.09;
 for (const x of xs) {
 for (const y of ys) {
 for (const z of zs) {
 const rel = v3Sub([x, y, z], target);
 const rx = Math.abs(v3Dot(rel, right));
 const ry = Math.abs(v3Dot(rel, up));
 const rz = v3Dot(rel, dir);
 const dH = (rx * pad) / halfTanH + rz;
 const dV = (ry * pad) / halfTanV + rz;
 if (dH > reqDist) reqDist = dH;
 if (dV > reqDist) reqDist = dV;
 }
 }
 }
 const pos = v3Add(target, v3Scale(dir, reqDist));
 const focal = (height * 0.5) / halfTanV;
 const cx = width * 0.5;
 const cy = height * 0.5;
 function project(worldPt) {
 const rel = v3Sub(worldPt, pos);
 const x = v3Dot(rel, right);
 const y = v3Dot(rel, up);
 const depth = v3Dot(rel, forward);
 const safeDepth = Math.max(0.15, depth);
 const scale = focal / safeDepth;
 return {
 x: cx + x * scale,
 y: cy - y * scale,
 depth,
 scale,
 };
 }
 function worldToCam(worldPt) {
 const rel = v3Sub(worldPt, pos);
 return [v3Dot(rel, right), v3Dot(rel, up), v3Dot(rel, forward)];
 }
 return {
 view,
 pos,
 target,
 right,
 up,
 forward,
 focal,
 width,
 height,
 distance: reqDist,
 project,
 worldToCam,
 };
}
function secondaryViewFor(primaryView) {
 if (primaryView === 'side') return 'front';
 if (primaryView === 'front') return 'three-quarter';
 if (primaryView === 'floor') return 'front';
 return 'side';
}

// --- src/check.js ---
const FLOOR_TOLERANCE = -0.018;      // metres below y = 0
const SLIDE_TOLERANCE = 0.035;       // metres XZ drift while declared planted
const SELF_CLIP_DEPTH = 0.025;      // metres an arm may sit inside a body volume (solver skin is 1.2 cm)
const LIFT_TOLERANCE = 0.035;        // metres Y above floor while declared planted
const LENGTH_TOLERANCE = 0.002;      // metres bone stretch tolerance
const MAX_STEP_DEG = 55;             // max rotation jump in 1/30s frame (~1650 deg/s)
const LOOP_SEAM_DEG = 18;            // max angle difference between first and last frame of a loop
const LOOP_SEAM_WORLD = 0.02;        // max joint displacement in metres where playback wraps a loop
const HOVER_LO = 0.015;              // hand or knee this far above the floor counts as not touching
const HOVER_HI = 0.13;               // ...and below this, on a supporting limb, it reads as meant to touch
const HOVER_SHOULDER_LOW = 0.8;      // shoulders below this with the forearm pointing down: hands bear weight
const HOVER_SHOULDER_LYING = 0.15;   // shoulders this low: the body lies and its arms rest beside it
const HOVER_PARKED_SPEED = 0.12;     // metres per second; faster than this the limb is travelling
const HOVER_MIN_S = 0.4;             // parked that long, not passing through
const FRAME_DT = 1 / 30;
function wrapDeg(a) {
 let x = ((a + 180) % 360 + 360) % 360 - 180;
 return x === -180 ? 180 : x;
}
function boneMinY(fk, boneName) {
 const pts = CONTACT_POINTS[boneName];
 if (!pts) return fk.worldPos[boneName][1];
 const p = fk.worldPos[boneName];
 const R = fk.worldRot[boneName];
 let minY = Infinity;
 for (let i = 0; i < pts.length; i++) {
 const y = p[1] + R[3] * pts[i][0] + R[4] * pts[i][1] + R[5] * pts[i][2];
 if (y < minY) minY = y;
 }
 return minY;
}
function checkSolvedMove(solved) {
 const { move, frames } = solved;
 const errors = [];
 const warnings = [];
 for (const msg of move.schemaErrors || []) {
 errors.push({ code: 'schema', message: msg });
 }
 let maxStretch = 0;
 let worstFloorY = 0;
 let worstFloorTime = 0;
 const romWorst = new Map();
 let maxStepJump = { deg: 0, bone: null, time: 0 };
 const selfClipWorst = new Map();
 for (let f = 0; f < frames.length; f++) {
 const frame = frames[f];
 const { fk } = frame;
 for (const bone of BONE_NAMES) {
 const parent = BONE_PARENTS[bone];
 if (!parent) continue;
 if (frame.posOffsets && frame.posOffsets[bone]) continue;
 const expected = SEGMENT_LENGTHS[`${parent}->${bone}`];
 const actual = v3Dist(fk.worldPos[parent], fk.worldPos[bone]);
 const diff = Math.abs(actual - expected);
 if (diff > maxStretch) maxStretch = diff;
 }
 const minY = lowestContactY(fk, false);
 if (minY < worstFloorY) {
 worstFloorY = minY;
 worstFloorTime = frame.time;
 }
 for (const bone of BONE_NAMES) {
 if (bone === 'hips') continue;
 const base = baseBoneName(bone);
 const limits = JOINT_LIMITS[base];
 if (!limits) continue;
 const euler = m3ToEulerYZX(fk.localRot[bone]);
 const mirror = isRightBone(bone);
 const primary = mirror ? [euler[0], -euler[1], -euler[2]] : euler;
 const altZ = primary[2] >= 0 ? 180 - primary[2] : -180 - primary[2];
 const alt = [wrapDeg(primary[0] + 180), wrapDeg(primary[1] + 180), altZ];
 const axes = ['x', 'y', 'z'];
 const scoreTriplet = (trip) => {
 let total = 0;
 const violations = [];
 for (let a = 0; a < 3; a++) {
 const ax = axes[a];
 const [lo, hi] = limits[ax];
 const val = trip[a];
 if (val < lo || val > hi) {
 const over = val < lo ? lo - val : val - hi;
 total += over;
 violations.push({ ax, val, lo, hi, over });
 }
 }
 return { total, violations };
 };
 const s1 = scoreTriplet(primary);
 const s2 = scoreTriplet(alt);
 const best = s2.total < s1.total ? s2 : s1;
 for (const v of best.violations) {
 const key = `${bone}.${v.ax}`;
 const prev = romWorst.get(key);
 if (!prev || v.over > prev.over) {
 romWorst.set(key, {
 bone,
 axis: v.ax,
 value: Number(v.val.toFixed(1)),
 limit: [v.lo, v.hi],
 over: Number(v.over.toFixed(1)),
 time: Number(frame.time.toFixed(2)),
 poseLabel: frame.label,
 });
 }
 }
 }
 if (f > 0) {
 const prev = frames[f - 1];
 for (const bone of BONE_NAMES) {
 const dDeg = quatAngleDeg(prev.quats[bone], frame.quats[bone]);
 if (dDeg > maxStepJump.deg) {
 maxStepJump = { deg: dDeg, bone, time: Number(frame.time.toFixed(2)) };
 }
 }
 }
 const vols = bodyVolumes(fk);
 for (const side of ['L', 'R']) {
 const hit = armPenetration(fk, side, { vols });
 if (hit && hit.depth > SELF_CLIP_DEPTH) {
 const k = `arm${side}->${hit.against}`;
 const prev = selfClipWorst.get(k);
 if (!prev || hit.depth > prev.depth) {
 selfClipWorst.set(k, { endBone: `arm${side}`, part: hit.part, target: hit.against, depth: hit.depth, time: Number(frame.time.toFixed(2)) });
 }
 }
 }
 const chestCenter = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.24, 0]));
 const headCenter = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.165, 0.01]));
 for (const endBone of ['footL', 'footR']) {
 const tip = v3Add(fk.worldPos[endBone], m3MulVec(fk.worldRot[endBone], [0, -0.07, 0]));
 for (const [target, center, limit] of [['torso', chestCenter, 0.085], ['head', headCenter, 0.08]]) {
 const d = v3Dist(tip, center);
 if (d >= limit) continue;
 const k = `${endBone}->${target}`;
 const prev = selfClipWorst.get(k);
 if (!prev || limit - d > prev.depth) {
 selfClipWorst.set(k, { endBone, part: 'foot', target, depth: limit - d, time: Number(frame.time.toFixed(2)) });
 }
 }
 }
 }
 if (maxStretch > LENGTH_TOLERANCE) {
 errors.push({
 code: 'bone-stretch',
 message: `Skeleton bone stretched by ${(maxStretch * 100).toFixed(2)} cm (limit ${(LENGTH_TOLERANCE * 100).toFixed(2)} cm)`,
 });
 }
 if (worstFloorY < FLOOR_TOLERANCE) {
 errors.push({
 code: 'floor-penetration',
 message: `Body penetrates floor by ${(-worstFloorY * 100).toFixed(1)} cm at t=${worstFloorTime.toFixed(2)}s`,
 time: Number(worstFloorTime.toFixed(2)),
 depthCm: Number((-worstFloorY * 100).toFixed(1)),
 });
 }
 for (const item of romWorst.values()) {
 const entry = {
 code: 'joint-limit',
 bone: item.bone,
 axis: item.axis,
 value: item.value,
 limit: item.limit,
 time: item.time,
 message: `${item.bone}.${item.axis} reaches ${item.value}° (limit ${item.limit[0]}°..${item.limit[1]}°) at t=${item.time}s (${item.poseLabel})`,
 };
 if (item.over >= 15) {
 errors.push(entry);
 } else {
 warnings.push(entry);
 }
 }
 if (maxStepJump.deg > MAX_STEP_DEG) {
 warnings.push({
 code: 'sudden-jump',
 bone: maxStepJump.bone,
 time: maxStepJump.time,
 message: `${maxStepJump.bone} jumps ${maxStepJump.deg.toFixed(0)}° in one frame at t=${maxStepJump.time}s (add an intermediate pose if crossing 170°)`,
 });
 }
 for (const clip of selfClipWorst.values()) {
 warnings.push({
 code: 'self-collision',
 bone: clip.endBone,
 time: clip.time,
 message: `${clip.endBone} (${clip.part}) passes ${(clip.depth * 100).toFixed(1)} cm into the ${clip.target} at t=${clip.time}s`,
 });
 }
 const contactWindows = new Map();
 const contactMetrics = {};
 for (let f = 0; f < frames.length; f++) {
 const frame = frames[f];
 const declared = frame.declaredContacts || move.contacts || [];
 const declaredSet = new Set(declared);
 for (const bone of ['footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR']) {
 const win = contactWindows.get(bone);
 if (declaredSet.has(bone)) {
 const pos = frame.fk.worldPos[bone];
 const minY = boneMinY(frame.fk, bone);
 if (!win) {
 contactWindows.set(bone, {
 startPos: [pos[0], pos[2]],
 startTime: frame.time,
 maxSlide: 0,
 maxSlideTime: frame.time,
 maxLift: Math.max(0, minY),
 maxLiftTime: frame.time,
 });
 } else {
 const slide = Math.hypot(pos[0] - win.startPos[0], pos[2] - win.startPos[1]);
 if (slide > win.maxSlide) {
 win.maxSlide = slide;
 win.maxSlideTime = frame.time;
 }
 if (minY > win.maxLift) {
 win.maxLift = minY;
 win.maxLiftTime = frame.time;
 }
 }
 } else if (win) {
 recordContactWindow(bone, win, contactMetrics, errors, warnings);
 contactWindows.delete(bone);
 }
 }
 }
 for (const [bone, win] of contactWindows) {
 recordContactWindow(bone, win, contactMetrics, errors, warnings);
 }
 const hoverRuns = new Map();
 const hoverWorst = new Map();
 const closeHover = (bone, run) => {
 if (run.end - run.start + FRAME_DT / 2 < HOVER_MIN_S) return;
 const prev = hoverWorst.get(bone);
 if (!prev || run.maxY > prev.maxY) hoverWorst.set(bone, run);
 };
 const dirY = (fk, a, b) => {
 const pa = fk.worldPos[a];
 const pb = fk.worldPos[b];
 const d = v3Dist(pa, pb);
 return d > 1e-6 ? (pb[1] - pa[1]) / d : 0;
 };
 const supporting = (fk, bone) => {
 const side = bone.endsWith('L') ? 'L' : 'R';
 if (bone.startsWith('knee')) return dirY(fk, `leg${side}`, `knee${side}`) < -0.7;
 const shoulderY = fk.worldPos[`arm${side}`][1];
 if (shoulderY < HOVER_SHOULDER_LYING) return dirY(fk, `arm${side}`, `hand${side}`) < 0.15;
 return shoulderY < HOVER_SHOULDER_LOW && dirY(fk, `elbow${side}`, `hand${side}`) < -0.8;
 };
 for (let f = 0; f < frames.length; f++) {
 const frame = frames[f];
 const prevFrame = frames[Math.max(0, f - 1)];
 const declared = new Set(frame.declaredContacts || move.contacts || []);
 for (const bone of ['handL', 'handR', 'kneeL', 'kneeR']) {
 const y = boneMinY(frame.fk, bone);
 const run = hoverRuns.get(bone);
 const parked = v3Dist(frame.fk.worldPos[bone], prevFrame.fk.worldPos[bone]) / FRAME_DT < HOVER_PARKED_SPEED;
 if (parked && y > HOVER_LO && y < HOVER_HI && !declared.has(bone) && supporting(frame.fk, bone)) {
 if (run) {
 run.end = frame.time;
 if (y > run.maxY) { run.maxY = y; run.maxTime = frame.time; }
 } else {
 hoverRuns.set(bone, { start: frame.time, end: frame.time, maxY: y, maxTime: frame.time });
 }
 } else if (run) {
 closeHover(bone, run);
 hoverRuns.delete(bone);
 }
 }
 }
 for (const [bone, run] of hoverRuns) closeHover(bone, run);
 for (const [bone, run] of hoverWorst) {
 warnings.push({
 code: 'contact-hover',
 bone,
 time: Number(run.maxTime.toFixed(2)),
 message: `${bone} hovers ${(run.maxY * 100).toFixed(1)} cm above the floor for ${(run.end - run.start).toFixed(1)}s from t=${run.start.toFixed(2)}s while placed to bear weight (put it down and declare it in contacts, or lift it clearly)`,
 });
 }
 let loopSeamDeg = 0;
 let loopSeamWorld = 0;
 if (move.loop && frames.length > 2) {
 const first = frames[0];
 const last = frames[frames.length - 1];
 for (const bone of BONE_NAMES) {
 const d = quatAngleDeg(first.quats[bone], last.quats[bone]);
 if (d > loopSeamDeg) loopSeamDeg = d;
 }
 if (loopSeamDeg > LOOP_SEAM_DEG) {
 warnings.push({
 code: 'loop-seam',
 message: `Loop seam differs by ${loopSeamDeg.toFixed(1)}° between start and end`,
 });
 }
 let worstBone = null;
 for (const bone of BONE_NAMES) {
 const d = v3Dist(first.fk.worldPos[bone], last.fk.worldPos[bone]);
 if (d > loopSeamWorld) {
 loopSeamWorld = d;
 worstBone = bone;
 }
 }
 if (loopSeamWorld > LOOP_SEAM_WORLD) {
 warnings.push({
 code: 'loop-seam-world',
 bone: worstBone,
 message: `${worstBone} jumps ${(loopSeamWorld * 100).toFixed(1)} cm where the loop wraps (limit ${(LOOP_SEAM_WORLD * 100).toFixed(0)} cm)`,
 });
 }
 }
 return {
 ok: errors.length === 0,
 moveId: move.id,
 duration: Number(solved.duration.toFixed(2)),
 poseCount: move.poses.length,
 errors,
 warnings,
 metrics: {
 maxBoneStretchCm: Number((maxStretch * 100).toFixed(3)),
 lowestFloorCm: Number((worstFloorY * 100).toFixed(2)),
 maxStepJumpDeg: Number(maxStepJump.deg.toFixed(1)),
 loopSeamDeg: Number(loopSeamDeg.toFixed(1)),
 loopSeamCm: Number((loopSeamWorld * 100).toFixed(1)),
 contacts: contactMetrics,
 },
 };
}
function recordContactWindow(bone, win, metrics, errors, warnings) {
 const prev = metrics[bone] || { maxSlideCm: 0, maxLiftCm: 0 };
 const slideCm = Number((win.maxSlide * 100).toFixed(1));
 const liftCm = Number((win.maxLift * 100).toFixed(1));
 metrics[bone] = {
 maxSlideCm: Math.max(prev.maxSlideCm, slideCm),
 maxLiftCm: Math.max(prev.maxLiftCm, liftCm),
 };
 if (win.maxSlide > SLIDE_TOLERANCE) {
 errors.push({
 code: 'contact-slide',
 bone,
 time: Number(win.maxSlideTime.toFixed(2)),
 slideCm,
 message: `Planted ${bone} slides ${slideCm} cm (limit ${(SLIDE_TOLERANCE * 100).toFixed(1)} cm) at t=${win.maxSlideTime.toFixed(2)}s`,
 });
 }
 if (win.maxLift > LIFT_TOLERANCE) {
 errors.push({
 code: 'contact-lift',
 bone,
 time: Number(win.maxLiftTime.toFixed(2)),
 liftCm,
 message: `Planted ${bone} hovers ${liftCm} cm off the floor (limit ${(LIFT_TOLERANCE * 100).toFixed(1)} cm) at t=${win.maxLiftTime.toFixed(2)}s`,
 });
 }
}

// --- src/looks/primitives.js ---
const LIGHT_DIR = v3Norm([0.36, 0.84, 0.42]);
const WARM_PALETTE = {
 id: 'warm',
 name: 'Warm stone & terracotta',
 mode: 'light',
 summary: 'Current blocky default — warm cream ground, stone neutral body, terracotta focus.',
 bgTop: '#faf8f4',
 bgBottom: '#efeae0',
 outline: '#2b2622',
 innerEdge: 'rgba(43, 38, 34, 0.34)',
 torso: '#9c958a',
 pelvis: '#847d73',
 waist: '#6c655c',
 head: '#aea79c',
 nearSide: '#e5dfd4',
 nearLower: '#ece6dc',
 farSide: '#645e56',
 farLower: '#726b62',
 joint: '#59534c',
 jointFocused: '#943520',
 accentNear: '#e25b38',
 accentNearLower: '#ef7654',
 accentFar: '#ab4027',
 accentFarLower: '#be5339',
 chair: '#d8d0c4',
 grid: 'rgba(43, 38, 34, 0.08)',
 axis: 'rgba(43, 38, 34, 0.14)',
 shadow: 'rgba(38, 32, 26, 0.15)',
 mat: 'rgba(222, 213, 198, 0.58)',
 matBorder: 'rgba(43, 38, 34, 0.16)',
};
const SAGE_PALETTE = {
 id: 'sage',
 name: 'Sage & amber-coral',
 mode: 'light',
 summary: 'Current round default — warm ivory ground, sage-stone body, amber-coral focus.',
 bgTop: '#f8f6f1',
 bgBottom: '#edeae1',
 outline: '#2b332f',
 innerEdge: 'rgba(43, 51, 47, 0.28)',
 torso: '#7c8d83',
 pelvis: '#68786f',
 waist: '#5a6961',
 head: '#91a298',
 nearSide: '#dfe6e0',
 nearLower: '#e8eee9',
 farSide: '#596961',
 farLower: '#66776e',
 joint: '#4e5d56',
 jointFocused: '#96471f',
 accentNear: '#e57a3c',
 accentNearLower: '#f09259',
 accentFar: '#b35624',
 accentFarLower: '#c76935',
 chair: '#cfd8d2',
 grid: 'rgba(43, 51, 47, 0.075)',
 axis: 'rgba(43, 51, 47, 0.14)',
 shadow: 'rgba(32, 42, 37, 0.14)',
 mat: 'rgba(212, 222, 215, 0.56)',
 matBorder: 'rgba(43, 51, 47, 0.15)',
};
const AUBERGINE_PALETTE = {
 id: 'aubergine',
 name: 'Aubergine & raspberry',
 mode: 'dark',
 summary: 'Derived from your portfolio aubergine ground — black-plum ink, eggshell body, electric raspberry focus.',
 bgTop: '#4c1755',
 bgBottom: '#3a0644',
 outline: '#1f0224',
 innerEdge: 'rgba(31, 2, 36, 0.34)',
 torso: '#bca2c8',
 pelvis: '#a083ad',
 waist: '#846692',
 head: '#d6c4de',
 nearSide: '#f0e9d9',
 nearLower: '#fbf8ec',
 farSide: '#8c6b9c',
 farLower: '#9c7cad',
 joint: '#725182',
 jointFocused: '#b53878',
 accentNear: '#ff71bb',
 accentNearLower: '#ff96cd',
 accentFar: '#c94388',
 accentFarLower: '#db579b',
 chair: '#754b84',
 grid: 'rgba(251, 248, 236, 0.09)',
 axis: 'rgba(251, 248, 236, 0.17)',
 shadow: 'rgba(18, 2, 22, 0.44)',
 mat: 'rgba(100, 57, 114, 0.48)',
 matBorder: 'rgba(251, 248, 236, 0.22)',
};
const FOREST_PALETTE = {
 id: 'forest',
 name: 'Pine ink & marigold',
 mode: 'dark',
 summary: 'Deep spruce-black ground, warm birch-ivory body, golden marigold focus.',
 bgTop: '#1d3129',
 bgBottom: '#12211b',
 outline: '#0a1410',
 innerEdge: 'rgba(10, 20, 16, 0.34)',
 torso: '#9cb3a4',
 pelvis: '#829a8b',
 waist: '#698172',
 head: '#b3c8ba',
 nearSide: '#ece7da',
 nearLower: '#f6f2e8',
 farSide: '#6a8475',
 farLower: '#7a9485',
 joint: '#577061',
 jointFocused: '#ab6b14',
 accentNear: '#f2a633',
 accentNearLower: '#ffc159',
 accentFar: '#bf7b1b',
 accentFarLower: '#d48f2b',
 chair: '#426053',
 grid: 'rgba(246, 242, 232, 0.08)',
 axis: 'rgba(246, 242, 232, 0.16)',
 shadow: 'rgba(6, 13, 10, 0.45)',
 mat: 'rgba(60, 87, 75, 0.48)',
 matBorder: 'rgba(246, 242, 232, 0.20)',
};
const INK_PALETTE = {
 id: 'ink',
 name: 'Charcoal & coral-rose',
 mode: 'dark',
 summary: 'Neutral matte-charcoal ground, bone-white near limbs, vivid coral-rose focus.',
 bgTop: '#29272b',
 bgBottom: '#1c1b1e',
 outline: '#100f12',
 innerEdge: 'rgba(16, 15, 18, 0.34)',
 torso: '#a8a4ab',
 pelvis: '#8e8a92',
 waist: '#757179',
 head: '#bfbbc2',
 nearSide: '#ece9e4',
 nearLower: '#f7f5f0',
 farSide: '#706c75',
 farLower: '#807c85',
 joint: '#5d5962',
 jointFocused: '#a83b36',
 accentNear: '#f26b63',
 accentNearLower: '#ff8b84',
 accentFar: '#bf453f',
 accentFarLower: '#d45952',
 chair: '#504d55',
 grid: 'rgba(247, 245, 240, 0.08)',
 axis: 'rgba(247, 245, 240, 0.16)',
 shadow: 'rgba(8, 7, 10, 0.46)',
 mat: 'rgba(73, 70, 77, 0.46)',
 matBorder: 'rgba(247, 245, 240, 0.19)',
};
const GRAPHITE_PALETTE = {
 id: 'graphite',
 name: 'Newsprint & crimson',
 mode: 'light',
 summary: 'Cool neutral newsprint paper, monochrome chalk & graphite body, signal crimson focus.',
 bgTop: '#f5f5f3',
 bgBottom: '#e5e5e1',
 outline: '#18191a',
 innerEdge: 'rgba(24, 25, 26, 0.30)',
 torso: '#939594',
 pelvis: '#797b7a',
 waist: '#636564',
 head: '#a8aaa9',
 nearSide: '#ededeb',
 nearLower: '#f6f6f4',
 farSide: '#595b5a',
 farLower: '#686a69',
 joint: '#4d4f4e',
 jointFocused: '#911932',
 accentNear: '#d92949',
 accentNearLower: '#ed4766',
 accentFar: '#a11c36',
 accentFarLower: '#b82945',
 chair: '#cfd1cf',
 grid: 'rgba(24, 25, 26, 0.075)',
 axis: 'rgba(24, 25, 26, 0.14)',
 shadow: 'rgba(22, 24, 26, 0.14)',
 mat: 'rgba(208, 210, 206, 0.56)',
 matBorder: 'rgba(24, 25, 26, 0.16)',
};
const LINEN_PALETTE = {
 id: 'linen',
 name: 'Botanical mist & emerald',
 mode: 'light',
 summary: 'Soft sage-mist studio paper, eucalyptus-stone neutral figure, botanical emerald focus.',
 bgTop: '#eef3eb',
 bgBottom: '#dce6d8',
 outline: '#1a271f',
 innerEdge: 'rgba(26, 39, 31, 0.30)',
 torso: '#829586',
 pelvis: '#6c7f70',
 waist: '#586a5c',
 head: '#99ab9d',
 nearSide: '#ebf0e8',
 nearLower: '#f4f8f1',
 farSide: '#4d6153',
 farLower: '#5c7162',
 joint: '#44574a',
 jointFocused: '#125c3b',
 accentNear: '#178f5b',
 accentNearLower: '#29a870',
 accentFar: '#106640',
 accentFarLower: '#1b7a50',
 chair: '#c2d0bf',
 grid: 'rgba(26, 39, 31, 0.08)',
 axis: 'rgba(26, 39, 31, 0.15)',
 shadow: 'rgba(20, 34, 25, 0.14)',
 mat: 'rgba(182, 200, 178, 0.52)',
 matBorder: 'rgba(26, 39, 31, 0.16)',
};
const SANDSTONE_PALETTE = {
 id: 'sandstone',
 name: 'Blush chalk & mulberry',
 mode: 'light',
 summary: 'Pale dusty-lilac studio paper, warm plum-taupe neutral figure, rich mulberry focus.',
 bgTop: '#f4ecf0',
 bgBottom: '#e5d7df',
 outline: '#271724',
 innerEdge: 'rgba(39, 23, 36, 0.30)',
 torso: '#978292',
 pelvis: '#7f6b7a',
 waist: '#695665',
 head: '#ac98a7',
 nearSide: '#f2eaef',
 nearLower: '#faf4f8',
 farSide: '#5d4959',
 farLower: '#6d5869',
 joint: '#513f4d',
 jointFocused: '#731850',
 accentNear: '#a82274',
 accentNearLower: '#c43b8f',
 accentFar: '#7d1755',
 accentFarLower: '#942468',
 chair: '#d2c0cc',
 grid: 'rgba(39, 23, 36, 0.08)',
 axis: 'rgba(39, 23, 36, 0.15)',
 shadow: 'rgba(36, 20, 32, 0.14)',
 mat: 'rgba(198, 176, 191, 0.50)',
 matBorder: 'rgba(39, 23, 36, 0.16)',
};
const PALETTES = {
 warm: WARM_PALETTE,
 sage: SAGE_PALETTE,
 aubergine: AUBERGINE_PALETTE,
 forest: FOREST_PALETTE,
 ink: INK_PALETTE,
 graphite: GRAPHITE_PALETTE,
 linen: LINEN_PALETTE,
 sandstone: SANDSTONE_PALETTE,
};
const PALETTE_KEYS = Object.keys(WARM_PALETTE).filter((k) => !['id', 'name', 'mode', 'summary'].includes(k));
const resolvedCache = new WeakMap();
function getPalette(id) {
 if (id && typeof id === 'object') {
 if (resolvedCache.has(id)) return resolvedCache.get(id);
 const base = PALETTES[id.base] || WARM_PALETTE;
 const full = { ...base, id: id.id || `${base.id}-custom`, name: id.name || id.id || `${base.name} (custom)`, summary: '', ...id };
 resolvedCache.set(id, full);
 return full;
 }
 return PALETTES[id] || null;
}
function registerPalette(palette) {
 if (!palette || typeof palette !== 'object' || !palette.id) {
 throw new Error('Palette must be an object with an id');
 }
 const full = getPalette({ ...palette });
 PALETTES[palette.id] = full;
 return full;
}
function listPalettes() {
 return Object.values(PALETTES);
}
function resolvePalette(paletteOrId, fallback = WARM_PALETTE) {
 return getPalette(paletteOrId) || fallback;
}
const BOX_CORNERS = [
 [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
 [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1],
];
const BOX_FACES = [
 { idx: [4, 5, 6, 7], n: [ 0,  0,  1] }, // +Z front
 { idx: [1, 0, 3, 2], n: [ 0,  0, -1] }, // -Z back
 { idx: [5, 1, 2, 6], n: [ 1,  0,  0] }, // +X left
 { idx: [0, 4, 7, 3], n: [-1,  0,  0] }, // -X right
 { idx: [7, 6, 2, 3], n: [ 0,  1,  0] }, // +Y top
 { idx: [0, 1, 5, 4], n: [ 0, -1,  0] }, // -Y bottom
];
function projectMesh(center, rot, verts, faceDefs, camera, baseColor, shadeRange = [0.74, 1.12]) {
 const worldVerts = verts.map((v) => v3Add(center, m3MulVec(rot, v)));
 const projVerts = worldVerts.map((w) => camera.project(w));
 const faces = [];
 let sumDepth = 0;
 for (const f of faceDefs) {
 const wNormal = m3MulVec(rot, f.n);
 const nIdx = f.idx.length;
 let cx = 0, cy = 0, cz = 0;
 for (let i = 0; i < nIdx; i++) {
 const w = worldVerts[f.idx[i]];
 cx += w[0]; cy += w[1]; cz += w[2];
 }
 const faceCenter = [cx / nIdx, cy / nIdx, cz / nIdx];
 const toCam = v3Sub(camera.pos, faceCenter);
 if (v3Dot(wNormal, toCam) <= 0) continue;
 const pts = f.idx.map((i) => projVerts[i]);
 let avgDepth = 0;
 for (const p of pts) avgDepth += p.depth;
 avgDepth /= pts.length;
 sumDepth += avgDepth;
 const ndl = Math.max(0, v3Dot(wNormal, LIGHT_DIR));
 const shade = shadeRange[0] + ndl * (shadeRange[1] - shadeRange[0]);
 faces.push({
 pts,
 depth: avgDepth,
 color: scaleHexColor(baseColor, shade),
 ndl,
 });
 }
 const hull = convexHull2D(projVerts);
 const depth = faces.length > 0 ? sumDepth / faces.length : camera.project(center).depth;
 return { faces, hull, depth, scale: projVerts[0] ? projVerts[0].scale : 100 };
}
function buildBoxMesh(half, { topScaleX = 1, topScaleZ = 1, botScaleX = 1, botScaleZ = 1 } = {}) {
 const verts = BOX_CORNERS.map(([sx, sy, sz]) => {
 const fx = sy > 0 ? topScaleX : botScaleX;
 const fz = sy > 0 ? topScaleZ : botScaleZ;
 return [sx * half[0] * fx, sy * half[1], sz * half[2] * fz];
 });
 return { verts, faces: BOX_FACES };
}
function buildOctagonPrismMesh(radiusA, radiusB, halfLen, axis = 'x') {
 const N = 8;
 const ringPos = [];
 const ringNeg = [];
 for (let i = 0; i < N; i++) {
 const a = ((i + 0.5) / N) * Math.PI * 2;
 const ca = Math.cos(a) * radiusA;
 const sa = Math.sin(a) * radiusB;
 if (axis === 'x') {
 ringPos.push([ halfLen, ca, sa]);
 ringNeg.push([-halfLen, ca, sa]);
 } else if (axis === 'y') {
 ringPos.push([ca,  halfLen, sa]);
 ringNeg.push([ca, -halfLen, sa]);
 } else {
 ringPos.push([ca, sa,  halfLen]);
 ringNeg.push([ca, sa, -halfLen]);
 }
 }
 const verts = [...ringNeg, ...ringPos]; // 0..7 neg, 8..15 pos
 const faces = [];
 for (let i = 0; i < N; i++) {
 const j = (i + 1) % N;
 const a = ((i + 1) / N) * Math.PI * 2;
 const nx = Math.cos(a);
 const ny = Math.sin(a);
 let n;
 if (axis === 'x') n = [0, nx, ny];
 else if (axis === 'y') n = [nx, 0, ny];
 else n = [nx, ny, 0];
 if (axis === 'y') {
 faces.push({ idx: [i, j, N + j, N + i], n });
 } else if (axis === 'x') {
 faces.push({ idx: [i, N + i, N + j, j], n });
 } else {
 faces.push({ idx: [i, j, N + j, N + i], n });
 }
 }
 if (axis === 'x') {
 faces.push({ idx: [0, 1, 2, 3, 4, 5, 6, 7], n: [-1, 0, 0] });
 faces.push({ idx: [15, 14, 13, 12, 11, 10, 9, 8], n: [1, 0, 0] });
 } else if (axis === 'y') {
 faces.push({ idx: [7, 6, 5, 4, 3, 2, 1, 0], n: [0, -1, 0] });
 faces.push({ idx: [8, 9, 10, 11, 12, 13, 14, 15], n: [0, 1, 0] });
 } else {
 faces.push({ idx: [7, 6, 5, 4, 3, 2, 1, 0], n: [0, 0, -1] });
 faces.push({ idx: [8, 9, 10, 11, 12, 13, 14, 15], n: [0, 0, 1] });
 }
 return { verts, faces };
}
function buildSculptedHeadMesh(rx = 0.118, ry = 0.132, rz = 0.124) {
 const N = 8;
 const rings = [
 { y: -ry,        s: 0.56 }, // chin/jaw cap
 { y: -ry * 0.52, s: 0.94 }, // lower cheek ring
 { y:  ry * 0.48, s: 1.00 }, // temple ring
 { y:  ry,        s: 0.62 }, // crown cap
 ];
 const verts = [];
 for (const r of rings) {
 for (let i = 0; i < N; i++) {
 const a = ((i + 0.5) / N) * Math.PI * 2;
 verts.push([Math.cos(a) * rx * r.s, r.y, Math.sin(a) * rz * r.s]);
 }
 }
 const faces = [];
 const ringNormalY = [-0.62, 0.0, 0.58];
 for (let band = 0; band < 3; band++) {
 const r0 = band * N;
 const r1 = (band + 1) * N;
 for (let i = 0; i < N; i++) {
 const j = (i + 1) % N;
 const a = ((i + 1) / N) * Math.PI * 2;
 const n = v3Norm([Math.cos(a), ringNormalY[band], Math.sin(a)]);
 faces.push({ idx: [r0 + i, r0 + j, r1 + j, r1 + i], n });
 }
 }
 faces.push({ idx: [7, 6, 5, 4, 3, 2, 1, 0], n: [0, -1, 0] });
 faces.push({ idx: [24, 25, 26, 27, 28, 29, 30, 31], n: [0, 1, 0] });
 return { verts, faces };
}
function buildBoxFaces(center, rot, halfSize, camera, baseColor, shadeRange = [0.76, 1.08]) {
 const mesh = buildBoxMesh(halfSize);
 return projectMesh(center, rot, mesh.verts, mesh.faces, camera, baseColor, shadeRange).faces;
}
function drawFloorAndShadows(ctx, fk, camera, opts = {}) {
 const {
 gridColor = 'rgba(20, 28, 40, 0.08)',
 axisColor = 'rgba(20, 28, 40, 0.14)',
 shadowColor = 'rgba(18, 24, 36, 0.12)',
 matColor = null,
 matBorder = null,
 } = opts;
 const cx = fk.worldPos.hips[0];
 const cz = fk.worldPos.hips[2];
 if (matColor) {
 const corners = [
 [cx - 0.56, 0.001, cz - 0.96],
 [cx + 0.56, 0.001, cz - 0.96],
 [cx + 0.56, 0.001, cz + 0.96],
 [cx - 0.56, 0.001, cz + 0.96],
 ].map((p) => camera.project(p));
 ctx.save();
 ctx.beginPath();
 ctx.moveTo(corners[0].x, corners[0].y);
 for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
 ctx.closePath();
 ctx.fillStyle = matColor;
 ctx.fill();
 if (matBorder) {
 ctx.strokeStyle = matBorder;
 ctx.lineWidth = 1.25;
 ctx.stroke();
 }
 ctx.restore();
 }
 const step = 0.34;
 const halfCount = 3;
 const gx0 = Math.round(cx / step) * step;
 const gz0 = Math.round(cz / step) * step;
 const span = halfCount * step;
 ctx.save();
 ctx.lineWidth = 1;
 for (let i = -halfCount; i <= halfCount; i++) {
 const x = gx0 + i * step;
 const p1 = camera.project([x, 0, gz0 - span]);
 const p2 = camera.project([x, 0, gz0 + span]);
 ctx.strokeStyle = i === 0 ? axisColor : gridColor;
 ctx.beginPath();
 ctx.moveTo(p1.x, p1.y);
 ctx.lineTo(p2.x, p2.y);
 ctx.stroke();
 const z = gz0 + i * step;
 const q1 = camera.project([gx0 - span, 0, z]);
 const q2 = camera.project([gx0 + span, 0, z]);
 ctx.strokeStyle = i === 0 ? axisColor : gridColor;
 ctx.beginPath();
 ctx.moveTo(q1.x, q1.y);
 ctx.lineTo(q2.x, q2.y);
 ctx.stroke();
 }
 const shadowBones = [
 { bone: 'footL', r: 0.14, maxH: 0.55 },
 { bone: 'footR', r: 0.14, maxH: 0.55 },
 { bone: 'kneeL', r: 0.11, maxH: 0.25 },
 { bone: 'kneeR', r: 0.11, maxH: 0.25 },
 { bone: 'handL', r: 0.10, maxH: 0.30 },
 { bone: 'handR', r: 0.10, maxH: 0.30 },
 { bone: 'hips',  r: 0.24, maxH: 0.50 },
 { bone: 'spine', r: 0.22, maxH: 0.45 },
 ];
 for (const sb of shadowBones) {
 const wp = fk.worldPos[sb.bone];
 if (wp[1] > sb.maxH) continue;
 const alpha = Math.max(0, 1 - wp[1] / sb.maxH);
 const p0 = camera.project([wp[0], 0, wp[2]]);
 const pX = camera.project([wp[0] + sb.r, 0, wp[2]]);
 const pZ = camera.project([wp[0], 0, wp[2] + sb.r]);
 const rx = Math.max(5, Math.hypot(pX.x - p0.x, pX.y - p0.y));
 const ry = Math.max(3, Math.min(rx * 0.52, Math.hypot(pZ.x - p0.x, pZ.y - p0.y) + 2));
 ctx.globalAlpha = alpha;
 ctx.fillStyle = shadowColor;
 ctx.beginPath();
 ctx.ellipse(p0.x, p0.y, rx, ry, 0, 0, Math.PI * 2);
 ctx.fill();
 }
 ctx.restore();
}
function buildChairPrimitives(camera, color = '#d8d0c4', outline = '#2b2622') {
 const id = [1, 0, 0, 0, 1, 0, 0, 0, 1];
 const parts = [
 { c: [0, SEAT_HEIGHT - 0.02, -0.10], h: [0.25, 0.022, 0.23] },
 { c: [0, SEAT_HEIGHT + 0.25, -0.32], h: [0.24, 0.24, 0.02] },
 { c: [-0.21, (SEAT_HEIGHT - 0.04) * 0.5, -0.29], h: [0.019, (SEAT_HEIGHT - 0.04) * 0.5, 0.019] },
 { c: [ 0.21, (SEAT_HEIGHT - 0.04) * 0.5, -0.29], h: [0.019, (SEAT_HEIGHT - 0.04) * 0.5, 0.019] },
 { c: [-0.21, (SEAT_HEIGHT - 0.04) * 0.5,  0.08], h: [0.019, (SEAT_HEIGHT - 0.04) * 0.5, 0.019] },
 { c: [ 0.21, (SEAT_HEIGHT - 0.04) * 0.5,  0.08], h: [0.019, (SEAT_HEIGHT - 0.04) * 0.5, 0.019] },
 ];
 return parts.map((p) => {
 const faces = buildBoxFaces(p.c, id, p.h, camera, color, [0.85, 1.04]);
 const depth = camera.project(p.c).depth + 0.05;
 return {
 depth,
 draw(ctx) {
 ctx.save();
 ctx.lineJoin = 'round';
 ctx.lineWidth = 1.5;
 ctx.strokeStyle = outline;
 for (const f of faces) {
 ctx.beginPath();
 ctx.moveTo(f.pts[0].x, f.pts[0].y);
 for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i].x, f.pts[i].y);
 ctx.closePath();
 ctx.fillStyle = f.color;
 ctx.fill();
 ctx.stroke();
 }
 ctx.restore();
 },
 };
 });
}
function convexHull2D(points) {
 if (points.length <= 3) return points;
 const pts = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
 const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
 const lower = [];
 for (const p of pts) {
 while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
 lower.pop();
 }
 lower.push(p);
 }
 const upper = [];
 for (let i = pts.length - 1; i >= 0; i--) {
 const p = pts[i];
 while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
 upper.pop();
 }
 upper.push(p);
 }
 upper.pop();
 lower.pop();
 return lower.concat(upper);
}
function tracePoly(ctx, pts) {
 if (pts.length < 3) return;
 ctx.beginPath();
 ctx.moveTo(pts[0].x, pts[0].y);
 for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
 ctx.closePath();
}
function traceRoundedPoly(ctx, pts, r) {
 const n = pts.length;
 if (n < 3) return;
 ctx.beginPath();
 for (let i = 0; i < n; i++) {
 const prev = pts[(i - 1 + n) % n];
 const curr = pts[i];
 const next = pts[(i + 1) % n];
 const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
 const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
 const rr = Math.min(r, d1 * 0.42, d2 * 0.42);
 const ax = curr.x - ((curr.x - prev.x) / Math.max(1e-6, d1)) * rr;
 const ay = curr.y - ((curr.y - prev.y) / Math.max(1e-6, d1)) * rr;
 const bx = curr.x + ((next.x - curr.x) / Math.max(1e-6, d2)) * rr;
 const by = curr.y + ((next.y - curr.y) / Math.max(1e-6, d2)) * rr;
 if (i === 0) ctx.moveTo(ax, ay);
 else ctx.lineTo(ax, ay);
 ctx.quadraticCurveTo(curr.x, curr.y, bx, by);
 }
 ctx.closePath();
}
function scaleHexColor(hex, factor) {
 const clean = hex.replace('#', '');
 const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
 const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
 const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
 return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
function lerpHexColor(hexA, hexB, t) {
 if (t <= 0.001) return hexA;
 if (t >= 0.999) return hexB;
 const a = hexA.replace('#', '');
 const b = hexB.replace('#', '');
 const r = Math.round(parseInt(a.slice(0, 2), 16) * (1 - t) + parseInt(b.slice(0, 2), 16) * t);
 const g = Math.round(parseInt(a.slice(2, 4), 16) * (1 - t) + parseInt(b.slice(2, 4), 16) * t);
 const bl = Math.round(parseInt(a.slice(4, 6), 16) * (1 - t) + parseInt(b.slice(4, 6), 16) * t);
 return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}
function boneFocusWeight(bone, state) {
 const fw = state.frame && state.frame.focusWeights;
 if (fw) return fw[bone] || 0;
 return isBoneFocused(bone, state.focus) ? 1 : 0;
}
function isBoneFocused(bone, focusList) {
 if (!focusList || focusList.length === 0) return false;
 for (const f of focusList) {
 if (f === bone) return true;
 if (f === 'armL' && (bone === 'armL' || bone === 'elbowL' || bone === 'handL')) return true;
 if (f === 'armR' && (bone === 'armR' || bone === 'elbowR' || bone === 'handR')) return true;
 if (f === 'legL' && (bone === 'legL' || bone === 'kneeL' || bone === 'footL')) return true;
 if (f === 'legR' && (bone === 'legR' || bone === 'kneeR' || bone === 'footR')) return true;
 if (f === 'arms' && (bone.startsWith('arm') || bone.startsWith('elbow') || bone.startsWith('hand'))) return true;
 if (f === 'legs' && (bone.startsWith('leg') || bone.startsWith('knee') || bone.startsWith('foot'))) return true;
 if (f === 'torso' && (bone === 'hips' || bone === 'spine')) return true;
 }
 return false;
}
function visualHipOffset(fk, side) {
 const sx = side === 'L' ? 0.022 : -0.022;
 return m3MulVec(fk.worldRot.hips, [sx, 0, 0]);
}
function visualShoulderOffset(fk, side) {
 const sx = side === 'L' ? 0.015 : -0.015;
 return m3MulVec(fk.worldRot.spine, [sx, 0, 0]);
}

// --- src/looks/faces.js ---
const DEFAULT_FACE = 'smiley';
function smiley(c, { onFace, headR, palette }) {
 c.fillStyle = palette.outline;
 c.strokeStyle = palette.outline;
 for (const e of [onFace(-0.042, 0.022), onFace(0.042, 0.022)]) {
 c.beginPath();
 c.arc(e.x, e.y, Math.max(1.2, headR * 0.085), 0, Math.PI * 2);
 c.fill();
 }
 c.beginPath();
 for (let i = 0; i <= 8; i++) {
 const a = Math.PI * (0.18 + 0.64 * (i / 8));
 const pt = onFace(-Math.cos(a) * 0.052, -0.012 - Math.sin(a) * 0.03);
 if (i) c.lineTo(pt.x, pt.y);
 else c.moveTo(pt.x, pt.y);
 }
 c.lineWidth = Math.max(1, headR * 0.075);
 c.lineCap = 'round';
 c.lineJoin = 'round';
 c.stroke();
}
function dot(c, { onFace, headR, palette, outlinePx }) {
 const p = onFace(0, -0.012);
 c.beginPath();
 c.arc(p.x, p.y, Math.max(2.5, headR * 0.2), 0, Math.PI * 2);
 c.fillStyle = palette.head;
 c.fill();
 c.lineWidth = outlinePx * 0.85;
 c.strokeStyle = palette.outline;
 c.stroke();
}
const FACE_REGISTRY = new Map([
 ['smiley', smiley],
 ['dot', dot],
 ['none', null],
]);
function registerFace(id, draw) {
 if (!id || (draw !== null && typeof draw !== 'function')) throw new Error('Face must be registerFace(id, fn) or registerFace(id, null)');
 FACE_REGISTRY.set(id, draw);
 return draw;
}
function getFace(idOrFn) {
 if (typeof idOrFn === 'function') return idOrFn;
 if (idOrFn === null || idOrFn === undefined) return FACE_REGISTRY.get(DEFAULT_FACE);
 return FACE_REGISTRY.has(idOrFn) ? FACE_REGISTRY.get(idOrFn) : FACE_REGISTRY.get(DEFAULT_FACE);
}
function listFaces() {
 return [...FACE_REGISTRY.keys()];
}

// --- src/looks/blocky.js ---
const BLOCKY_HEAD_MESH = buildSculptedHeadMesh(0.124, 0.138, 0.128);
const BLOCKY_ELBOW_DRUM = buildOctagonPrismMesh(0.050, 0.050, 0.051, 'x');
const BLOCKY_KNEE_DRUM = buildOctagonPrismMesh(0.062, 0.062, 0.062, 'x');
const BLOCKY_SHOULDER_DRUM = buildOctagonPrismMesh(0.054, 0.054, 0.053, 'x');
const BLOCKY_HIP_DRUM = buildOctagonPrismMesh(0.065, 0.065, 0.061, 'x');
const BLOCKY_CHEST_MESH = buildBoxMesh([0.208, 0.196, 0.105], { topScaleX: 1.05, topScaleZ: 1.02, botScaleX: 0.78, botScaleZ: 0.88 });
const BLOCKY_PELVIS_MESH = buildBoxMesh([0.176, 0.096, 0.096], { topScaleX: 0.94, botScaleX: 1.02 });
const BLOCKY_WAIST_MESH = buildOctagonPrismMesh(0.148, 0.088, 0.056, 'y');
function blockyPushMesh(list, center, rot, mesh, camera, color, palette, outlinePx, opts = {}) {
 const { depthBias = 0, innerEdgeAlpha = 1 } = opts;
 const proj = projectMesh(center, rot, mesh.verts, mesh.faces, camera, color, [0.75, 1.12]);
 if (proj.faces.length === 0) return;
 list.push({
 depth: proj.depth + depthBias,
 draw(c) {
 proj.faces.sort((a, b) => b.depth - a.depth);
 c.save();
 c.lineJoin = 'round';
 tracePoly(c, proj.hull);
 c.lineWidth = outlinePx * 2.05;
 c.strokeStyle = palette.outline;
 c.stroke();
 c.lineWidth = Math.max(0.75, outlinePx * 0.50);
 c.strokeStyle = palette.innerEdge;
 for (const f of proj.faces) {
 tracePoly(c, f.pts);
 c.fillStyle = f.color;
 c.fill();
 if (innerEdgeAlpha > 0) {
 c.save();
 c.globalAlpha = innerEdgeAlpha;
 c.stroke();
 c.restore();
 }
 }
 c.restore();
 },
 });
}
const blockyLook = {
 id: 'blocky',
 name: 'Blocky',
 summary: 'Sculpted architectural 3D solids with directional facet shading, articulated joint drums, and swappable colour palettes.',
 palette: WARM_PALETTE,
 render(ctx, state) {
 const { fk, camera, width, height, seated, move, palette: paletteName } = state;
 const P = resolvePalette(paletteName, WARM_PALETTE);
 const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
 grad.addColorStop(0, P.bgTop);
 grad.addColorStop(1, P.bgBottom);
 ctx.fillStyle = grad;
 ctx.fillRect(0, 0, width, height);
 const isFloor = !seated && ((move && move.view === 'floor') || (!move?.explicitView && camera && camera.view === 'floor'));
 drawFloorAndShadows(ctx, fk, camera, {
 gridColor: P.grid,
 axisColor: P.axis,
 shadowColor: P.shadow,
 matColor: isFloor ? P.mat : null,
 matBorder: isFloor ? P.matBorder : null,
 });
 const outlinePx = Math.max(1.5, Math.min(2.15, width * 0.0056));
 const drawables = [];
 if (seated) {
 drawables.push(...buildChairPrimitives(camera, P.chair, P.outline));
 }
 const segColor = (side, bone, isLower) => {
 const w = boneFocusWeight(bone, state);
 const neutral = side === 'L'
 ? (isLower ? P.nearLower : P.nearSide)
 : (isLower ? P.farLower : P.farSide);
 const accent = side === 'L'
 ? (isLower ? P.accentNearLower : P.accentNear)
 : (isLower ? P.accentFarLower : P.accentFar);
 return lerpHexColor(neutral, accent, w);
 };
 const pelvisFill = lerpHexColor(P.pelvis, P.accentNear, boneFocusWeight('hips', state));
 const chestFill = lerpHexColor(P.torso, P.accentNear, boneFocusWeight('spine', state));
 const waistFill = lerpHexColor(P.waist, P.jointFocused, boneFocusWeight('spine', state));
 const headFill = lerpHexColor(P.head, P.accentNear, boneFocusWeight('neck', state));
 const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.0, 0]));
 const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.215, 0]));
 blockyPushMesh(drawables, pelvisC, fk.worldRot.hips, BLOCKY_PELVIS_MESH, camera, pelvisFill, P, outlinePx);
 blockyPushMesh(drawables, fk.worldPos.spine, fk.worldRot.spine, BLOCKY_WAIST_MESH, camera, waistFill, P, outlinePx, { depthBias: 0.012, innerEdgeAlpha: 0.4 });
 blockyPushMesh(drawables, chestC, fk.worldRot.spine, BLOCKY_CHEST_MESH, camera, chestFill, P, outlinePx);
 const neckMesh = buildOctagonPrismMesh(0.050, 0.050, 0.048, 'y');
 const neckC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.036, 0]));
 const headC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.188, 0.008]));
 blockyPushMesh(drawables, neckC, fk.worldRot.neck, neckMesh, camera, P.waist, P, outlinePx, { depthBias: 0.006, innerEdgeAlpha: 0.35 });
 blockyPushMesh(drawables, headC, fk.worldRot.neck, BLOCKY_HEAD_MESH, camera, headFill, P, outlinePx, { depthBias: -0.012, innerEdgeAlpha: 0.32 });
 const upperArmMesh = buildBoxMesh([0.051, 0.130, 0.051], { topScaleX: 1.04, topScaleZ: 1.04, botScaleX: 0.96, botScaleZ: 0.96 });
 const forearmMesh = buildBoxMesh([0.048, 0.114, 0.048], { topScaleX: 1.02, topScaleZ: 1.02, botScaleX: 0.95, botScaleZ: 0.95 });
 const handMesh = buildBoxMesh([0.053, 0.062, 0.032], { topScaleX: 0.94, botScaleX: 1.06 });
 for (const side of ['L', 'R']) {
 const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
 const off = visualShoulderOffset(fk, side);
 const pU = v3Add(fk.worldPos[u], off);
 const pM = v3Add(fk.worldPos[m], off);
 const pE = v3Add(fk.worldPos[e], off);
 const upperC = v3Lerp(pU, pM, 0.5);
 const lowerC = v3Lerp(pM, pE, 0.5);
 const handC = v3Add(pE, m3MulVec(fk.worldRot[e], [0, -0.062, 0.012]));
 const colU = segColor(side, u, false);
 const colL = segColor(side, u, true);
 const colJ = scaleHexColor(colU, 0.80);
 blockyPushMesh(drawables, pU, fk.worldRot[u], BLOCKY_SHOULDER_DRUM, camera, colJ, P, outlinePx, { depthBias: 0.006, innerEdgeAlpha: 0.35 });
 blockyPushMesh(drawables, upperC, fk.worldRot[u], upperArmMesh, camera, colU, P, outlinePx);
 blockyPushMesh(drawables, pM, fk.worldRot[m], BLOCKY_ELBOW_DRUM, camera, colJ, P, outlinePx, { depthBias: -0.003, innerEdgeAlpha: 0.35 });
 blockyPushMesh(drawables, lowerC, fk.worldRot[m], forearmMesh, camera, colL, P, outlinePx);
 blockyPushMesh(drawables, handC, fk.worldRot[e], handMesh, camera, colL, P, outlinePx);
 }
 const thighMesh = buildBoxMesh([0.064, 0.192, 0.066], { topScaleX: 1.05, topScaleZ: 1.04, botScaleX: 0.96, botScaleZ: 0.96 });
 const shinMesh = buildBoxMesh([0.058, 0.184, 0.060], { topScaleX: 1.02, topScaleZ: 1.02, botScaleX: 0.93, botScaleZ: 0.93 });
 const footMesh = buildBoxMesh([0.062, 0.041, 0.116], { topScaleX: 0.90, topScaleZ: 0.86, botScaleX: 1.04, botScaleZ: 1.04 });
 for (const side of ['L', 'R']) {
 const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
 const off = visualHipOffset(fk, side);
 const pU = v3Add(fk.worldPos[u], off);
 const pM = v3Add(fk.worldPos[m], off);
 const pE = v3Add(fk.worldPos[e], off);
 const thighC = v3Lerp(pU, pM, 0.5);
 const shinC = v3Lerp(pM, pE, 0.5);
 const footC = v3Add(pE, m3MulVec(fk.worldRot[e], [0, -0.040, 0.056]));
 const colU = segColor(side, u, false);
 const colL = segColor(side, u, true);
 const colJ = scaleHexColor(colU, 0.80);
 blockyPushMesh(drawables, pU, fk.worldRot[u], BLOCKY_HIP_DRUM, camera, colJ, P, outlinePx, { depthBias: 0.008, innerEdgeAlpha: 0.35 });
 blockyPushMesh(drawables, thighC, fk.worldRot[u], thighMesh, camera, colU, P, outlinePx);
 blockyPushMesh(drawables, pM, fk.worldRot[m], BLOCKY_KNEE_DRUM, camera, colJ, P, outlinePx, { depthBias: -0.004, innerEdgeAlpha: 0.35 });
 blockyPushMesh(drawables, shinC, fk.worldRot[m], shinMesh, camera, colL, P, outlinePx);
 blockyPushMesh(drawables, footC, fk.worldRot[e], footMesh, camera, colL, P, outlinePx);
 }
 drawables.sort((a, b) => b.depth - a.depth);
 for (const item of drawables) {
 item.draw(ctx);
 }
 },
};

// --- src/looks/round.js ---
const ROUND_CHEST_MESH = buildBoxMesh([0.206, 0.202, 0.098], { topScaleX: 1.07, topScaleZ: 1.02, botScaleX: 0.78, botScaleZ: 0.88 });
const ROUND_PELVIS_MESH = buildBoxMesh([0.160, 0.092, 0.090], { topScaleX: 0.92, botScaleX: 1.02 });
const ROUND_HAND_MESH = buildBoxMesh([0.053, 0.058, 0.032], { topScaleX: 0.92, botScaleX: 1.06 });
const ROUND_FOOT_MESH = buildBoxMesh([0.060, 0.039, 0.114], { topScaleX: 0.88, topScaleZ: 0.86, botScaleX: 1.05, botScaleZ: 1.04 });
function roundProjectMeshHull(center, rot, mesh, camera) {
 const pts = mesh.verts.map((v) => camera.project(v3Add(center, m3MulVec(rot, v))));
 let depth = 0;
 for (const p of pts) depth += p.depth;
 return { hull: convexHull2D(pts), depth: depth / pts.length, scale: pts[0].scale };
}
function roundCylindricalGrad(ctx, a, b, radiusPx, baseColor) {
 const dx = b.x - a.x;
 const dy = b.y - a.y;
 const len = Math.hypot(dx, dy);
 const nx = len > 1e-3 ? -dy / len : 0;
 const ny = len > 1e-3 ? dx / len : -1;
 const mx = (a.x + b.x) * 0.5;
 const my = (a.y + b.y) * 0.5;
 const grad = ctx.createLinearGradient(
 mx - nx * radiusPx, my - ny * radiusPx,
 mx + nx * radiusPx, my + ny * radiusPx
 );
 grad.addColorStop(0, scaleHexColor(baseColor, 1.10));
 grad.addColorStop(0.55, baseColor);
 grad.addColorStop(1, scaleHexColor(baseColor, 0.86));
 return grad;
}
function roundStrokeSegment(ctx, a, b, width, style, cap = 'round') {
 ctx.beginPath();
 ctx.moveTo(a.x, a.y);
 ctx.lineTo(b.x, b.y);
 ctx.lineCap = cap;
 ctx.lineJoin = 'round';
 ctx.lineWidth = Math.max(2, width);
 ctx.strokeStyle = style;
 ctx.stroke();
}
function roundDrawShadedHull(ctx, hull, cornerR, baseColor, outlineColor, outlinePx) {
 let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
 for (const p of hull) {
 if (p.x < minX) minX = p.x;
 if (p.y < minY) minY = p.y;
 if (p.x > maxX) maxX = p.x;
 if (p.y > maxY) maxY = p.y;
 }
 const grad = ctx.createLinearGradient(minX, minY, maxX, maxY);
 grad.addColorStop(0, scaleHexColor(baseColor, 1.09));
 grad.addColorStop(0.6, baseColor);
 grad.addColorStop(1, scaleHexColor(baseColor, 0.87));
 ctx.save();
 ctx.lineJoin = 'round';
 traceRoundedPoly(ctx, hull, cornerR);
 ctx.fillStyle = grad;
 ctx.fill();
 ctx.lineWidth = outlinePx;
 ctx.strokeStyle = outlineColor;
 ctx.stroke();
 ctx.restore();
}
function roundDrawLimbChain(ctx, pU, pM, pE, endHull, endCornerR, rUpper, rLower, colU, colL, bendDeg, P, outlinePx) {
 ctx.save();
 roundStrokeSegment(ctx, pU, pM, rUpper * 2 + outlinePx * 2, P.outline);
 roundStrokeSegment(ctx, pM, pE, rLower * 2 + outlinePx * 2, P.outline);
 ctx.lineJoin = 'round';
 ctx.lineWidth = outlinePx * 2;
 ctx.strokeStyle = P.outline;
 traceRoundedPoly(ctx, endHull, endCornerR);
 ctx.stroke();
 const upperFirst = pU.depth >= pE.depth;
 const drawUpper = () => {
 const g = roundCylindricalGrad(ctx, pU, pM, rUpper, colU);
 roundStrokeSegment(ctx, pU, pM, rUpper * 2, g);
 };
 const drawLower = () => {
 if (bendDeg > 20) {
 const creaseAlpha = Math.min(0.62, (bendDeg - 20) / 70);
 ctx.save();
 ctx.globalAlpha = creaseAlpha;
 roundStrokeSegment(ctx, pM, pE, rLower * 2 + outlinePx * 1.5, P.outline);
 ctx.restore();
 }
 const g = roundCylindricalGrad(ctx, pM, pE, rLower, colL);
 roundStrokeSegment(ctx, pM, pE, rLower * 2, g);
 };
 if (upperFirst) {
 drawUpper();
 drawLower();
 } else {
 drawLower();
 if (bendDeg > 20) {
 const creaseAlpha = Math.min(0.62, (bendDeg - 20) / 70);
 ctx.save();
 ctx.globalAlpha = creaseAlpha;
 roundStrokeSegment(ctx, pU, pM, rUpper * 2 + outlinePx * 1.5, P.outline);
 ctx.restore();
 }
 drawUpper();
 }
 let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
 for (const p of endHull) {
 if (p.x < minX) minX = p.x;
 if (p.y < minY) minY = p.y;
 if (p.x > maxX) maxX = p.x;
 if (p.y > maxY) maxY = p.y;
 }
 const eg = ctx.createLinearGradient(minX, minY, maxX, maxY);
 eg.addColorStop(0, scaleHexColor(colL, 1.08));
 eg.addColorStop(1, scaleHexColor(colL, 0.88));
 traceRoundedPoly(ctx, endHull, endCornerR);
 ctx.fillStyle = eg;
 ctx.fill();
 ctx.restore();
}
const roundLook = {
 id: 'round',
 name: 'Round',
 summary: 'Softly shaded sculptural forms with a structured shoulder line, clean joint articulation, and swappable colour palettes.',
 palette: SAGE_PALETTE,
 render(ctx, state) {
 const { fk, camera, width, height, seated, move, palette: paletteName } = state;
 const P = resolvePalette(paletteName, SAGE_PALETTE);
 const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
 grad.addColorStop(0, P.bgTop);
 grad.addColorStop(1, P.bgBottom);
 ctx.fillStyle = grad;
 ctx.fillRect(0, 0, width, height);
 const isFloor = !seated && ((move && move.view === 'floor') || (!move?.explicitView && camera && camera.view === 'floor'));
 drawFloorAndShadows(ctx, fk, camera, {
 gridColor: P.grid,
 axisColor: P.axis,
 shadowColor: P.shadow,
 matColor: isFloor ? P.mat : null,
 matBorder: isFloor ? P.matBorder : null,
 });
 const outlinePx = Math.max(1.6, Math.min(2.25, width * 0.0060));
 const drawables = [];
 if (seated) {
 drawables.push(...buildChairPrimitives(camera, P.chair, P.outline));
 }
 const segColor = (side, bone, isLower) => {
 const w = boneFocusWeight(bone, state);
 const neutral = side === 'L'
 ? (isLower ? P.nearLower : P.nearSide)
 : (isLower ? P.farLower : P.farSide);
 const accent = side === 'L'
 ? (isLower ? P.accentNearLower : P.accentNear)
 : (isLower ? P.accentFarLower : P.accentFar);
 return lerpHexColor(neutral, accent, w);
 };
 const pelvisFill = lerpHexColor(P.pelvis, P.accentNear, boneFocusWeight('hips', state));
 const chestFill = lerpHexColor(P.torso, P.accentNear, boneFocusWeight('spine', state));
 const headFill = lerpHexColor(P.head, P.accentNear, boneFocusWeight('neck', state));
 const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.015, 0]));
 const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.215, 0]));
 const pelvisHull = roundProjectMeshHull(pelvisC, fk.worldRot.hips, ROUND_PELVIS_MESH, camera);
 const chestHull = roundProjectMeshHull(chestC, fk.worldRot.spine, ROUND_CHEST_MESH, camera);
 drawables.push({
 depth: (pelvisHull.depth + chestHull.depth) * 0.5,
 draw(c) {
 const rPelv = Math.max(5, pelvisHull.scale * 0.044);
 const rChest = Math.max(6, chestHull.scale * 0.052);
 c.save();
 c.lineJoin = 'round';
 c.lineWidth = outlinePx * 2;
 c.strokeStyle = P.outline;
 traceRoundedPoly(c, pelvisHull.hull, rPelv); c.stroke();
 traceRoundedPoly(c, chestHull.hull, rChest); c.stroke();
 roundDrawShadedHull(c, pelvisHull.hull, rPelv, pelvisFill, 'rgba(0,0,0,0)', 0);
 roundDrawShadedHull(c, chestHull.hull, rChest, chestFill, P.innerEdge, Math.max(0.9, outlinePx * 0.55));
 c.restore();
 },
 });
 const headWorld = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.186, 0.01]));
 const neckBase = camera.project(fk.worldPos.neck);
 const headProj = camera.project(headWorld);
 const headR = Math.max(9, headProj.scale * 0.132);
 const HEAD_R = 0.132;
 const onFace = (x, y) => {
 const z = Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - y * y));
 return camera.project(v3Add(headWorld, m3MulVec(fk.worldRot.neck, [x, y, z])));
 };
 const facing = v3Dot(m3MulVec(fk.worldRot.neck, [0, 0, 1]), v3Norm(v3Sub(camera.pos, headWorld)));
 const faceAlpha = Math.max(0, Math.min(1, (facing - 0.05) / 0.3));
 const faceFn = getFace(state.face);
 const drawFace = (c) => {
 if (!faceFn || faceAlpha <= 0) return;
 c.save();
 c.globalAlpha = faceAlpha;
 faceFn(c, { onFace, headR, alpha: faceAlpha, palette: { ...P, head: headFill }, outlinePx });
 c.restore();
 };
 drawables.push({
 depth: headProj.depth - 0.015,
 draw(c) {
 roundStrokeSegment(c, neckBase, headProj, headR * 0.58 + outlinePx * 2, P.outline);
 roundStrokeSegment(c, neckBase, headProj, headR * 0.58, P.pelvis);
 c.save();
 const hg = c.createRadialGradient(
 headProj.x - headR * 0.32, headProj.y - headR * 0.34, headR * 0.12,
 headProj.x, headProj.y, headR
 );
 hg.addColorStop(0, scaleHexColor(headFill, 1.13));
 hg.addColorStop(0.65, headFill);
 hg.addColorStop(1, scaleHexColor(headFill, 0.84));
 c.beginPath();
 c.arc(headProj.x, headProj.y, headR, 0, Math.PI * 2);
 c.fillStyle = hg;
 c.fill();
 c.lineWidth = outlinePx;
 c.strokeStyle = P.outline;
 c.stroke();
 drawFace(c);
 c.restore();
 },
 });
 for (const side of ['L', 'R']) {
 const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
 const off = visualShoulderOffset(fk, side);
 const wU = v3Add(fk.worldPos[u], off);
 const wM = v3Add(fk.worldPos[m], off);
 const wE = v3Add(fk.worldPos[e], off);
 const pU = camera.project(wU);
 const pM = camera.project(wM);
 const pE = camera.project(wE);
 const handC = v3Add(wE, m3MulVec(fk.worldRot[e], [0, -0.058, 0.012]));
 const handHull = roundProjectMeshHull(handC, fk.worldRot[e], ROUND_HAND_MESH, camera);
 const bendDeg = Math.abs(m3ToEulerYZX(fk.localRot[m])[0]);
 const colU = segColor(side, u, false);
 const colL = segColor(side, u, true);
 const rUpper = Math.max(5, ((pU.scale + pM.scale) * 0.5) * 0.052);
 const rLower = Math.max(4.5, ((pM.scale + pE.scale) * 0.5) * 0.048);
 const depth = pU.depth * 0.28 + pM.depth * 0.42 + pE.depth * 0.30;
 drawables.push({
 depth,
 draw(c) {
 roundDrawLimbChain(
 c, pU, pM, pE, handHull.hull, Math.max(4, handHull.scale * 0.024),
 rUpper, rLower, colU, colL, bendDeg, P, outlinePx
 );
 },
 });
 }
 for (const side of ['L', 'R']) {
 const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
 const off = visualHipOffset(fk, side);
 const wU = v3Add(fk.worldPos[u], off);
 const wM = v3Add(fk.worldPos[m], off);
 const wE = v3Add(fk.worldPos[e], off);
 const pU = camera.project(wU);
 const pM = camera.project(wM);
 const pE = camera.project(wE);
 const footC = v3Add(wE, m3MulVec(fk.worldRot[e], [0, -0.041, 0.056]));
 const footHull = roundProjectMeshHull(footC, fk.worldRot[e], ROUND_FOOT_MESH, camera);
 const bendDeg = Math.abs(m3ToEulerYZX(fk.localRot[m])[0]);
 const colU = segColor(side, u, false);
 const colL = segColor(side, u, true);
 const rThigh = Math.max(6, ((pU.scale + pM.scale) * 0.5) * 0.063);
 const rShin = Math.max(5.5, ((pM.scale + pE.scale) * 0.5) * 0.057);
 const depth = pU.depth * 0.30 + pM.depth * 0.40 + pE.depth * 0.30;
 drawables.push({
 depth,
 draw(c) {
 roundDrawLimbChain(
 c, pU, pM, pE, footHull.hull, Math.max(4, footHull.scale * 0.020),
 rThigh, rShin, colU, colL, bendDeg, P, outlinePx
 );
 },
 });
 }
 drawables.sort((a, b) => b.depth - a.depth);
 for (const item of drawables) {
 item.draw(ctx);
 }
 },
};

// --- src/looks/index.js ---
const DEFAULT_LOOK = 'blocky';
const registry = new Map([
 [blockyLook.id, blockyLook],
 [roundLook.id, roundLook],
]);
function registerLook(look) {
 if (!look || !look.id || typeof look.render !== 'function') {
 throw new Error('Look must provide { id, render(ctx, state) }');
 }
 registry.set(look.id, look);
 return look;
}
function getLook(id) {
 if (id && typeof id === 'object' && typeof id.render === 'function') return id;
 return registry.get(id) || registry.get(DEFAULT_LOOK);
}
function listLooks() {
 return [...registry.values()];
}

// --- src/player.js ---
const STYLES = `
.fp-root {
 position: relative;
 display: flex;
 flex-direction: column;
 width: 100%;
 font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
 color: #1a1f28;
 user-select: none;
}
.fp-stage {
 position: relative;
 width: 100%;
 aspect-ratio: 4 / 3;
 overflow: hidden;
 border-radius: 12px;
 background: #f4f3ef;
}
.fp-canvas {
 display: block;
 width: 100%;
 height: 100%;
}
.fp-pose-tag {
 position: absolute;
 left: 10px;
 bottom: 10px;
 padding: 3px 9px;
 border-radius: 999px;
 background: rgba(255, 255, 255, 0.86);
 color: #1a1f28;
 font-size: 12px;
 font-weight: 500;
 line-height: 1.4;
 pointer-events: none;
 backdrop-filter: blur(4px);
}
.fp-controls {
 display: flex;
 flex-wrap: wrap;
 align-items: center;
 gap: 6px;
 padding-top: 8px;
 min-width: 0;
}
.fp-btn {
 display: inline-flex;
 align-items: center;
 justify-content: center;
 min-width: 36px;
 height: 40px;
 padding: 0 10px;
 border: 1px solid rgba(26, 31, 40, 0.14);
 border-radius: 8px;
 background: #ffffff;
 color: #1a1f28;
 font-size: 13px;
 font-weight: 500;
 cursor: pointer;
 transition: background-color 140ms ease, transform 120ms ease, border-color 140ms ease;
}
.fp-btn:hover {
 background: #f1f5fa;
 border-color: rgba(26, 31, 40, 0.28);
}
.fp-btn:active {
 transform: scale(0.97);
}
.fp-btn:focus-visible {
 outline: 2px solid var(--fp-accent, #d45534);
 outline-offset: 2px;
}
.fp-scrubber {
 flex: 1 1 70px;
 min-width: 0;
 accent-color: var(--fp-accent, #d45534);
 cursor: pointer;
}
.fp-time {
 font-size: 12px;
 font-variant-numeric: tabular-nums;
 color: #525d6d;
 min-width: 34px;
 text-align: right;
}
`;
let stylesInjected = false;
function ensureStyles() {
 if (stylesInjected || typeof document === 'undefined') return;
 const style = document.createElement('style');
 style.textContent = STYLES;
 document.head.appendChild(style);
 stylesInjected = true;
}
function renderFrameToCanvas(canvas, solved, {
 time = 0,
 look = DEFAULT_LOOK,
 palette = null,
 face = null,
 view = null,
 azimuthOffsetDeg = 0,
 elevOffsetDeg = 0,
 width = null,
 height = null,
 dpr = null,
} = {}) {
 const ratio = dpr || (typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1);
 const w = width || canvas.clientWidth || canvas.width / ratio || 360;
 const h = height || canvas.clientHeight || canvas.height / ratio || 270;
 const pxW = Math.round(w * ratio);
 const pxH = Math.round(h * ratio);
 if (canvas.width !== pxW || canvas.height !== pxH) {
 canvas.width = pxW;
 canvas.height = pxH;
 }
 const ctx = canvas.getContext('2d');
 ctx.save();
 ctx.scale(ratio, ratio);
 const frame = solved.sampleAt(time);
 const activeView = view || defaultViewFor(solved);
 const camera = createCamera({
 view: activeView,
 bounds: solved.overallBounds,
 width: w,
 height: h,
 azimuthOffsetDeg,
 elevOffsetDeg,
 });
 const lookImpl = getLook(look);
 lookImpl.render(ctx, {
 fk: frame.fk,
 frame,
 move: solved.move,
 camera,
 width: w,
 height: h,
 dpr: ratio,
 focus: frame.focus || solved.move.focus,
 seated: solved.move.seated,
 planted: frame.planted,
 palette,
 face,
 });
 ctx.restore();
 return frame;
}
function mountPlayer(container, options = {}) {
 ensureStyles();
 const prefersReduced =
 typeof window !== 'undefined' &&
 window.matchMedia &&
 window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let currentLook = options.look || DEFAULT_LOOK;
 let currentPalette = options.palette || null;
 let currentFace = options.face || null;
 let currentView = options.view && options.view !== 'auto' ? options.view : null;
 let speed = typeof options.speed === 'number' ? options.speed : 1;
 let azimuthOffsetDeg = options.azimuthOffsetDeg || 0;
 let elevOffsetDeg = options.elevOffsetDeg || 0;
 let solved = options.move ? solveMove(normalizeMove(options.move)) : null;
 let time = typeof options.time === 'number'
 ? options.time
 : (prefersReduced && solved ? getDefiningTime(solved) : 0);
 let playing = options.autoplay !== undefined ? Boolean(options.autoplay) : !prefersReduced;
 let wantPlay = playing;
 let showControls = options.controls !== false;
 let showLabel = options.showLabel !== false;
 let rafId = null;
 let lastTs = null;
 container.innerHTML = '';
 const root = document.createElement('div');
 root.className = 'fp-root';
 const stage = document.createElement('div');
 stage.className = 'fp-stage';
 if (options.aspectRatio) {
 stage.style.aspectRatio = options.aspectRatio;
 }
 const canvas = document.createElement('canvas');
 canvas.className = 'fp-canvas';
 stage.appendChild(canvas);
 const poseTag = document.createElement('div');
 poseTag.className = 'fp-pose-tag';
 if (!showLabel) poseTag.style.display = 'none';
 stage.appendChild(poseTag);
 root.appendChild(stage);
 let playBtn, prevBtn, nextBtn, scrubber, timeLabel;
 if (showControls) {
 const bar = document.createElement('div');
 bar.className = 'fp-controls';
 playBtn = document.createElement('button');
 playBtn.type = 'button';
 playBtn.className = 'fp-btn';
 playBtn.setAttribute('aria-label', 'Play or pause');
 prevBtn = document.createElement('button');
 prevBtn.type = 'button';
 prevBtn.className = 'fp-btn';
 prevBtn.textContent = 'Prev';
 prevBtn.setAttribute('aria-label', 'Previous pose');
 nextBtn = document.createElement('button');
 nextBtn.type = 'button';
 nextBtn.className = 'fp-btn';
 nextBtn.textContent = 'Next';
 nextBtn.setAttribute('aria-label', 'Next pose');
 scrubber = document.createElement('input');
 scrubber.type = 'range';
 scrubber.className = 'fp-scrubber';
 scrubber.min = '0';
 scrubber.max = '1000';
 scrubber.value = '0';
 scrubber.setAttribute('aria-label', 'Move timeline');
 timeLabel = document.createElement('span');
 timeLabel.className = 'fp-time';
 playBtn.addEventListener('click', () => {
 if (playing) pause();
 else play();
 });
 prevBtn.addEventListener('click', () => stepPose(-1));
 nextBtn.addEventListener('click', () => stepPose(1));
 scrubber.addEventListener('input', () => {
 if (!solved) return;
 pause();
 time = (Number(scrubber.value) / 1000) * solved.duration;
 draw();
 });
 bar.append(playBtn, prevBtn, nextBtn, scrubber, timeLabel);
 root.appendChild(bar);
 }
 container.appendChild(root);
 function getDefiningTime(s) {
 const idx = Math.min(s.poseTimes.length - 1, Math.max(0, s.move.definingPose || 0));
 return s.poseTimes[idx] ? s.poseTimes[idx].time : 0;
 }
 function syncUI(frame) {
 if (showLabel && frame) {
 poseTag.textContent = frame.label || '';
 poseTag.style.display = frame.label ? '' : 'none';
 }
 if (playBtn) {
 playBtn.textContent = playing ? 'Pause' : 'Play';
 }
 if (scrubber && solved && solved.duration > 0) {
 scrubber.value = String(Math.round((time / solved.duration) * 1000));
 }
 if (timeLabel && solved) {
 timeLabel.textContent = `${time.toFixed(1)}s`;
 }
 }
 function draw() {
 if (!solved) return;
 const width = canvas.clientWidth;
 const height = canvas.clientHeight;
 if (!width || !height) return;
 const activePal = getPalette(currentPalette) || getLook(currentLook).palette;
 if (activePal && activePal.accentNear) {
 root.style.setProperty('--fp-accent', activePal.accentNear);
 }
 if (activePal && activePal.bgBottom) stage.style.background = activePal.bgBottom;
 const frame = renderFrameToCanvas(canvas, solved, {
 time,
 look: currentLook,
 palette: currentPalette,
 face: currentFace,
 view: currentView,
 azimuthOffsetDeg,
 elevOffsetDeg,
 width,
 height,
 });
 syncUI(frame);
 }
 function tick(ts) {
 if (!playing) {
 rafId = null;
 return;
 }
 if (lastTs !== null && solved) {
 const dt = Math.min(0.1, (ts - lastTs) / 1000) * speed;
 time += dt;
 if (solved.move.loop && solved.duration > 0) {
 time = time % solved.duration;
 } else if (time >= solved.duration) {
 time = solved.duration;
 playing = false;
 }
 draw();
 }
 lastTs = ts;
 if (playing) {
 rafId = requestAnimationFrame(tick);
 } else {
 rafId = null;
 }
 }
 function play() {
 wantPlay = true;
 if (!solved) return;
 if (!solved.move.loop && time >= solved.duration - 0.01) time = 0;
 playing = true;
 lastTs = null;
 syncUI();
 if (!rafId && typeof requestAnimationFrame !== 'undefined') {
 rafId = requestAnimationFrame(tick);
 }
 }
 function pause() {
 playing = false;
 wantPlay = false;
 if (rafId && typeof cancelAnimationFrame !== 'undefined') {
 cancelAnimationFrame(rafId);
 rafId = null;
 }
 syncUI();
 }
 function stepPose(delta) {
 if (!solved || solved.poseTimes.length === 0) return;
 pause();
 const list = solved.poseTimes;
 let nearest = 0;
 let best = Infinity;
 for (let i = 0; i < list.length; i++) {
 const d = Math.abs(list[i].time - time);
 if (d < best) {
 best = d;
 nearest = i;
 }
 }
 const nextIdx = (nearest + delta + list.length) % list.length;
 time = list[nextIdx].time;
 draw();
 }
 function setMove(rawMove, { keepTime = false } = {}) {
 solved = solveMove(normalizeMove(rawMove));
 if (!keepTime) {
 time = prefersReduced ? getDefiningTime(solved) : 0;
 }
 draw();
 if (wantPlay) play();
 }
 function setLook(lookId) {
 currentLook = lookId;
 draw();
 }
 function setPalette(p) {
 currentPalette = p || null;
 draw();
 }
 function setFace(f) {
 currentFace = f || null;
 draw();
 }
 function setView(viewName) {
 currentView = viewName === 'auto' ? null : viewName;
 draw();
 }
 function setTime(t) {
 time = t;
 draw();
 }
 function setSpeed(s) {
 speed = s;
 }
 let resizeObserver = null;
 if (typeof ResizeObserver !== 'undefined') {
 resizeObserver = new ResizeObserver(() => draw());
 resizeObserver.observe(stage);
 }
 function destroy() {
 pause();
 if (resizeObserver) resizeObserver.disconnect();
 container.innerHTML = '';
 }
 if (solved) {
 draw();
 if (playing) play();
 }
 return {
 play,
 pause,
 stepPose,
 setMove,
 setLook,
 setPalette,
 setFace,
 setView,
 setTime,
 setSpeed,
 getSolved: () => solved,
 getCanvas: () => canvas,
 destroy,
 };
}
if (typeof customElements !== 'undefined' && !customElements.get('posable-player')) {
 class PosablePlayerElement extends HTMLElement {
 connectedCallback() {
 if (this._player) return;
 const look = this.getAttribute('look') || DEFAULT_LOOK;
 const palette = this.getAttribute('palette') || null;
 const face = this.getAttribute('face') || null;
 const view = this.getAttribute('view') || null;
 const controls = this.getAttribute('controls') !== 'false';
 const autoplay = this.hasAttribute('paused') ? false : undefined;
 const aspectRatio = this.getAttribute('aspect-ratio') || undefined;
 this._player = mountPlayer(this, { look, palette, face, view, controls, autoplay, aspectRatio });
 if (this._move) this._player.setMove(this._move);
 }
 disconnectedCallback() {
 if (this._player) {
 this._player.destroy();
 this._player = null;
 }
 }
 set move(m) {
 this._move = m;
 if (this._player) this._player.setMove(m);
 }
 get move() {
 return this._move || null;
 }
 set look(l) {
 if (this._player) this._player.setLook(l);
 }
 set palette(p) {
 if (this._player) this._player.setPalette(p);
 }
 set face(f) {
 if (this._player) this._player.setFace(f);
 }
 set view(v) {
 if (this._player) this._player.setView(v);
 }
 get player() {
 return this._player;
 }
 }
 customElements.define('posable-player', PosablePlayerElement);
}


  return {
    BONE_NAMES,
    BONE_OFFSETS,
    BONE_PARENTS,
    FIGURE_HEIGHT,
    JOINT_LIMITS,
    REST_JOINTS,
    SEAT_HEIGHT,
    SEGMENT_LENGTHS,
    DEFAULT_REST_POSE,
    BAKE_FPS,
    VIEW_PRESETS,
    evaluateFK,
    figureBounds,
    expandPose,
    normalizeMove,
    solveMove,
    solveTwoBoneIK,
    checkSolvedMove,
    createCamera,
    defaultViewFor,
    secondaryViewFor,
    DEFAULT_LOOK,
    PALETTES,
    PALETTE_KEYS,
    getPalette,
    listPalettes,
    registerPalette,
    DEFAULT_FACE,
    getFace,
    listFaces,
    registerFace,
    registerLook,
    getLook,
    listLooks,
    mountPlayer,
    renderFrameToCanvas,
  };

})(typeof window !== 'undefined' ? window : globalThis);
if (typeof window !== 'undefined') window.Posable = Posable;
if (typeof globalThis !== 'undefined') globalThis.Posable = Posable;
