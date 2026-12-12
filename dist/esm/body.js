import { SIDES } from './figure.js';
import { clamp, m3MulVec, m3Transpose, v3Add, v3Dist, v3Dot, v3Len, v3Lerp, v3Scale, v3Sub } from './math.js';
export const HEAD_RADIUS = 0.132;
export const HEAD_OFFSET = [0, 0.186, 0.01];
const CHEST_OFFSET = [0, 0.215, 0];
const CHEST_HALF = [0.196, 0.2, 0.09];
const CHEST_TAPER = [0.8, 1.06];
const PELVIS_OFFSET = [0, 0.015, 0];
const PELVIS_HALF = [0.15, 0.09, 0.085];
const THIGH_R = 0.06;
const SHIN_R = 0.054;
const UPPER_ARM_R = 0.05;
const FOREARM_R = 0.045;
const HAND_R = 0.04;
const HAND_OFFSET = [0, -0.058, 0.012];
export function bodyVolumes(fk) {
    const vols = [
        { id: 'head', type: 'sphere', c: v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, HEAD_OFFSET)), r: HEAD_RADIUS },
        { id: 'chest', type: 'box', c: v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, CHEST_OFFSET)), R: fk.worldRot.spine, half: CHEST_HALF, taper: CHEST_TAPER },
        { id: 'pelvis', type: 'box', c: v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, PELVIS_OFFSET)), R: fk.worldRot.hips, half: PELVIS_HALF },
    ];
    for (const s of SIDES) {
        vols.push({ id: `thigh${s}`, type: 'capsule', a: fk.worldPos[`leg${s}`], b: fk.worldPos[`knee${s}`], r: THIGH_R });
        vols.push({ id: `shin${s}`, type: 'capsule', a: fk.worldPos[`knee${s}`], b: fk.worldPos[`foot${s}`], r: SHIN_R });
    }
    return vols;
}
export function armSpheres(fk, side) {
    const S = fk.worldPos[`arm${side}`];
    const E = fk.worldPos[`elbow${side}`];
    const H = fk.worldPos[`hand${side}`];
    return [
        { part: 'upperArm', p: v3Lerp(S, E, 0.6), r: UPPER_ARM_R },
        { part: 'elbow', p: E, r: UPPER_ARM_R },
        { part: 'forearm', p: v3Lerp(E, H, 0.35), r: FOREARM_R },
        { part: 'forearm', p: v3Lerp(E, H, 0.7), r: FOREARM_R },
        { part: 'hand', p: v3Add(H, m3MulVec(fk.worldRot[`hand${side}`], HAND_OFFSET)), r: HAND_R },
    ];
}
export function closestOnSegment(p, a, b) {
    const ab = v3Sub(b, a);
    const len2 = v3Dot(ab, ab);
    const t = len2 > 1e-12 ? Math.max(0, Math.min(1, v3Dot(v3Sub(p, a), ab) / len2)) : 0;
    return v3Add(a, v3Scale(ab, t));
}
export function segmentDistance(a, b, c, d) {
    const u = v3Sub(b, a), v = v3Sub(d, c), w = v3Sub(c, a);
    const uu = v3Dot(u, u), vv = v3Dot(v, v), uv = v3Dot(u, v);
    if (!uu)
        return v3Dist(a, closestOnSegment(a, c, d));
    if (!vv)
        return v3Dist(c, closestOnSegment(c, a, b));
    const uw = v3Dot(u, w), vw = v3Dot(v, w);
    const det = uu * vv - uv * uv;
    const s = det > Number.EPSILON * uu * vv ? clamp((uw * vv - uv * vw) / det, 0, 1) : 0;
    const t = clamp((s * uv - vw) / vv, 0, 1);
    const nearest = clamp((uw + t * uv) / uu, 0, 1);
    return v3Dist(v3Lerp(a, b, nearest), v3Lerp(c, d, t));
}
export function volumeDistance(p, vol) {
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
    const outside = [Math.max(0, q[0]), Math.max(0, q[1]), Math.max(0, q[2])];
    const outLen = v3Len(outside);
    let nLocal;
    let dist;
    if (outLen > 0) {
        dist = outLen;
        const component = (i) => (outside[i] / outLen) * Math.sign(local[i] || 1);
        nLocal = [component(0), component(1), component(2)];
    }
    else {
        let axis = 0;
        if (q[1] > q[axis])
            axis = 1;
        if (q[2] > q[axis])
            axis = 2;
        dist = q[axis];
        nLocal = [0, 0, 0];
        nLocal[axis] = Math.sign(local[axis] || 1);
    }
    return { dist, normal: m3MulVec(vol.R, nLocal), core: vol.c };
}
export function armPenetration(fk, side, { vols = bodyVolumes(fk) } = {}) {
    let worst = null;
    for (const s of armSpheres(fk, side)) {
        for (const vol of vols) {
            const { dist, normal, core } = volumeDistance(s.p, vol);
            const depth = s.r - dist;
            if (depth <= 0 || (worst && depth <= worst.depth))
                continue;
            worst = { depth, part: s.part, against: vol.id, point: s.p, normal, core, shape: vol.type };
        }
    }
    return worst;
}
export function quatAxisAngle(axis, angle) {
    const h = angle / 2;
    const s = Math.sin(h);
    return [Math.cos(h), axis[0] * s, axis[1] * s, axis[2] * s];
}
