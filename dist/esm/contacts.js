import { PALM } from './support.js';
import { CONTACT_POINTS } from './figure.js';
import { clamp, m3Mul, m3MulVec, m3RotX, m3RotY, v3Add } from './math.js';
export const CONTACTS = [
    'footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR', 'hips',
    'footPivotL', 'footPivotR', 'supportHandL', 'supportHandR',
    'heelL', 'heelR', 'toeL', 'toeR',
];
export function isEdge(contact) {
    return contact === 'heelL' || contact === 'heelR' || contact === 'toeL' || contact === 'toeR';
}
export function pivotFor(contacts, side) {
    if (contacts.has(`heel${side}`))
        return `heel${side}`;
    if (contacts.has(`toe${side}`))
        return `toe${side}`;
    if (contacts.has(`footPivot${side}`))
        return `footPivot${side}`;
}
export function contactBone(contact) {
    if (contact === 'footPivotL' || contact === 'heelL' || contact === 'toeL')
        return 'footL';
    if (contact === 'footPivotR' || contact === 'heelR' || contact === 'toeR')
        return 'footR';
    if (contact === 'supportHandL')
        return 'handL';
    if (contact === 'supportHandR')
        return 'handR';
    return contact;
}
const [, , front, , tip] = CONTACT_POINTS.footL;
const MAX_TOE_PITCH = Math.atan2(tip[1] - front[1], tip[2] - front[2]);
export function edgeRotation(edge, rotation) {
    const yaw = Math.atan2(-rotation[6], rotation[0]);
    const pitch = Math.atan2(-rotation[5], rotation[4]);
    const lift = edge.startsWith('heel') ? clamp(pitch, -Math.PI / 2, 0) : clamp(pitch, 0, MAX_TOE_PITCH);
    return m3Mul(m3RotY(yaw), m3RotX(lift));
}
export function edgeOffset(edge, rotation) {
    const [, y, z] = CONTACT_POINTS[contactBone(edge)][edge.startsWith('heel') ? 0 : 2];
    return m3MulVec(rotation, [0, y, z]);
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
    if (isEdge(contact))
        return v3Add(pos, edgeOffset(contact, fk.worldRot[bone]));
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
