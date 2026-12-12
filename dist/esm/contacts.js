import { PALM } from './support.js';
import { CONTACT_POINTS } from './figure.js';
import { m3MulVec, v3Add } from './math.js';
export const CONTACTS = [
    'footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR', 'hips',
    'footPivotL', 'footPivotR', 'supportHandL', 'supportHandR',
];
export function contactBone(contact) {
    if (contact === 'footPivotL')
        return 'footL';
    if (contact === 'footPivotR')
        return 'footR';
    if (contact === 'supportHandL')
        return 'handL';
    if (contact === 'supportHandR')
        return 'handR';
    return contact;
}
export function pivotOffset(foot, rotation, original) {
    const corner = (rotation[5] < 0 ? 2 : 0) + (rotation[3] < 0 ? 0 : 1);
    const local = CONTACT_POINTS[foot][corner];
    const p = m3MulVec(rotation, local);
    const length = Math.hypot(original[0], original[6]);
    const x = length < 1e-6 ? 1 : original[0] / length;
    const z = length < 1e-6 ? 0 : original[6] / length;
    return [p[0] - x * local[0] + z * local[2], p[1], p[2] - z * local[0] - x * local[2]];
}
export function contactOrigin(fk, contact, original) {
    const bone = contactBone(contact);
    const pos = fk.worldPos[bone];
    if (contact === 'footPivotL' || contact === 'footPivotR') {
        const foot = contact === 'footPivotL' ? 'footL' : 'footR';
        const rotation = fk.worldRot[foot];
        return v3Add(pos, pivotOffset(foot, rotation, original ?? rotation));
    }
    if (isSupportHand(contact))
        return v3Add(pos, m3MulVec(fk.worldRot[bone], PALM));
    return pos;
}
export function isSupportHand(contact) {
    return contact === 'supportHandL' || contact === 'supportHandR';
}
