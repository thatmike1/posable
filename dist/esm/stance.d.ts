import { type Side } from './figure.js';
import { type Vec3 } from './math.js';
import { type Contact } from './contacts.js';
export interface FootTarget {
    x: number;
    z?: number;
    yaw?: number;
    pitch?: number;
    lift?: number;
    kneeYaw?: number;
}
export interface Stance {
    footL: FootTarget;
    footR: FootTarget;
    x?: number;
    z?: number;
    hips?: Vec3;
    bend?: number;
}
export type StancePose = Record<`${'leg' | 'knee' | 'foot'}${Side}` | 'hips' | 'pos', Vec3> & {
    contacts: Contact[];
};
export declare function placeFeet({ footL, footR, x, z, hips, bend }: Stance): StancePose;
