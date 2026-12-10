// Shared 3D-to-2D projection primitives used by Look adapters:
// perspective studio floor grid, contact shadows, chair prop, oriented 3D boxes,
// rounded 3D capsules, and spheres with depth sorting and Lambert lighting.

import { m3MulVec, v3Add, v3Cross, v3Dot, v3Norm, v3Sub } from '../math.js';
import { SEAT_HEIGHT } from '../figure.js';

const LIGHT_DIR = v3Norm([0.38, 0.82, 0.44]);

// 6 faces of a unit box [-1, 1]^3 with outward normals and CCW winding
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

/**
 * Project a 3D oriented box into visible 2D faces with Lambert light factor [0..1].
 */
export function buildBoxFaces(center, rot, halfSize, camera, baseColor, shadeRange = [0.76, 1.08]) {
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

  // Optional subtle exercise mat rectangle for floor moves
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

  // Subtle Repio-style perspective tile grid around figure footprint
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

  // Soft contact shadows under feet, knees, hands, and hips when close to y = 0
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

/**
 * Draw a simple geometric chair for `seated: true` moves (seat top at SEAT_HEIGHT = 0.45m).
 */
export function buildChairPrimitives(camera, color = '#d6dce4', outline = '#26303d') {
  const id = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const parts = [
    // Seat slab
    { c: [0, SEAT_HEIGHT - 0.02, -0.10], h: [0.23, 0.02, 0.22] },
    // Backrest
    { c: [0, SEAT_HEIGHT + 0.25, -0.31], h: [0.22, 0.24, 0.02] },
    // 4 legs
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

/**
 * Draw a 2D convex hull polygon (used for smooth outlined 3D blocks).
 */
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

/**
 * Trace a rounded polygon path with corner radius `r`.
 */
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

/**
 * Scale a #rrggbb hex colour by brightness multiplier `factor`.
 */
export function scaleHexColor(hex, factor) {
  const clean = hex.replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Check if a bone (or its limb chain) is highlighted by the move's `focus` list.
 */
export function isBoneFocused(bone, focusList) {
  if (!focusList || focusList.length === 0) return false;
  for (const f of focusList) {
    if (f === bone) return true;
    // Allow shorthand like "armL" to highlight armL + elbowL + handL, "legR" -> legR + kneeR + footR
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
