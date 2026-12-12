import type { Camera, Projection } from '../camera.js';
import type { Bone, FK, Side } from '../figure.js';
import type { Vec3, Mat3 } from '../math.js';
import type { Focus, NormalizedMove } from '../move.js';
import { supportSurface } from '../support.js';
import type { Context, Drawable, Mesh, MeshFace, RenderState } from './types.js';

// shared 3D-to-2D projection primitives & palettes used by Look adapters:
// perspective studio floor grid, contact shadows, chair prop, oriented 3D boxes,
// tapered prisms, chamfered polyhedra, octagonal joint drums, and shading helpers.

import { m3MulVec, v3Add, v3Dot, v3Norm, v3Sub } from '../math.js';
import { SEAT_HEIGHT } from '../figure.js';

export const LIGHT_DIR = v3Norm([0.36, 0.84, 0.42]);

// shared warm stone & terracotta palette (blocky's current default until Mike picks from palettes.html)
export const WARM_PALETTE = {
  id: 'warm',
  name: 'Warm stone & terracotta',
  mode: 'light' as const,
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

export type Palette = Omit<typeof WARM_PALETTE, 'mode'> & { mode: 'light' | 'dark' };
export type PaletteOverrides = Partial<Palette> & { base?: string };
export type PaletteInput = string | PaletteOverrides | null;
export type PaletteKey = Exclude<keyof Palette, 'id' | 'mode' | 'name' | 'summary'>;

// round's current default botanical-mineral studio palette
export const SAGE_PALETTE: Palette = {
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

// portfolio Aubergine — derived from job-stuff/portfolio/src/styles.css :root[data-ground='aubergine']
// black-plum ink (--bg / --surface), eggshell body (--ink / --ink-2 / --muted), electric raspberry accent (--rasp)
export const AUBERGINE_PALETTE: Palette = {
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

// pine ink & marigold — calm dark evergreen studio with sunlit marigold focus
export const FOREST_PALETTE: Palette = {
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

// charcoal & coral-rose — neutral gallery-dark studio with vivid coral-rose focus
export const INK_PALETTE: Palette = {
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

// newsprint & crimson — crisp achromatic drafting manual with surgical crimson focus
export const GRAPHITE_PALETTE: Palette = {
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

// botanical mist & emerald — soft sage-tinted paper, eucalyptus-stone figure, vivid emerald focus
export const LINEN_PALETTE: Palette = {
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

// blush chalk & mulberry — pale dusty-lilac studio paper, warm plum-taupe figure, rich mulberry focus
export const SANDSTONE_PALETTE: Palette = {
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

export const PALETTES: Record<string, Palette> = {
  warm: WARM_PALETTE,
  sage: SAGE_PALETTE,
  aubergine: AUBERGINE_PALETTE,
  forest: FOREST_PALETTE,
  ink: INK_PALETTE,
  graphite: GRAPHITE_PALETTE,
  linen: LINEN_PALETTE,
  sandstone: SANDSTONE_PALETTE,
};

// every colour a look reads from a palette; a custom palette may give any subset and
// inherits the rest from its `base` palette (default: warm)
export const PALETTE_KEYS = Object.keys(WARM_PALETTE).filter((k): k is PaletteKey => !['id', 'name', 'mode', 'summary'].includes(k));

const resolvedCache = new WeakMap<PaletteOverrides, Palette>();

/**
 * resolve a palette id or palette object to a complete palette.
 * objects are filled from `PALETTES[obj.base]` (or warm) for any key they leave out,
 * so `{ base: 'sandstone', accentNear: '#c2410c' }` is a valid palette.
 */
export function getPalette(id: PaletteOverrides): Palette;
export function getPalette(id?: PaletteInput): Palette | null;
export function getPalette(id?: PaletteInput): Palette | null {
  if (id && typeof id === 'object') {
    const cached = resolvedCache.get(id);
    if (cached) return cached;
    const base = (id.base && getPalette(id.base)) || WARM_PALETTE;
    const full = { ...base, id: id.id || `${base.id}-custom`, name: id.name || id.id || `${base.name} (custom)`, summary: '', ...id };
    resolvedCache.set(id, full);
    return full;
  }
  return id && Object.prototype.hasOwnProperty.call(PALETTES, id) ? PALETTES[id] : null;
}

/**
 * add a palette to the registry so looks, players and `<posable-player palette="...">` can use it by id.
 * missing colours come from `palette.base` (or warm). Returns the completed palette.
 */
export function registerPalette(palette: PaletteOverrides & { id: string }) {
  if (!palette || typeof palette !== 'object' || !palette.id) {
    throw new Error('Palette must be an object with an id');
  }
  const full = getPalette({ ...palette });
  Object.defineProperty(PALETTES, palette.id, { value: full, enumerable: true, writable: true, configurable: true });
  return full;
}

export function listPalettes() {
  return Object.values(PALETTES);
}

export function resolvePalette(paletteOrId: PaletteInput, fallback: Palette = WARM_PALETTE) {
  return getPalette(paletteOrId) || fallback;
}

export const BOX_CORNERS: Vec3[] = [
  [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
  [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1],
];

const BOX_FACES: MeshFace[] = [
  { idx: [4, 5, 6, 7], n: [ 0,  0,  1] }, // +Z front
  { idx: [1, 0, 3, 2], n: [ 0,  0, -1] }, // -Z back
  { idx: [5, 1, 2, 6], n: [ 1,  0,  0] }, // +X left
  { idx: [0, 4, 7, 3], n: [-1,  0,  0] }, // -X right
  { idx: [7, 6, 2, 3], n: [ 0,  1,  0] }, // +Y top
  { idx: [0, 1, 5, 4], n: [ 0, -1,  0] }, // -Y bottom
];

/**
 * project a generic convex mesh ({ verts, faces }) into camera-culled, Lambert-shaded 2D polygons.
 * each face is { idx: number[], n: [nx, ny, nz] }.
 */
export function projectMesh(
  center: Vec3, rot: Mat3, verts: Vec3[], faceDefs: MeshFace[], camera: Camera, baseColor: string,
  shadeRange = [0.74, 1.12],
) {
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
    const faceCenter: Vec3 = [cx / nIdx, cy / nIdx, cz / nIdx];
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
 * build a 3D oriented box (optionally tapered wider at top than bottom via `topScaleX`, `topScaleZ`).
 */
export function buildBoxMesh(half: Vec3, { topScaleX = 1, topScaleZ = 1, botScaleX = 1, botScaleZ = 1 } = {}): Mesh {
  const verts = BOX_CORNERS.map(([sx, sy, sz]): Vec3 => {
    const fx = sy > 0 ? topScaleX : botScaleX;
    const fz = sy > 0 ? topScaleZ : botScaleZ;
    return [sx * half[0] * fx, sy * half[1], sz * half[2] * fz];
  });
  return { verts, faces: BOX_FACES };
}

/**
 * build an 8-sided (octagonal) prism along local X, Y, or Z — ideal for clean joint drums & chamfered limbs.
 */
export function buildOctagonPrismMesh(radiusA: number, radiusB: number, halfLen: number, axis: 'x' | 'y' | 'z' = 'x'): Mesh {
  const N = 8;
  const ringPos: Vec3[] = [];
  const ringNeg: Vec3[] = [];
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
  const faces: MeshFace[] = [];

  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const a = ((i + 1) / N) * Math.PI * 2;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    let n: Vec3;
    if (axis === 'x') n = [0, nx, ny];
    else if (axis === 'y') n = [nx, 0, ny];
    else n = [nx, ny, 0];
    // outward winding
    if (axis === 'y') {
      faces.push({ idx: [i, j, N + j, N + i], n });
    } else if (axis === 'x') {
      faces.push({ idx: [i, N + i, N + j, j], n });
    } else {
      faces.push({ idx: [i, j, N + j, N + i], n });
    }
  }
  // end caps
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
 * build a sculpted 26-face chamfered head polyhedron (octagonal crown + mid band + tapered jaw).
 * reads as an intentional carved architectural head from every angle, never a loose cube.
 */
export function buildSculptedHeadMesh(rx = 0.118, ry = 0.132, rz = 0.124): Mesh {
  const N = 8;
  const rings = [
    { y: -ry,        s: 0.56 }, // chin/jaw cap
    { y: -ry * 0.52, s: 0.94 }, // lower cheek ring
    { y:  ry * 0.48, s: 1.00 }, // temple ring
    { y:  ry,        s: 0.62 }, // crown cap
  ];

  const verts: Vec3[] = [];
  for (const r of rings) {
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * Math.PI * 2;
      verts.push([Math.cos(a) * rx * r.s, r.y, Math.sin(a) * rz * r.s]);
    }
  }

  const faces: MeshFace[] = [];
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
  // bottom cap & top cap
  faces.push({ idx: [7, 6, 5, 4, 3, 2, 1, 0], n: [0, -1, 0] });
  faces.push({ idx: [24, 25, 26, 27, 28, 29, 30, 31], n: [0, 1, 0] });
  return { verts, faces };
}

/**
 * project a plain oriented box (convenience helper for chair & simple parts).
 */
export function buildBoxFaces(center: Vec3, rot: Mat3, halfSize: Vec3, camera: Camera, baseColor: string, shadeRange = [0.76, 1.08]) {
  const mesh = buildBoxMesh(halfSize);
  return projectMesh(center, rot, mesh.verts, mesh.faces, camera, baseColor, shadeRange).faces;
}

/**
 * draw a perspective studio floor grid & soft ground shadows directly on y = 0.
 */
export function drawFloorAndShadows(ctx: Context, fk: FK, camera: Camera, opts: {
  gridColor?: string; axisColor?: string; shadowColor?: string; matColor?: string | null; matBorder?: string | null;
} = {}) {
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
    const plane: Vec3[] = [
      [cx - 0.56, 0.001, cz - 0.96],
      [cx + 0.56, 0.001, cz - 0.96],
      [cx + 0.56, 0.001, cz + 0.96],
      [cx - 0.56, 0.001, cz + 0.96],
    ];
    const corners = plane.map((p) => camera.project(p));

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

  const shadowBones: { bone: Bone; r: number; maxH: number }[] = [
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

// keep the support fixed in the scene even as the pelvis moves off the cushion.
export function buildSupport(camera: Camera, move: NormalizedMove, color: string, outline: string): Drawable[] {
  const surface = supportSurface(move);
  if (!surface) return [];
  const { kind, rotation, centerX, halfWidth, height, back, front } = surface;
  const drawables: Drawable[] = [];

  function part(local: Vec3, half: Vec3, tone = 1, rounding = 0, behind = 0.045) {
    const center = m3MulVec(rotation, [local[0] + centerX, local[1], local[2]]);
    const mesh = buildBoxMesh(half);
    const base = scaleHexColor(color, tone);
    const { faces, hull } = projectMesh(center, rotation, mesh.verts, mesh.faces, camera, base, [0.83, 1.08]);
    const p = camera.project(center);
    drawables.push({
      depth: p.depth + behind,
      draw(ctx) {
        ctx.save();
        ctx.lineJoin = 'round';
        if (rounding) traceRoundedPoly(ctx, hull, rounding * p.scale);
        else tracePoly(ctx, hull);
        ctx.fillStyle = base;
        ctx.fill();
        ctx.clip();
        for (const f of faces) {
          tracePoly(ctx, f.pts);
          ctx.fillStyle = f.color;
          ctx.fill();
        }
        ctx.restore();
        ctx.save();
        if (rounding) traceRoundedPoly(ctx, hull, rounding * p.scale);
        else tracePoly(ctx, hull);
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(0.9, Math.min(1.5, p.scale * 0.006));
        ctx.globalAlpha = 0.69;
        ctx.strokeStyle = outline;
        ctx.stroke();
        ctx.restore();
      },
    });
  }

  const middle = (front + back) / 2;
  const halfDepth = (front - back) / 2;
  if (kind === 'couch') {
    part([0, 0.052, middle], [halfWidth - 0.09, 0.052, halfDepth - 0.075], 0.71);
    part([0, 0.19, middle], [halfWidth - 0.015, 0.128, halfDepth - 0.02], 0.91, 0.025);
    part([0, height - 0.07, middle], [halfWidth, 0.07, halfDepth], 1, 0.038, 0.14);
    return drawables;
  }
  const rail = kind === 'chair-back';
  const z = rail ? middle + 0.22 : middle;
  const depth = rail ? 0.23 : halfDepth;
  const width = rail ? 0.25 : halfWidth;
  const legHeight = SEAT_HEIGHT - 0.045;
  for (const side of [-1, 1]) {
    const x = side * (width - 0.04);
    part([x, legHeight / 2, z + depth - 0.04], [0.019, legHeight / 2, 0.019], 0.88);
    part([x, legHeight / 2, z - depth + 0.04], [0.019, legHeight / 2, 0.019], 0.88);
    if (kind !== 'stool') {
      const high = rail ? height - 0.03 : 0.87;
      part([x, (high + legHeight) / 2, z - depth + 0.01], [0.017, (high - legHeight) / 2, 0.016], 0.88);
    }
  }
  part([0, SEAT_HEIGHT - 0.0225, z], [width, 0.0225, depth], 1, 0.012, 0.09);
  if (rail) part([0, height - 0.048, middle], [halfWidth, 0.048, halfDepth], 1, 0.014, 0.15);
  else if (kind === 'chair') part([0, 0.83, back + 0.015], [width - 0.015, 0.112, 0.021], 1, 0.02);
  return drawables;
}

export function convexHull2D(points: Projection[]) {
  if (points.length <= 3) return points;
  const pts = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const cross = (o: Projection, a: Projection, b: Projection) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Projection[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Projection[] = [];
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

export function tracePoly(ctx: Context, pts: Projection[]) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

export function traceRoundedPoly(ctx: Context, pts: Projection[], r: number) {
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

export function scaleHexColor(hex: string, factor: number) {
  const clean = hex.replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function lerpHexColor(hexA: string, hexB: string, t: number) {
  if (t <= 0.001) return hexA;
  if (t >= 0.999) return hexB;
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  const r = Math.round(parseInt(a.slice(0, 2), 16) * (1 - t) + parseInt(b.slice(0, 2), 16) * t);
  const g = Math.round(parseInt(a.slice(2, 4), 16) * (1 - t) + parseInt(b.slice(2, 4), 16) * t);
  const bl = Math.round(parseInt(a.slice(4, 6), 16) * (1 - t) + parseInt(b.slice(4, 6), 16) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function boneFocusWeight(bone: Bone, state: RenderState) {
  const fw = state.frame && state.frame.focusWeights;
  if (fw) return fw[bone] || 0;
  return isBoneFocused(bone, state.focus) ? 1 : 0;
}

export function isBoneFocused(bone: Bone, focusList: Focus[] | null) {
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
 * visual lateral offset for hip/leg attachment so legs read with natural, sturdy stance width
 * without altering the underlying 15-bone Desk Break skeleton.
 */
export function visualHipOffset(fk: FK, side: Side) {
  const sx = side === 'L' ? 0.022 : -0.022;
  return m3MulVec(fk.worldRot.hips, [sx, 0, 0]);
}

export function visualShoulderOffset(fk: FK, side: Side) {
  const sx = side === 'L' ? 0.015 : -0.015;
  return m3MulVec(fk.worldRot.spine, [sx, 0, 0]);
}
