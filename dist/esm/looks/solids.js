import { BONE_OFFSETS } from '../figure.js';
import { m3MulVec, m3Transpose, smoothstep, v3Add, v3Scale, v3Sub } from '../math.js';
import { boneFocusWeight, lerpHexColor, meshFace } from './primitives.js';
export function at(fk, bone, v) {
    return v3Add(fk.worldPos[bone], m3MulVec(fk.worldRot[bone], v));
}
export function colours(state, P) {
    const turn = smoothstep((state.camera.forward[0] - 0.02) / 0.24);
    return (bone, side, lower) => {
        const focus = boneFocusWeight(bone, state);
        const blend = side === 'R' ? 1 - turn : turn;
        const base = lower ? lerpHexColor(P.nearLower, P.farLower, blend) : lerpHexColor(P.nearSide, P.farSide, blend);
        const lit = lower ? lerpHexColor(P.accentNearLower, P.accentFarLower, blend) : lerpHexColor(P.accentNear, P.accentFar, blend);
        return lerpHexColor(base, lit, focus);
    };
}
export const shoe = [
    [-0.080, 0.050, 0.100, 0.055],
    [-0.064, 0.058, 0.112, 0.055],
    [-0.035, 0.056, 0.107, 0.053],
    [-0.011, 0.052, 0.078, 0.025],
    [0.014, 0.041, 0.048, 0.001],
];
export const palm = [
    [-0.142, 0.024, 0.012, 0],
    [-0.116, 0.043, 0.021],
    [-0.067, 0.047, 0.025],
    [-0.024, 0.040, 0.023],
    [0.008, 0.032, 0.021],
];
export const pelvis = [
    [-0.096, 0.119, 0.068],
    [-0.053, 0.161, 0.098],
    [0.006, 0.171, 0.111],
    [0.091, 0.148, 0.094],
    [0.122, 0.134, 0.088],
];
export const chest = [
    [-0.026, 0.143, 0.093],
    [0.049, 0.145, 0.096],
    [0.211, 0.178, 0.108, 0.004],
    [0.315, 0.201, 0.106],
    [0.363, 0.204, 0.090],
    [0.394, 0.184, 0.077],
    [0.419, 0.098, 0.058],
];
export function ellipses(sections, count = 16) {
    return sections.map(([y, x, z, offset = 0]) => Array.from({ length: count }, (_, i) => {
        const t = i * 2 * Math.PI / count;
        return [Math.cos(t) * x, y, Math.sin(t) * z + offset];
    }));
}
export function shoulderFit(fk) {
    const inverse = m3Transpose(fk.worldRot.spine);
    const localShift = (bone) => v3Sub(m3MulVec(inverse, v3Sub(fk.worldPos[bone], fk.worldPos.spine)), BONE_OFFSETS[bone]);
    const l = localShift('armL'), r = localShift('armR');
    if (Math.hypot(...l, ...r) < 0.0001)
        return null;
    return (v) => {
        const weight = smoothstep((v[1] - 0.21) / 0.15) * smoothstep(Math.abs(v[0]) / 0.20);
        return weight === 0 ? v : v3Add(v, v3Scale(v[0] > 0 ? l : r, weight));
    };
}
export function projectRings(state, rings, bone) {
    const { fk, camera } = state;
    const fit = bone === 'spine' && shoulderFit(fk);
    return rings.flatMap(ring => ring.map(v => camera.project(at(fk, bone, fit ? fit(v) : v))));
}
export function fitShirt(fk, mesh) {
    const fit = shoulderFit(fk);
    if (!fit)
        return mesh;
    const verts = mesh.verts.map(fit);
    return { verts, faces: mesh.faces.map(({ idx }) => meshFace(verts, idx)) };
}
export function bevel(sections, cut = 0.26) {
    const corner = 1 - cut;
    const verts = [];
    for (const [y, a, b, z = 0] of sections) {
        for (const [x, v] of [[1, corner], [corner, 1], [-corner, 1], [-1, corner],
            [-1, -corner], [-corner, -1], [corner, -1], [1, -corner]]) {
            verts.push([a * x, y, b * v + z]);
        }
    }
    const faces = [];
    function face(idx) {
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
export function silhouette(hull) {
    const path = new Path2D();
    path.moveTo(hull[0].x, hull[0].y);
    for (let i = 1; i < hull.length; i++)
        path.lineTo(hull[i].x, hull[i].y);
    path.closePath();
    return path;
}
export function pen({ width, height }, P, line) {
    return (c, path, adjacent = [], crease = 0, colour = P.outline) => {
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
