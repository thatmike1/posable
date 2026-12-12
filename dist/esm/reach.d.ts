import { type FK, type Limb } from './figure.js';
import { type Vec3 } from './math.js';
export declare function mirrorAngle([x, y, z]: Vec3): Vec3;
export type ReachGoal = {
    end: Limb['end'];
    target: Vec3;
    bendToward: Vec3;
} & ({
    rotation: Vec3;
    marker?: Vec3;
    along?: never;
} | {
    rotation?: undefined;
    along?: number;
    marker?: never;
});
export type LimbAngles = Partial<Record<Limb['upper' | 'mid' | 'end'], Vec3>>;
type Miss = {
    ok: false;
    distance: number;
    min: number;
    max: number;
};
type Hit = {
    ok: true;
    limb: Limb;
    middle: Vec3;
    upper: Vec3;
    mid: Vec3;
    end: Vec3;
};
export type Reach = {
    ok: true;
    angles: LimbAngles;
    middle: Vec3;
} | Miss;
export declare function requireVector(name: string, value: Vec3): void;
export declare function aimLimb(fk: FK, goal: ReachGoal): Reach;
export declare function reachSegments(fk: FK, goal: ReachGoal): Hit | Miss;
export {};
