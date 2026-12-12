import { type Bone, type FK, type Side } from './figure.js';
import { type Mat3, type Vec3 } from './math.js';
export declare const CONTACTS: readonly ['footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR', 'hips', 'footPivotL', 'footPivotR', 'supportHandL', 'supportHandR'];
export type Contact = typeof CONTACTS[number];
export type Foot = `foot${Side}`;
export declare function contactBone(contact: Contact): Bone;
export declare function pivotOffset(foot: Foot, rotation: Mat3, original: Mat3): Vec3;
export declare function contactOrigin(fk: FK, contact: Contact, original?: Mat3): Vec3;
export declare function isSupportHand(contact: Contact): contact is "supportHandL" | "supportHandR";
