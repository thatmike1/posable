/* figure-player v0.1.0 — zero-dependency static browser bundle (MIT) */
var FigurePlayer = (function (global) {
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

// --- src/move.js ---
const DEFAULT_REST_POSE = {
 arm: [0, 0, 6],
 elbow: [-6, 0, 0],
};
const KNOWN_BONES = new Set(BONE_NAMES);
const VALID_VIEWS = new Set(['full', 'front', 'side', 'three-quarter', 'floor', 'upper', 'head']);
const RESERVED_POSE_KEYS = new Set([
 'label', 'hold', 'lift', 'pos', 'contacts', 'focus', 'bones', 'prop', 'propRot',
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
 const id = String(raw.id || 'untitled-move');
 const name = String(raw.name || raw.en || raw.id || 'Untitled Move');
 const beat = typeof raw.beat === 'number' && raw.beat > 0 ? raw.beat : 1.2;
 const loop = raw.loop !== undefined ? Boolean(raw.loop) : !Boolean(raw.once);
 const linear = Boolean(raw.linear);
 const seated = Boolean(raw.seated);
 const view = raw.view && VALID_VIEWS.has(raw.view) ? raw.view : 'full';
 const useRestPose = raw.restPose !== 'zero';
 const poses = [];
 const errors = [];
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
 });
 }
 return {
 id,
 name,
 category: raw.category || null,
 source: raw.source || (raw.he ? 'desk-break' : 'custom'),
 steps: Array.isArray(raw.steps_en) ? raw.steps_en : Array.isArray(raw.steps) ? raw.steps : [],
 beat,
 loop,
 linear,
 seated,
 view,
 contacts: Array.isArray(raw.contacts) ? [...raw.contacts] : null,
 focus: Array.isArray(raw.focus) ? [...raw.focus] : null,
 definingPose: typeof raw.definingPose === 'number' ? raw.definingPose : (poses.length > 1 ? 1 : 0),
 poses,
 schemaErrors: errors,
 };
}

