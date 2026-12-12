import type { Camera, Projection } from '../camera.js';
import type { Bone } from '../figure.js';
import type { Vec3, Mat3 } from '../math.js';
import type { Focus } from '../move.js';
import type { Context, Mesh, MeshFace, RenderState } from './types.js';

import { m3MulVec, v3Add, v3Dot, v3Norm, v3Cross, v3Sub } from '../math.js';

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
  torso: '#acc5b4',
  pelvis: '#92ad99',
  waist: '#698172',
  head: '#c8dccc',
  nearSide: '#ece7da',
  nearLower: '#f6f2e8',
  farSide: '#829e8d',
  farLower: '#91ab9c',
  joint: '#577061',
  jointFocused: '#ab6b14',
  accentNear: '#f2a633',
  accentNearLower: '#ffc159',
  accentFar: '#bf7b1b',
  accentFarLower: '#d48f2b',
  chair: '#4e7260',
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

const BOX_CORNERS: Vec3[] = [
  [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
  [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1],
];

const BOX_FACES = [
  [4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6],
  [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4],
];

export function meshFace(verts: Vec3[], idx: number[]): MeshFace {
  const [a, b, c] = idx;
  const normal = v3Cross(v3Sub(verts[b], verts[a]), v3Sub(verts[c], verts[b]));
  return { idx, n: v3Norm(normal) };
}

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
  for (const f of faceDefs) {
    const wNormal = m3MulVec(rot, f.n);
    const toCam = v3Sub(camera.pos, worldVerts[f.idx[0]]);
    if (v3Dot(wNormal, toCam) <= 0) continue;

    const pts = f.idx.map((i) => projVerts[i]);
    const light = -0.56 * v3Dot(wNormal, camera.right) + 0.62 * v3Dot(wNormal, camera.up) - 0.55 * v3Dot(wNormal, camera.forward);
    const ndl = Math.max(0, 0.37 + light * 0.63);
    const shade = shadeRange[0] + ndl * (shadeRange[1] - shadeRange[0]);

    faces.push({ pts, color: scaleHexColor(baseColor, shade) });
  }
  return { faces, hull: convexHull2D(projVerts), projVerts };
}

export function buildBoxMesh(half: Vec3, { topScaleX = 1, topScaleZ = 1, botScaleX = 1, botScaleZ = 1 } = {}): Mesh {
  const verts = BOX_CORNERS.map(([sx, sy, sz]): Vec3 => {
    const fx = sy > 0 ? topScaleX : botScaleX;
    const fz = sy > 0 ? topScaleZ : botScaleZ;
    return [sx * half[0] * fx, sy * half[1], sz * half[2] * fz];
  });
  return { verts, faces: BOX_FACES.map(idx => meshFace(verts, idx)) };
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
