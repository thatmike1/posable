import type { Projection } from '../camera.js';
import { BONE_OFFSETS, type Bone, type FK, type Side } from '../figure.js';
import { convexHull2D, m3MulVec, m3Transpose, smoothstep, v3Add, v3Scale, v3Sub, type Vec3 } from '../math.js';
import { boneFocusWeight, lerpHexColor, meshFace, type Palette } from './primitives.js';
import type { Context, Mesh, MeshFace, RenderState } from './types.js';

export function at(fk: FK, bone: Bone, v: Vec3) {
  return v3Add(fk.worldPos[bone], m3MulVec(fk.worldRot[bone], v));
}

// keep the left and right colours stable during a move. the side in light
// changes only when the camera crosses to the other side of the figure.
export function colours(state: RenderState, P: Palette) {
  const turn = smoothstep((state.camera.forward[0] - 0.02) / 0.24);
  return (bone: Bone, side: Side, lower: boolean) => {
    const focus = boneFocusWeight(bone, state);
    const blend = side === 'R' ? 1 - turn : turn;
    const base = lower ? lerpHexColor(P.nearLower, P.farLower, blend) : lerpHexColor(P.nearSide, P.farSide, blend);
    const lit = lower ? lerpHexColor(P.accentNearLower, P.accentFarLower, blend) : lerpHexColor(P.accentNear, P.accentFar, blend);
    return lerpHexColor(base, lit, focus);
  };
}

type Ring = [y: number, xRadius: number, zRadius: number, z?: number, x?: number];
export const shoe: Ring[] = [
  [-0.080, 0.050, 0.100, 0.055],
  [-0.064, 0.058, 0.112, 0.055],
  [-0.035, 0.056, 0.107, 0.053],
  [-0.011, 0.052, 0.078, 0.025],
  [ 0.014, 0.041, 0.048, 0.001],
];
export const palm: Ring[] = [
  [-0.142, 0.024, 0.012, 0],
  [-0.116, 0.043, 0.021],
  [-0.067, 0.047, 0.025],
  [-0.024, 0.040, 0.023],
  [ 0.008, 0.032, 0.021],
];
export const pelvis: Ring[] = [
  [-0.096, 0.119, 0.068],
  [-0.053, 0.161, 0.098],
  [ 0.006, 0.171, 0.111],
  [ 0.091, 0.148, 0.094],
  [ 0.122, 0.134, 0.088],
];
export const chest: Ring[] = [
  [-0.026, 0.143, 0.093],
  [ 0.042, 0.149, 0.096],
  [ 0.109, 0.158, 0.101, 0.002],
  [ 0.176, 0.171, 0.106, 0.003],
  [ 0.245, 0.187, 0.108, 0.004],
  [ 0.315, 0.201, 0.106],
  [ 0.363, 0.204, 0.090],
  [ 0.394, 0.184, 0.077],
  [ 0.419, 0.098, 0.058],
];
export function ellipses(sections: Ring[], count = 16) {
  return sections.map(([y, x, z, offset = 0, dx = 0]) =>
    Array.from({ length: count }, (_, i): Vec3 => {
      const t = i * 2 * Math.PI / count;
      return [Math.cos(t) * x + dx, y, Math.sin(t) * z + offset];
    }));
}