// --- src/solver.js ---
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
 });
 }
 if (i < poseList.length - 1) {
 t += move.beat;
 }
 }
 const duration = keyframes.length > 1 ? keyframes[keyframes.length - 1].time : move.beat;
 return { keyframes, poseTimes, duration };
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
 const u = linear ? rawU : smoothstep(rawU);
 const quats = {};
 const posOffsets = {};
 for (const bone of BONE_NAMES) {
 quats[bone] = quatSlerp(a.quats[bone], b.quats[bone], u);
 const pa = a.posOffsets[bone];
 const pb = b.posOffsets[bone];
 if (pa || pb) {
 posOffsets[bone] = v3Lerp(pa || [0, 0, 0], pb || [0, 0, 0], u);
 }
 }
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
 rootOffset: v3Lerp(a.rootOffset, b.rootOffset, u),
 lift: a.lift + (b.lift - a.lift) * u,
 poseIndex: rawU < 0.5 ? a.poseIndex : b.poseIndex,
 label: rawU < 0.5 ? a.label : b.label,
 contacts,
 focus: rawU < 0.5 ? a.focus : b.focus,
 };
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
 let sumDx = 0;
 let sumDz = 0;
 let count = 0;
 for (const [key, curXZ] of restingPts) {
 const prevXZ = prevAnchorPts.get(key);
 if (prevXZ) {
 sumDx += prevXZ[0] - curXZ[0];
 sumDz += prevXZ[1] - curXZ[1];
 count++;
 }
 }
 if (count > 0) {
 accumXZ = [sumDx / count, sumDz / count];
 }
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
 let bakedFrames = [];
 const passes = move.loop ? 2 : 1;
 for (let pass = 0; pass < passes; pass++) {
 bakedFrames = [];
 for (let f = 0; f < numFrames; f++) {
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
 });
 }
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
 floor:           { azimDeg: 58, elevDeg: 26, fovDeg: 34 },
 upper:           { azimDeg: 16, elevDeg: 7,  fovDeg: 31, cropY: [0.85, 1.80] },
 head:            { azimDeg: 16, elevDeg: 5,  fovDeg: 27, cropY: [1.32, 1.82] },
};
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
const LIFT_TOLERANCE = 0.035;        // metres Y above floor while declared planted
const LENGTH_TOLERANCE = 0.002;      // metres bone stretch tolerance
const MAX_STEP_DEG = 55;             // max rotation jump in 1/30s frame (~1650 deg/s)
const LOOP_SEAM_DEG = 18;            // max angle difference between first and last frame of a loop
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
 const chestCenter = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.24, 0]));
 const headCenter = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.165, 0.01]));
 for (const endBone of ['handL', 'handR', 'footL', 'footR']) {
 const tip = v3Add(fk.worldPos[endBone], m3MulVec(fk.worldRot[endBone], [0, -0.07, 0]));
 const dChest = v3Dist(tip, chestCenter);
 const dHead = v3Dist(tip, headCenter);
 if (dChest < 0.085) {
 const k = `${endBone}->torso`;
 const prev = selfClipWorst.get(k);
 if (!prev || dChest < prev.dist) {
 selfClipWorst.set(k, { endBone, target: 'torso', dist: dChest, time: Number(frame.time.toFixed(2)) });
 }
 }
 if (dHead < 0.08) {
 const k = `${endBone}->head`;
 const prev = selfClipWorst.get(k);
 if (!prev || dHead < prev.dist) {
 selfClipWorst.set(k, { endBone, target: 'head', dist: dHead, time: Number(frame.time.toFixed(2)) });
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
 message: `${clip.endBone} passes inside ${clip.target} (${(clip.dist * 100).toFixed(1)} cm from center) at t=${clip.time}s`,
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
 let loopSeamDeg = 0;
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
const LIGHT_DIR = v3Norm([0.38, 0.82, 0.44]);
const BOX_VERTS = [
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
function buildBoxFaces(center, rot, halfSize, camera, baseColor, shadeRange = [0.76, 1.08]) {
 const worldVerts = BOX_VERTS.map((v) => {
 const local = [v[0] * halfSize[0], v[1] * halfSize[1], v[2] * halfSize[2]];
 return v3Add(center, m3MulVec(rot, local));
 });
 const projVerts = worldVerts.map((w) => camera.project(w));
 const faces = [];
 for (const f of BOX_FACES) {
 const wNormal = m3MulVec(rot, f.n);
 const faceCenter = [
 (worldVerts[f.idx[0]][0] + worldVerts[f.idx[1]][0] + worldVerts[f.idx[2]][0] + worldVerts[f.idx[3]][0]) * 0.25,
 (worldVerts[f.idx[0]][1] + worldVerts[f.idx[1]][1] + worldVerts[f.idx[2]][1] + worldVerts[f.idx[3]][1]) * 0.25,
 (worldVerts[f.idx[0]][2] + worldVerts[f.idx[1]][2] + worldVerts[f.idx[2]][2] + worldVerts[f.idx[3]][2]) * 0.25,
 ];
 const toCam = v3Sub(camera.pos, faceCenter);
 if (v3Dot(wNormal, toCam) <= 0) continue; // backface cull
 const pts = f.idx.map((i) => projVerts[i]);
 const avgDepth = (pts[0].depth + pts[1].depth + pts[2].depth + pts[3].depth) * 0.25;
 const ndl = Math.max(0, v3Dot(wNormal, LIGHT_DIR));
 const shade = shadeRange[0] + ndl * (shadeRange[1] - shadeRange[0]);
 faces.push({
 pts,
 depth: avgDepth,
 color: scaleHexColor(baseColor, shade),
 flatColor: baseColor,
 ndl,
 });
 }
 return faces;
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
 [cx - 0.52, 0.001, cz - 0.92],
 [cx + 0.52, 0.001, cz - 0.92],
 [cx + 0.52, 0.001, cz + 0.92],
 [cx - 0.52, 0.001, cz + 0.92],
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
 const step = 0.32;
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
 { bone: 'footL', r: 0.12, maxH: 0.55 },
 { bone: 'footR', r: 0.12, maxH: 0.55 },
 { bone: 'kneeL', r: 0.10, maxH: 0.25 },
 { bone: 'kneeR', r: 0.10, maxH: 0.25 },
 { bone: 'handL', r: 0.09, maxH: 0.30 },
 { bone: 'handR', r: 0.09, maxH: 0.30 },
 { bone: 'hips',  r: 0.22, maxH: 0.50 },
 { bone: 'spine', r: 0.20, maxH: 0.45 },
 ];
 for (const sb of shadowBones) {
 const wp = fk.worldPos[sb.bone];
 if (wp[1] > sb.maxH) continue;
 const alpha = Math.max(0, 1 - wp[1] / sb.maxH);
 const p0 = camera.project([wp[0], 0, wp[2]]);
 const pX = camera.project([wp[0] + sb.r, 0, wp[2]]);
 const pZ = camera.project([wp[0], 0, wp[2] + sb.r]);
 const rx = Math.max(4, Math.hypot(pX.x - p0.x, pX.y - p0.y));
 const ry = Math.max(2.5, Math.min(rx * 0.55, Math.hypot(pZ.x - p0.x, pZ.y - p0.y) + 2));
 ctx.globalAlpha = alpha;
 ctx.fillStyle = shadowColor;
 ctx.beginPath();
 ctx.ellipse(p0.x, p0.y, rx, ry, 0, 0, Math.PI * 2);
 ctx.fill();
 }
 ctx.restore();
}
function buildChairPrimitives(camera, color = '#d6dce4', outline = '#26303d') {
 const id = [1, 0, 0, 0, 1, 0, 0, 0, 1];
 const parts = [
 { c: [0, SEAT_HEIGHT - 0.02, -0.10], h: [0.23, 0.02, 0.22] },
 { c: [0, SEAT_HEIGHT + 0.25, -0.31], h: [0.22, 0.24, 0.02] },
 { c: [-0.19, (SEAT_HEIGHT - 0.04) * 0.5, -0.28], h: [0.018, (SEAT_HEIGHT - 0.04) * 0.5, 0.018] },
 { c: [ 0.19, (SEAT_HEIGHT - 0.04) * 0.5, -0.28], h: [0.018, (SEAT_HEIGHT - 0.04) * 0.5, 0.018] },
 { c: [-0.19, (SEAT_HEIGHT - 0.04) * 0.5,  0.07], h: [0.018, (SEAT_HEIGHT - 0.04) * 0.5, 0.018] },
 { c: [ 0.19, (SEAT_HEIGHT - 0.04) * 0.5,  0.07], h: [0.018, (SEAT_HEIGHT - 0.04) * 0.5, 0.018] },
 ];
 return parts.map((p) => {
 const faces = buildBoxFaces(p.c, id, p.h, camera, color, [0.85, 1.04]);
 const depth = camera.project(p.c).depth + 0.05;
 return {
 depth,
 draw(ctx) {
 ctx.save();
 ctx.lineJoin = 'round';
 ctx.lineWidth = 1.6;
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
 return `rgb(${r}, ${g}, ${b})`;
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

// --- src/looks/ink.js ---
const INK_PALETTE = {
 bgTop: '#f5f8fc',
 bgBottom: '#eef2f7',
 outline: '#1a1f28',
 torso: '#8b93a0',
 head: '#949ca8',
 nearSide: '#dde2ea',
 farSide: '#343b46',
 accent: '#227dff',
 accentDark: '#1356b8',
};
const INK_BOX_CORNERS = [
 [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
 [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1],
];
function inkProjectBoxHull(center, rot, half, camera) {
 const pts = INK_BOX_CORNERS.map((c) => {
 const w = v3Add(center, m3MulVec(rot, [c[0] * half[0], c[1] * half[1], c[2] * half[2]]));
 return camera.project(w);
 });
 let depth = 0;
 for (const p of pts) depth += p.depth;
 return { hull: convexHull2D(pts), depth: depth / pts.length, scale: pts[0].scale };
}
function inkCapsulePass(ctx, a, b, radiusPx, strokeStyle, extraWidth = 0) {
 ctx.beginPath();
 ctx.moveTo(a.x, a.y);
 ctx.lineTo(b.x, b.y);
 ctx.lineCap = 'round';
 ctx.lineJoin = 'round';
 ctx.lineWidth = Math.max(2, radiusPx * 2 + extraWidth);
 ctx.strokeStyle = strokeStyle;
 ctx.stroke();
}
const inkLook = {
 id: 'ink',
 name: 'Ink Block',
 summary: 'Repio-inspired bold outlines, flat two-tone monochrome depth, unified bent limbs, cobalt focus accent.',
 palette: INK_PALETTE,
 render(ctx, state) {
 const { fk, camera, width, height, focus, seated, move } = state;
 const grad = ctx.createLinearGradient(0, 0, width * 0.4, height);
 grad.addColorStop(0, INK_PALETTE.bgTop);
 grad.addColorStop(1, INK_PALETTE.bgBottom);
 ctx.fillStyle = grad;
 ctx.fillRect(0, 0, width, height);
 const isFloor = move && move.view === 'floor';
 drawFloorAndShadows(ctx, fk, camera, {
 gridColor: 'rgba(26, 31, 40, 0.08)',
 axisColor: 'rgba(26, 31, 40, 0.14)',
 shadowColor: 'rgba(20, 26, 36, 0.13)',
 matColor: isFloor ? 'rgba(218, 226, 236, 0.55)' : null,
 matBorder: isFloor ? 'rgba(26, 31, 40, 0.14)' : null,
 });
 const outlinePx = Math.max(2.1, Math.min(3.2, width * 0.008));
 const drawables = [];
 if (seated) {
 drawables.push(...buildChairPrimitives(camera, '#cfd6e0', INK_PALETTE.outline));
 }
 const sideColor = (side, bone) => {
 if (isBoneFocused(bone, focus)) {
 return side === 'L' ? INK_PALETTE.accent : INK_PALETTE.accentDark;
 }
 return side === 'L' ? INK_PALETTE.nearSide : INK_PALETTE.farSide;
 };
 const pelvisCenter = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.015, 0]));
 const chestCenter = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.20, 0]));
 const pelvisHull = inkProjectBoxHull(pelvisCenter, fk.worldRot.hips, [0.148, 0.115, 0.082], camera);
 const chestHull = inkProjectBoxHull(chestCenter, fk.worldRot.spine, [0.168, 0.215, 0.088], camera);
 const torsoFill = isBoneFocused('spine', focus) ? INK_PALETTE.accent : INK_PALETTE.torso;
 const torsoDepth = (pelvisHull.depth + chestHull.depth) * 0.5;
 drawables.push({
 depth: torsoDepth,
 draw(c) {
 const cornerR = Math.max(5, chestHull.scale * 0.048);
 c.save();
 c.lineJoin = 'round';
 c.lineWidth = outlinePx * 2;
 c.strokeStyle = INK_PALETTE.outline;
 for (const block of [pelvisHull, chestHull]) {
 traceRoundedPoly(c, block.hull, cornerR);
 c.stroke();
 }
 c.fillStyle = torsoFill;
 for (const block of [pelvisHull, chestHull]) {
 traceRoundedPoly(c, block.hull, cornerR);
 c.fill();
 }
 c.restore();
 },
 });
 const headWorld = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.168, 0.01]));
 const neckBase = camera.project(fk.worldPos.neck);
 const headProj = camera.project(headWorld);
 const headR = Math.max(7, headProj.scale * 0.112);
 const headFill = isBoneFocused('neck', focus) ? INK_PALETTE.accent : INK_PALETTE.head;
 drawables.push({
 depth: headProj.depth - 0.015,
 draw(c) {
 c.save();
 inkCapsulePass(c, neckBase, headProj, headR * 0.30, INK_PALETTE.outline, outlinePx * 2);
 inkCapsulePass(c, neckBase, headProj, headR * 0.30, headFill, 0);
 c.beginPath();
 c.arc(headProj.x, headProj.y, headR, 0, Math.PI * 2);
 c.fillStyle = headFill;
 c.fill();
 c.lineWidth = outlinePx;
 c.strokeStyle = INK_PALETTE.outline;
 c.stroke();
 c.restore();
 },
 });
 for (const side of ['L', 'R']) {
 const uName = `arm${side}`;
 const mName = `elbow${side}`;
 const eName = `hand${side}`;
 const pU = camera.project(fk.worldPos[uName]);
 const pM = camera.project(fk.worldPos[mName]);
 const pE = camera.project(fk.worldPos[eName]);
 const handCenter = v3Add(fk.worldPos[eName], m3MulVec(fk.worldRot[eName], [0, -0.052, 0.01]));
 const handBlock = inkProjectBoxHull(handCenter, fk.worldRot[eName], [0.043, 0.052, 0.030], camera);
 const armFill = sideColor(side, uName);
 const rUpper = Math.max(4, ((pU.scale + pM.scale) * 0.5) * 0.044);
 const rLower = Math.max(4, ((pM.scale + pE.scale) * 0.5) * 0.042);
 const depth = pU.depth * 0.25 + pM.depth * 0.45 + pE.depth * 0.30;
 drawables.push({
 depth,
 draw(c) {
 c.save();
 const hr = Math.max(3, handBlock.scale * 0.016);
 inkCapsulePass(c, pU, pM, rUpper, INK_PALETTE.outline, outlinePx * 2);
 inkCapsulePass(c, pM, pE, rLower, INK_PALETTE.outline, outlinePx * 2);
 c.lineJoin = 'round';
 c.lineWidth = outlinePx * 2;
 c.strokeStyle = INK_PALETTE.outline;
 traceRoundedPoly(c, handBlock.hull, hr);
 c.stroke();
 inkCapsulePass(c, pU, pM, rUpper, armFill, 0);
 inkCapsulePass(c, pM, pE, rLower, armFill, 0);
 c.fillStyle = armFill;
 traceRoundedPoly(c, handBlock.hull, hr);
 c.fill();
 c.restore();
 },
 });
 }
 for (const side of ['L', 'R']) {
 const uName = `leg${side}`;
 const mName = `knee${side}`;
 const eName = `foot${side}`;
 const pU = camera.project(fk.worldPos[uName]);
 const pM = camera.project(fk.worldPos[mName]);
 const pE = camera.project(fk.worldPos[eName]);
 const footCenter = v3Add(fk.worldPos[eName], m3MulVec(fk.worldRot[eName], [0, -0.047, 0.055]));
 const footBlock = inkProjectBoxHull(footCenter, fk.worldRot[eName], [0.045, 0.033, 0.102], camera);
 const legFill = sideColor(side, uName);
 const rThigh = Math.max(4.5, ((pU.scale + pM.scale) * 0.5) * 0.050);
 const rShin = Math.max(4.5, ((pM.scale + pE.scale) * 0.5) * 0.047);
 const depth = pU.depth * 0.30 + pM.depth * 0.40 + pE.depth * 0.30;
 drawables.push({
 depth,
 draw(c) {
 c.save();
 const fr = Math.max(3, footBlock.scale * 0.015);
 inkCapsulePass(c, pU, pM, rThigh, INK_PALETTE.outline, outlinePx * 2);
 inkCapsulePass(c, pM, pE, rShin, INK_PALETTE.outline, outlinePx * 2);
 c.lineJoin = 'round';
 c.lineWidth = outlinePx * 2;
 c.strokeStyle = INK_PALETTE.outline;
 traceRoundedPoly(c, footBlock.hull, fr);
 c.stroke();
 inkCapsulePass(c, pU, pM, rThigh, legFill, 0);
 inkCapsulePass(c, pM, pE, rShin, legFill, 0);
 c.fillStyle = legFill;
 traceRoundedPoly(c, footBlock.hull, fr);
 c.fill();
 c.restore();
 },
 });
 }
 drawables.sort((a, b) => b.depth - a.depth);
 for (const item of drawables) {
 item.draw(ctx);
 }
 },
};

