// Shared 3D-to-2D projection primitives & palettes used by Look adapters:
// perspective studio floor grid, contact shadows, chair prop, oriented 3D boxes,
// tapered prisms, chamfered polyhedra, octagonal joint drums, and shading helpers.

import { m3MulVec, v3Add, v3Dot, v3Norm, v3Sub } from '../math.js';
import { SEAT_HEIGHT } from '../figure.js';

export const LIGHT_DIR = v3Norm([0.36, 0.84, 0.42]);

// Shared warm stone & terracotta palette (blocky's default, and available to round for shape-only comparison)
export const WARM_PALETTE = {
  id: 'warm',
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

// Round's own calm botanical-mineral studio palette (distinct from Repio's grey/blue/black)
export const SAGE_PALETTE = {
  id: 'sage',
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

export const BOX_CORNERS = [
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

/**
 * Project a generic convex mesh ({ verts, faces }) into camera-culled, Lambert-shaded 2D polygons.
 * Each face is { idx: number[], n: [nx, ny, nz] }.
 */
export function projectMesh(center, rot, verts, faceDefs, camera, baseColor, shadeRange = [0.74, 1.12]) {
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

/**
 * Build a 3D oriented box (optionally tapered wider at top than bottom via `topScaleX`, `topScaleZ`).
 */
export function buildBoxMesh(half, { topScaleX = 1, topScaleZ = 1, botScaleX = 1, botScaleZ = 1 } = {}) {
  const verts = BOX_CORNERS.map(([sx, sy, sz]) => {
    const fx = sy > 0 ? topScaleX : botScaleX;
    const fz = sy > 0 ? topScaleZ : botScaleZ;
    return [sx * half[0] * fx, sy * half[1], sz * half[2] * fz];
  });
  return { verts, faces: BOX_FACES };
}

/**
 * Build an 8-sided (octagonal) prism along local X, Y, or Z — ideal for clean joint drums & chamfered limbs.
 */
export function buildOctagonPrismMesh(radiusA, radiusB, halfLen, axis = 'x') {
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
    // Outward winding
    if (axis === 'y') {
      faces.push({ idx: [i, j, N + j, N + i], n });
    } else if (axis === 'x') {
      faces.push({ idx: [i, N + i, N + j, j], n });
    } else {
      faces.push({ idx: [i, j, N + j, N + i], n });
    }
  }
  // End caps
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

/**
 * Build a sculpted 26-face chamfered head polyhedron (octagonal crown + mid band + tapered jaw).
 * Reads as an intentional carved architectural head from every angle, never a loose cube.
 */
export function buildSculptedHeadMesh(rx = 0.118, ry = 0.132, rz = 0.124) {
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
  // Bottom cap & top cap
  faces.push({ idx: [7, 6, 5, 4, 3, 2, 1, 0], n: [0, -1, 0] });
  faces.push({ idx: [24, 25, 26, 27, 28, 29, 30, 31], n: [0, 1, 0] });
  return { verts, faces };
}

/**
 * Project a plain oriented box (convenience helper for chair & simple parts).
 */
export function buildBoxFaces(center, rot, halfSize, camera, baseColor, shadeRange = [0.76, 1.08]) {
  const mesh = buildBoxMesh(halfSize);
  return projectMesh(center, rot, mesh.verts, mesh.faces, camera, baseColor, shadeRange).faces;
}

/**
 * Draw a perspective studio floor grid & soft ground shadows directly on y = 0.
 */
export function drawFloorAndShadows(ctx, fk, camera, opts = {}) {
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

/**
 * Draw a simple geometric chair for `seated: true` moves (seat top at SEAT_HEIGHT = 0.45m).
 */
export function buildChairPrimitives(camera, color = '#d8d0c4', outline = '#2b2622') {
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

export function convexHull2D(points) {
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

export function tracePoly(ctx, pts) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

export function traceRoundedPoly(ctx, pts, r) {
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

export function scaleHexColor(hex, factor) {
  const clean = hex.replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function lerpHexColor(hexA, hexB, t) {
  if (t <= 0.001) return hexA;
  if (t >= 0.999) return hexB;
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  const r = Math.round(parseInt(a.slice(0, 2), 16) * (1 - t) + parseInt(b.slice(0, 2), 16) * t);
  const g = Math.round(parseInt(a.slice(2, 4), 16) * (1 - t) + parseInt(b.slice(2, 4), 16) * t);
  const bl = Math.round(parseInt(a.slice(4, 6), 16) * (1 - t) + parseInt(b.slice(4, 6), 16) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function boneFocusWeight(bone, state) {
  const fw = state.frame && state.frame.focusWeights;
  if (fw) return fw[bone] || 0;
  return isBoneFocused(bone, state.focus) ? 1 : 0;
}

export function isBoneFocused(bone, focusList) {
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

/**
 * Visual lateral offset for hip/leg attachment so legs read with natural, sturdy stance width
 * without altering the underlying 15-bone Desk Break skeleton.
 */
export function visualHipOffset(fk, side) {
  const sx = side === 'L' ? 0.022 : -0.022;
  return m3MulVec(fk.worldRot.hips, [sx, 0, 0]);
}

export function visualShoulderOffset(fk, side) {
  const sx = side === 'L' ? 0.015 : -0.015;
  return m3MulVec(fk.worldRot.spine, [sx, 0, 0]);
}