// the collar and outside edge follow an offset shoulder. the middle of
// the chest stays put and the influence fades out toward the waist.
export function shirtFit(fk: FK) {
  const inverse = m3Transpose(fk.worldRot.spine);
  const localShift = (bone: 'armL' | 'armR') =>
    v3Sub(m3MulVec(inverse, v3Sub(fk.worldPos[bone], fk.worldPos.spine)), BONE_OFFSETS[bone]);
  const l = localShift('armL'), r = localShift('armR');
  // the parent's vertical axis in chest space sets the tangent at the
  // waist. ease toward the upper spine and leave both sockets fixed.
  const rel = fk.localRot.spine;
  const bend = Math.hypot(rel[3], rel[5]);
  const amount = Math.min(0.085, 0.05 / Math.max(0.1, bend)) * smoothstep((bend - 0.12) / 0.24);
  const above = Math.min(fk.worldPos.spine[1], fk.worldPos.neck[1]) > 0.32;
  if (above && !amount && Math.hypot(...l, ...r) < 0.0001) return null;
  return (v: Vec3) => {
    const weight = smoothstep((v[1] - 0.21) / 0.15) * smoothstep(Math.abs(v[0]) / 0.20);
    const u = Math.max(0, Math.min(1, v[1] / 0.36));
    const offset = amount * 4 * u * (1 - u);
    const q: Vec3 = [v[0] + rel[3] * offset, v[1], v[2] + rel[5] * offset];
    const part = weight === 0 ? q : v3Add(q, v3Scale(v[0] > 0 ? l : r, weight));
    if (above) return part;
    // compress the cloth at the mat, e.g. when rolling onto the shoulders.
    const height = at(fk, 'spine', part)[1];
    if (height >= 0) return part;
    const matrix = fk.worldRot.spine;
    return v3Sub(part, v3Scale([matrix[3], matrix[4], matrix[5]], height));
  };
}

export function projectRings(state: RenderState, rings: Vec3[][], bone: Bone) {
  const { fk, camera } = state;
  const fit = bone === 'spine' && shirtFit(fk);
  return rings.flatMap(ring => ring.map(v => camera.project(at(fk, bone, fit ? fit(v) : v))));
}

export function fitShirt(fk: FK, mesh: Mesh) {
  const fit = shirtFit(fk);
  if (!fit) return mesh;
  const verts = mesh.verts.map(fit);
  return { verts, faces: mesh.faces.map(({ idx }) => meshFace(verts, idx)) };
}

// a stack of bevelled rectangular sections. local +Y runs toward the
// shoulder. assemble the static pieces once, including outward normals.
export function bevel(sections: Ring[], cut = 0.26, frontCut = cut): Mesh {
  const corner = 1 - cut, front = 1 - frontCut;
  const verts: Vec3[] = [];
  for (const [y, a, b, z = 0, dx = 0] of sections) {
    for (const [x, v] of [[1, corner], [front, 1], [-front, 1], [-1, corner],
      [-1, -corner], [-corner, -1], [corner, -1], [1, -corner]]) {
      verts.push([a * x + dx, y, b * v + z]);
    }
  }
  const faces: MeshFace[] = [];
  function face(idx: number[]) {
    faces.push(meshFace(verts, idx));
  }
  const last = verts.length - 8;
  face([0, 1, 2, 3, 4, 5, 6, 7]);
  face([7, 6, 5, 4, 3, 2, 1, 0].map(i => i + last));
  for (let k = 0; k < last; k += 8) {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      face([k + i, k + 8 + i, k + 8 + j, k + j]);
    }
  }
  return { verts, faces };
}

export function silhouette(hull: Projection[]) {
  const path = new Path2D();
  path.moveTo(hull[0].x, hull[0].y);
  for (let i = 1; i < hull.length; i++) path.lineTo(hull[i].x, hull[i].y);
  path.closePath();
  return path;
}

// use the union of adjacent projected cross-sections. the convex hull of
// the whole shirt would draw a straight line across an arch in the back.
export function sectionPath(points: Projection[], count: number) {
  const shape = new Path2D();
  for (let i = count; i < points.length; i += count) {
    shape.addPath(silhouette(convexHull2D(points.slice(i - count, i + count))));
  }
  return shape;
}

// outline only the outside of a continuous limb. keep a faint crease
// between the two pieces so that a bent elbow or knee still reads.
export function pen({ width, height }: RenderState, P: Palette, line: number) {
  return (c: Context, path: Path2D, adjacent: Path2D[] = [], crease = 0, colour = P.outline) => {
    c.save();
    c.lineWidth = line * 2;
    c.lineJoin = 'round';
    if (crease) {
      c.strokeStyle = colour;
      c.globalAlpha = crease;
      c.stroke(path);
      c.globalAlpha = 1;
    }
    for (const next of adjacent) {
      const mask = new Path2D(next);
      mask.rect(0, 0, width, height);
      c.clip(mask, 'evenodd');
    }
    c.strokeStyle = P.outline;
    c.stroke(path);
    c.restore();
  };
}
