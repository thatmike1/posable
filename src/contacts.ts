import { PALM } from './support.js';
import { CONTACT_POINTS, type Bone, type FK, type Side } from './figure.js';
import { m3MulVec, v3Add, type Mat3, type Vec3 } from './math.js';

export const CONTACTS = [
  'footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR', 'hips',
  'footPivotL', 'footPivotR', 'supportHandL', 'supportHandR',
] as const;
export type Contact = typeof CONTACTS[number];
export type Foot = `foot${Side}`;

export function contactBone(contact: Contact): Bone {
  if (contact === 'footPivotL') return 'footL';
  if (contact === 'footPivotR') return 'footR';
  if (contact === 'supportHandL') return 'handL';
  if (contact === 'supportHandR') return 'handR';
  return contact;
}

// a rolling foot has a stationary footprint. the lower corner switches from the
// heel to the toe through flat, where both reconstructions of the footprint agree.
export function pivotOffset(foot: Foot, rotation: Mat3, original: Mat3): Vec3 {
  const corner = (rotation[5] < 0 ? 2 : 0) + (rotation[3] < 0 ? 0 : 1);
  const local = CONTACT_POINTS[foot][corner];
  const p = m3MulVec(rotation, local);
  // the lateral axis keeps the original footprint's heading even on tiptoe.
  const length = Math.hypot(original[0], original[6]);
  const x = length < 1e-6 ? 1 : original[0] / length;
  const z = length < 1e-6 ? 0 : original[6] / length;
  return [p[0] - x * local[0] + z * local[2], p[1], p[2] - z * local[0] - x * local[2]];
}

export function contactOrigin(fk: FK, contact: Contact, original?: Mat3): Vec3 {
  const bone = contactBone(contact);
  const pos = fk.worldPos[bone];
  if (contact === 'footPivotL' || contact === 'footPivotR') {
    const foot = contact === 'footPivotL' ? 'footL' : 'footR';
    const rotation = fk.worldRot[foot];
    return v3Add(pos, pivotOffset(foot, rotation, original ?? rotation));
  }
  if (isSupportHand(contact)) return v3Add(pos, m3MulVec(fk.worldRot[bone], PALM));
  return pos;
}

export function isSupportHand(contact: Contact) {
  return contact === 'supportHandL' || contact === 'supportHandR';
}
