import { SEAT_HEIGHT } from './figure.js';
import { m3FromEulerYZX, m3MulVec, m3Transpose, v3Sub } from './math.js';
export const SUPPORTS = ['chair', 'stool', 'couch', 'chair-back'];
export function isSupport(value) {
    return SUPPORTS.some((s) => s === value);
}
export function supportSurface(move) {
    const kind = move.support;
    if (!kind)
        return null;
    const yaw = kind === 'chair-back' ? move.poses[0].rotDeg.hips?.[1] ?? 0 : 0;
    const rotation = m3FromEulerYZX(0, yaw, 0);
    switch (kind) {
        case 'chair-back': {
            const hands = new Set(move.poses.flatMap((p) => p.contacts ?? move.contacts ?? []));
            const centerX = 0.45 * (Number(hands.has('supportHandL')) - Number(hands.has('supportHandR')));
            return { kind, rotation, centerX, height: 1.05, halfWidth: 0.29, back: 0.35, front: 0.41 };
        }
        case 'couch': return { kind, rotation, centerX: 0, height: SEAT_HEIGHT, halfWidth: 0.58, back: -0.5, front: 0.09 };
        case 'stool': return { kind, rotation, centerX: 0, height: SEAT_HEIGHT, halfWidth: 0.28, back: -0.29, front: 0.14 };
        case 'chair': return { kind, rotation, centerX: 0, height: SEAT_HEIGHT, halfWidth: 0.26, back: -0.33, front: 0.13 };
    }
}
export const PALM = [0, -0.06, -0.025];
export function braceHand(surface, wrist, orientation) {
    const rail = surface.kind === 'chair-back';
    const span = Math.hypot(orientation[1], orientation[7]);
    const x = rail || span < 1e-6 ? surface.rotation[2] : -orientation[1] / span;
    const z = rail || span < 1e-6 ? surface.rotation[8] : -orientation[7] / span;
    const rot = [z, -x, 0, 0, 0, 1, -x, -z, 0];
    const pos = [wrist[0], surface.height - PALM[2], wrist[2]];
    if (rail) {
        const local = m3MulVec(m3Transpose(surface.rotation), wrist);
        const center = m3MulVec(surface.rotation, [local[0], surface.height, (surface.front + surface.back) / 2]);
        return { pos: v3Sub(center, m3MulVec(rot, PALM)), rot };
    }
    return { pos, rot };
}
export function distanceOutside(surface, world) {
    const [x, , z] = m3MulVec(m3Transpose(surface.rotation), world);
    return Math.hypot(Math.max(0, Math.abs(x - surface.centerX) - surface.halfWidth), Math.max(0, surface.back - z, z - surface.front));
}
