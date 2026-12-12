import { type FK, type Side } from './figure.js';
import { type Vec3 } from './math.js';
import { type Reach } from './reach.js';
export interface PalmGoal {
    end: `hand${Side}`;
    target: Vec3;
    bendToward?: Vec3;
    palmNormal: Vec3;
    fingerDirection: Vec3;
}
type Hit = Extract<Reach, {
    ok: true;
}>;
export type PalmReach = Hit | (Extract<Reach, {
    ok: false;
}> & {
    reason: 'out-of-reach';
}) | {
    ok: false;
    reason: 'joint-limits' | 'obstruction';
};
export declare function aimPalm(fk: FK, goal: PalmGoal): PalmReach;
export {};