// --- src/looks/facet.js ---
const FACET_PALETTE = {
 bgTop: '#faf8f5',
 bgBottom: '#f1ede6',
 outline: '#22201d',
 torso: '#98948c',
 pelvis: '#7f7b74',
 waist: '#68645e',
 head: '#aba79f',
 nearSide: '#e4dfd7',
 farSide: '#4a4742',
 accent: '#e55b3c',
 accentDark: '#b33b20',
};
function facetPushBlock(list, center, rot, half, camera, color, outlinePx, depthBias = 0) {
 const faces = buildBoxFaces(center, rot, half, camera, color, [0.72, 1.12]);
 if (faces.length === 0) return;
 let avgDepth = 0;
 for (const f of faces) avgDepth += f.depth;
 avgDepth = avgDepth / faces.length + depthBias;
 list.push({
 depth: avgDepth,
 draw(c) {
 faces.sort((a, b) => b.depth - a.depth);
 c.save();
 c.lineJoin = 'round';
 c.lineWidth = outlinePx;
 c.strokeStyle = FACET_PALETTE.outline;
 for (const f of faces) {
 c.beginPath();
 c.moveTo(f.pts[0].x, f.pts[0].y);
 for (let i = 1; i < f.pts.length; i++) c.lineTo(f.pts[i].x, f.pts[i].y);
 c.closePath();
 c.fillStyle = f.color;
 c.fill();
 c.stroke();
 }
 c.restore();
 },
 });
}
const facetLook = {
 id: 'facet',
 name: 'Faceted 3D',
 summary: 'True 3D extruded blocks with directional face lighting, fine ink edges, warm stone palette, terracotta focus.',
 palette: FACET_PALETTE,
 render(ctx, state) {
 const { fk, camera, width, height, focus, seated, move } = state;
 const grad = ctx.createLinearGradient(0, 0, width * 0.3, height);
 grad.addColorStop(0, FACET_PALETTE.bgTop);
 grad.addColorStop(1, FACET_PALETTE.bgBottom);
 ctx.fillStyle = grad;
 ctx.fillRect(0, 0, width, height);
 const isFloor = move && move.view === 'floor';
 drawFloorAndShadows(ctx, fk, camera, {
 gridColor: 'rgba(34, 32, 29, 0.08)',
 axisColor: 'rgba(34, 32, 29, 0.14)',
 shadowColor: 'rgba(34, 30, 24, 0.14)',
 matColor: isFloor ? 'rgba(222, 214, 202, 0.55)' : null,
 matBorder: isFloor ? 'rgba(34, 32, 29, 0.16)' : null,
 });
 const outlinePx = Math.max(1.5, Math.min(2.2, width * 0.0055));
 const drawables = [];
 if (seated) {
 drawables.push(...buildChairPrimitives(camera, '#d6cfc5', FACET_PALETTE.outline));
 }
 const sideColor = (side, bone) => {
 if (isBoneFocused(bone, focus)) {
 return side === 'L' ? FACET_PALETTE.accent : FACET_PALETTE.accentDark;
 }
 return side === 'L' ? FACET_PALETTE.nearSide : FACET_PALETTE.farSide;
 };
 const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.0, 0]));
 const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.21, 0]));
 facetPushBlock(
 drawables,
 pelvisC,
 fk.worldRot.hips,
 [0.145, 0.095, 0.086],
 camera,
 isBoneFocused('hips', focus) ? FACET_PALETTE.accent : FACET_PALETTE.pelvis,
 outlinePx
 );
 facetPushBlock(
 drawables,
 fk.worldPos.spine,
 fk.worldRot.spine,
 [0.125, 0.06, 0.076],
 camera,
 isBoneFocused('spine', focus) ? FACET_PALETTE.accentDark : FACET_PALETTE.waist,
 outlinePx,
 0.01
 );
 facetPushBlock(
 drawables,
 chestC,
 fk.worldRot.spine,
 [0.175, 0.195, 0.092],
 camera,
 isBoneFocused('spine', focus) ? FACET_PALETTE.accent : FACET_PALETTE.torso,
 outlinePx
 );
 const neckC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.035, 0]));
 const headC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.17, 0.008]));
 const headCol = isBoneFocused('neck', focus) ? FACET_PALETTE.accent : FACET_PALETTE.head;
 facetPushBlock(drawables, neckC, fk.worldRot.neck, [0.042, 0.04, 0.042], camera, headCol, outlinePx);
 facetPushBlock(drawables, headC, fk.worldRot.neck, [0.092, 0.105, 0.098], camera, headCol, outlinePx, -0.01);
 for (const side of ['L', 'R']) {
 const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
 const col = sideColor(side, u);
 const upperC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
 const lowerC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
 const handC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.055, 0.01]));
 facetPushBlock(drawables, upperC, fk.worldRot[u], [0.044, 0.145, 0.044], camera, col, outlinePx);
 facetPushBlock(drawables, lowerC, fk.worldRot[m], [0.041, 0.125, 0.041], camera, col, outlinePx);
 facetPushBlock(drawables, handC, fk.worldRot[e], [0.044, 0.055, 0.028], camera, col, outlinePx);
 }
 for (const side of ['L', 'R']) {
 const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
 const col = sideColor(side, u);
 const thighC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
 const shinC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
 const footC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.046, 0.055]));
 facetPushBlock(drawables, thighC, fk.worldRot[u], [0.050, 0.21, 0.052], camera, col, outlinePx);
 facetPushBlock(drawables, shinC, fk.worldRot[m], [0.046, 0.20, 0.048], camera, col, outlinePx);
 facetPushBlock(drawables, footC, fk.worldRot[e], [0.046, 0.034, 0.104], camera, col, outlinePx);
 }
 drawables.sort((a, b) => b.depth - a.depth);
 for (const item of drawables) {
 item.draw(ctx);
 }
 },
};

