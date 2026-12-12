import type { Frame } from './solver.js';
type Mark = {
    metres: number;
    time: number;
};
type Step = {
    start: number;
    end: number;
    travel: number;
};
type Track = {
    contacts: Step[];
    maxSlide: Step | null;
    maxLift: Mark;
};
export declare function trackFeet(frames: readonly Frame[]): {
    footL: Track;
    footR: Track;
    maxGap: Mark | null;
    offFloor: number;
};
export {};
