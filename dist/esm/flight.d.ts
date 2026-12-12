import { evaluateFK, type FK } from './figure.js';
import { type Vec3 } from './math.js';
import type { Grip } from './equipment.js';
import type { Frame } from './solver.js';
export declare function balancePoint(fk: FK): Vec3;
type Key = Parameters<typeof evaluateFK>[0] & {
    time: number;
    airborne?: boolean;
    prop?: Grip | Vec3;
};
type Flight = {
    first: number;
    last: number;
    start: number;
    end: number;
    from: Vec3;
    to: Vec3;
};
export declare function planSamples(keys: Key[], duration: number, fps: number, maxFrames: number): {
    times: number[];
    arcs: Flight[];
    segments: (Flight | undefined)[];
};
export declare function framePosition(times: number[], time: number): number;
export declare function flightShift(arc: Flight, time: number, fk: FK): Vec3;
export declare function settleFlights(arcs: Flight[], frames: Frame[]): void;
export {};