// --- src/looks/chalk.js ---
const CHALK_PALETTE = {
 bgTop: '#f3f5f8',
 bgBottom: '#e9edf3',
 outline: '#1d2633',
 torso: '#6c7a8e',
 head: '#808fa3',
 nearSide: '#f7f9fc',
 farSide: '#2c394d',
 jointPin: '#ffffff',
 jointRing: '#1d2633',
 accent: '#ea951c',
 accentDark: '#b86c0b',
};
const CHALK_BOX_CORNERS = [
 [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
 [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1],
];
function chalkSoftBlock(center, rot, half, camera, color, outlinePx, cornerMeters = 0.022, depthBias = 0) {
 const faces = buildBoxFaces(center, rot, half, camera, color, [0.84, 1.06]);
 const pts = CHALK_BOX_CORNERS.map((c) => {
 const w = v3Add(center, m3MulVec(rot, [c[0] * half[0], c[1] * half[1], c[2] * half[2]]));
 return camera.project(w);
 });
 const hull = convexHull2D(pts);
 let depth = 0;
 for (const p of pts) depth += p.depth;
 depth = depth / pts.length + depthBias;
 const rPx = Math.max(3, pts[0].scale * cornerMeters);
 return {
 depth,
 draw(c) {
 c.save();
 let bestColor = color;
 let darkColor = color;
 let maxNdl = -1;
 let minNdl = 2;
 for (const f of faces) {
 if (f.ndl > maxNdl) { maxNdl = f.ndl; bestColor = f.color; }
 if (f.ndl < minNdl) { minNdl = f.ndl; darkColor = f.color; }
 }
 let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
 for (const p of hull) {
 if (p.x < minX) minX = p.x;
 if (p.y < minY) minY = p.y;
 if (p.x > maxX) maxX = p.x;
 if (p.y > maxY) maxY = p.y;
 }
 const g = c.createLinearGradient(minX, minY, maxX, maxY);
 g.addColorStop(0, bestColor);
 g.addColorStop(1, darkColor);
 traceRoundedPoly(c, hull, rPx);
 c.fillStyle = g;
 c.fill();
 c.lineJoin = 'round';
 c.lineWidth = outlinePx;
 c.strokeStyle = CHALK_PALETTE.outline;
 c.stroke();
 c.restore();
 },
 };
}
function chalkPushPin(list, worldPt, camera, radiusMeters, focused, outlinePx) {
 const p = camera.project(worldPt);
 const r = Math.max(2.6, p.scale * radiusMeters);
 list.push({
 depth: p.depth - 0.04,
 draw(c) {
 c.save();
 c.beginPath();
 c.arc(p.x, p.y, r, 0, Math.PI * 2);
 c.fillStyle = focused ? CHALK_PALETTE.accent : CHALK_PALETTE.jointPin;
 c.fill();
 c.lineWidth = Math.max(1.4, outlinePx * 0.85);
 c.strokeStyle = CHALK_PALETTE.jointRing;
 c.stroke();
 c.restore();
 },
 });
}
const chalkLook = {
 id: 'chalk',
 name: 'Studio Solid',
 summary: 'Softly shaded architectural blocks with crisp joint pivot pins, chalk-white vs slate contrast, amber focus.',
 palette: CHALK_PALETTE,
 render(ctx, state) {
 const { fk, camera, width, height, focus, seated, move } = state;
 const grad = ctx.createLinearGradient(0, 0, 0, height);
 grad.addColorStop(0, CHALK_PALETTE.bgTop);
 grad.addColorStop(1, CHALK_PALETTE.bgBottom);
 ctx.fillStyle = grad;
 ctx.fillRect(0, 0, width, height);
 const isFloor = move && move.view === 'floor';
 drawFloorAndShadows(ctx, fk, camera, {
 gridColor: 'rgba(29, 38, 51, 0.075)',
 axisColor: 'rgba(29, 38, 51, 0.14)',
 shadowColor: 'rgba(22, 30, 44, 0.13)',
 matColor: isFloor ? 'rgba(208, 217, 230, 0.52)' : null,
 matBorder: isFloor ? 'rgba(29, 38, 51, 0.16)' : null,
 });
 const outlinePx = Math.max(1.8, Math.min(2.6, width * 0.0065));
 const drawables = [];
 if (seated) {
 drawables.push(...buildChairPrimitives(camera, '#ccd4df', CHALK_PALETTE.outline));
 }
 const sideColor = (side, bone) => {
 if (isBoneFocused(bone, focus)) {
 return side === 'L' ? CHALK_PALETTE.accent : CHALK_PALETTE.accentDark;
 }
 return side === 'L' ? CHALK_PALETTE.nearSide : CHALK_PALETTE.farSide;
 };
 const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.015, 0]));
 const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.20, 0]));
 drawables.push(
 chalkSoftBlock(
 pelvisC,
 fk.worldRot.hips,
 [0.145, 0.11, 0.082],
 camera,
 isBoneFocused('hips', focus) ? CHALK_PALETTE.accent : '#556275',
 outlinePx,
 0.036,
 0.01
 )
 );
 drawables.push(
 chalkSoftBlock(
 chestC,
 fk.worldRot.spine,
 [0.172, 0.21, 0.088],
 camera,
 isBoneFocused('spine', focus) ? CHALK_PALETTE.accent : CHALK_PALETTE.torso,
 outlinePx,
 0.044
 )
 );
 const headWorld = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.17, 0.01]));
 const hp = camera.project(headWorld);
 const hr = Math.max(7, hp.scale * 0.108);
 const headCol = isBoneFocused('neck', focus) ? CHALK_PALETTE.accent : CHALK_PALETTE.head;
 drawables.push({
 depth: hp.depth - 0.015,
 draw(c) {
 c.save();
 const hg = c.createRadialGradient(hp.x - hr * 0.28, hp.y - hr * 0.3, hr * 0.1, hp.x, hp.y, hr);
 hg.addColorStop(0, '#a3b1c2');
 hg.addColorStop(1, headCol);
 c.beginPath();
 c.arc(hp.x, hp.y, hr, 0, Math.PI * 2);
 c.fillStyle = isBoneFocused('neck', focus) ? CHALK_PALETTE.accent : hg;
 c.fill();
 c.lineWidth = outlinePx;
 c.strokeStyle = CHALK_PALETTE.outline;
 c.stroke();
 c.restore();
 },
 });
 for (const side of ['L', 'R']) {
 const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
 const col = sideColor(side, u);
 const foc = isBoneFocused(u, focus);
 const upperC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
 const lowerC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
 const handC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.052, 0.01]));
 drawables.push(chalkSoftBlock(upperC, fk.worldRot[u], [0.044, 0.145, 0.044], camera, col, outlinePx, 0.024));
 drawables.push(chalkSoftBlock(lowerC, fk.worldRot[m], [0.042, 0.125, 0.042], camera, col, outlinePx, 0.022));
 drawables.push(chalkSoftBlock(handC, fk.worldRot[e], [0.044, 0.052, 0.028], camera, col, outlinePx, 0.016));
 chalkPushPin(drawables, fk.worldPos[u], camera, 0.020, foc, outlinePx);
 chalkPushPin(drawables, fk.worldPos[m], camera, 0.018, foc, outlinePx);
 }
 for (const side of ['L', 'R']) {
 const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
 const col = sideColor(side, u);
 const foc = isBoneFocused(u, focus);
 const thighC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
 const shinC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
 const footC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.046, 0.055]));
 drawables.push(chalkSoftBlock(thighC, fk.worldRot[u], [0.049, 0.21, 0.050], camera, col, outlinePx, 0.026));
 drawables.push(chalkSoftBlock(shinC, fk.worldRot[m], [0.045, 0.20, 0.046], camera, col, outlinePx, 0.024));
 drawables.push(chalkSoftBlock(footC, fk.worldRot[e], [0.046, 0.034, 0.102], camera, col, outlinePx, 0.015));
 chalkPushPin(drawables, fk.worldPos[m], camera, 0.020, foc, outlinePx);
 }
 drawables.sort((a, b) => b.depth - a.depth);
 for (const item of drawables) {
 item.draw(ctx);
 }
 },
};

