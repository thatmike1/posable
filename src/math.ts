export type Vec3 = [number, number, number];
export type Mat3 = [number, number, number, number, number, number, number, number, number];
export type Quat = [number, number, number, number];

// pure 3D math helpers: vectors, 3x3 rotation matrices, quaternions, and YZX Euler angles.
// coordinate system: right-handed, +X = figure's left, +Y = up, +Z = forward (metres).

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
export const EULER_SINGULARITY = 1e-6;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

// --- 3D Vectors ---

export function v3(x = 0, y = 0, z = 0): Vec3 {
  return [x, y, z];
}

export function v3Add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function v3Sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function v3Scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function v3Lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function v3Dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function v3Cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function v3Len(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function v3Dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function v3Norm(a: Vec3): Vec3 {
  const l = v3Len(a);
  if (l < 1e-12) return [0, 0, 0];
  return [a[0] / l, a[1] / l, a[2] / l];
}

// --- 3x3 Rotation Matrices (row-major flat 9-element arrays) ---

export function m3Identity(): Mat3 {
  return [1, 0, 0, 0, 1, 0, 0, 0, 1];
}

export function m3Mul(a: Mat3, b: Mat3): Mat3 {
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

export function m3MulVec(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

export function m3Transpose(m: Mat3): Mat3 {
  return [
    m[0], m[3], m[6],
    m[1], m[4], m[7],
    m[2], m[5], m[8],
  ];
}

export function m3RotX(rad: number): Mat3 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    1, 0, 0,
    0, c, -s,
    0, s, c,
  ];
}

export function m3RotY(rad: number): Mat3 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    c, 0, s,
    0, 1, 0,
    -s, 0, c,
  ];
}

export function m3RotZ(rad: number): Mat3 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    c, -s, 0,
    s, c, 0,
    0, 0, 1,
  ];
}

/**
 * euler angles [rxDeg, ryDeg, rzDeg] applied in Desk Break's YZX order:
 * Y first (twist), then Z (sideways), then X (forward/back) => R = Rx * Rz * Ry.
 */
export function m3FromEulerYZX(rxDeg: number, ryDeg: number, rzDeg: number): Mat3 {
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

/**
 * inverse of m3FromEulerYZX: extracts [rxDeg, ryDeg, rzDeg].
 */
export function m3ToEulerYZX(m: Mat3): Vec3 {
  const sz = clamp(-m[1], -1, 1);
  const rz = Math.asin(sz);
  const cz = Math.cos(rz);
  let rx, ry;
  if (Math.abs(cz) > EULER_SINGULARITY) {
    rx = Math.atan2(m[7], m[4]);
    ry = Math.atan2(m[2], m[0]);
  } else {
    ry = 0;
    rx = Math.atan2(-m[5], m[8]);
  }
  return [rx * RAD, ry * RAD, rz * RAD];
}

/**
 * smallest 3x3 rotation matrix mapping direction a onto direction b.
 */
export function m3Swing(a: Vec3, b: Vec3): Mat3 {
  const u = v3Norm(a);
  const v = v3Norm(b);
  const c = clamp(v3Dot(u, v), -1, 1);
  const ax = v3Cross(u, v);
  const s = v3Len(ax);
  if (s < 1e-8) {
    if (c > 0) return m3Identity();
    // 180 degree flip around any orthogonal axis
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

// --- Quaternions [w, x, y, z] ---

export function quatIdentity(): Quat {
  return [1, 0, 0, 0];
}

export function quatFromM3(m: Mat3): Quat {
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

export function m3FromQuat(q: Quat): Mat3 {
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

export function quatNorm(q: Quat): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  if (l < 1e-12) return [1, 0, 0, 0];
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

export function quatDot(a: Quat, b: Quat): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

export function quatNeg(q: Quat): Quat {
  return [-q[0], -q[1], -q[2], -q[3]];
}

export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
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

export function quatAngleDeg(a: Quat, b: Quat): number {
  const d = Math.abs(clamp(quatDot(a, b), -1, 1));
  return 2 * Math.acos(d) * RAD;
}

// counterclockwise boundary of a set of points in the plane.
export function convexHull2D<T extends { x: number; y: number }>(points: T[]) {
  if (points.length <= 2) return points;
  const pts = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const cross = (o: T, a: T, b: T) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: T[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: T[] = [];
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
