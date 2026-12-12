import type { Bone, FK } from './figure.js';
import { type Vec3 } from './math.js';
type Pair = 'arms' | 'legs';
type Axis = {
    bone: Bone;
    name: string;
    from: Vec3;
    to: Vec3;
    radius: number;
};
export type Crossing = {
    left: Axis;
    right: Axis;
    time: number;
    gap: number;
    overlap: number;
};
export declare function worstCrossing(fk: FK, time: number, pair: Pair, worst: Crossing | null): Crossing | null;
export {};