// --- src/looks/index.js ---
const registry = new Map([
 [inkLook.id, inkLook],
 [facetLook.id, facetLook],
 [chalkLook.id, chalkLook],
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
 return registry.get(id) || registry.get('ink');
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
 background: #f2f5fa;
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
 outline: 2px solid #1b76ff;
 outline-offset: 2px;
}
.fp-scrubber {
 flex: 1 1 70px;
 min-width: 0;
 accent-color: #1b76ff;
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
 look = 'ink',
 view = null,
 azimuthOffsetDeg = 0,
 elevOffsetDeg = 0,
 width = null,
 height = null,
 dpr = null,
} = {}) {
 const w = width || canvas.clientWidth || canvas.width || 360;
 const h = height || canvas.clientHeight || canvas.height || 270;
 const ratio = dpr || (typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1);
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
 const activeView = view || solved.move.view || 'full';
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
 let currentLook = options.look || 'ink';
 let currentView = options.view || null;
 let speed = typeof options.speed === 'number' ? options.speed : 1;
 let azimuthOffsetDeg = options.azimuthOffsetDeg || 0;
 let elevOffsetDeg = options.elevOffsetDeg || 0;
 let solved = options.move ? solveMove(normalizeMove(options.move)) : null;
 let time = typeof options.time === 'number'
 ? options.time
 : (prefersReduced && solved ? getDefiningTime(solved) : 0);
 let playing = options.autoplay !== undefined ? Boolean(options.autoplay) : !prefersReduced;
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
 const frame = renderFrameToCanvas(canvas, solved, {
 time,
 look: currentLook,
 view: currentView,
 azimuthOffsetDeg,
 elevOffsetDeg,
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
 }
 function setLook(lookId) {
 currentLook = lookId;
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
 setView,
 setTime,
 setSpeed,
 getSolved: () => solved,
 getCanvas: () => canvas,
 destroy,
 };
}
if (typeof customElements !== 'undefined' && !customElements.get('figure-player')) {
 class FigurePlayerElement extends HTMLElement {
 connectedCallback() {
 if (this._player) return;
 const look = this.getAttribute('look') || 'ink';
 const view = this.getAttribute('view') || null;
 const controls = this.getAttribute('controls') !== 'false';
 const autoplay = this.hasAttribute('paused') ? false : undefined;
 const aspectRatio = this.getAttribute('aspect-ratio') || undefined;
 this._player = mountPlayer(this, { look, view, controls, autoplay, aspectRatio });
 if (this._pendingMove) {
 this._player.setMove(this._pendingMove);
 this._pendingMove = null;
 }
 }
 disconnectedCallback() {
 if (this._player) {
 this._player.destroy();
 this._player = null;
 }
 }
 set move(m) {
 if (this._player) this._player.setMove(m);
 else this._pendingMove = m;
 }
 set look(l) {
 if (this._player) this._player.setLook(l);
 }
 set view(v) {
 if (this._player) this._player.setView(v);
 }
 get player() {
 return this._player;
 }
 }
 customElements.define('figure-player', FigurePlayerElement);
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
    secondaryViewFor,
    registerLook,
    getLook,
    listLooks,
    mountPlayer,
    renderFrameToCanvas,
  };

})(typeof window !== 'undefined' ? window : globalThis);
if (typeof window !== 'undefined') window.FigurePlayer = FigurePlayer;
if (typeof globalThis !== 'undefined') globalThis.FigurePlayer = FigurePlayer;
