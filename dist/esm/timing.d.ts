import type { PoseTime } from './timeline.js';
type Hold = readonly [from: number, target: number, to: number];
type Rep = readonly [from: number, to: number];
type OneOrMore<T> = T | readonly T[];
export type Playback = {
    side?: number;
    ready?: boolean;
    reducedMotion?: boolean;
} & ({
    hold: OneOrMore<Hold>;
    rep?: never;
    loop?: never;
} | {
    rep: OneOrMore<Rep>;
    hold?: never;
    loop?: never;
    repSecs?: number;
    repsPerLoop?: number;
} | {
    loop?: boolean;
    hold?: never;
    rep?: never;
    start?: OneOrMore<number>;
    reverse?: OneOrMore<boolean>;
});
export declare function makeClock(poses: PoseTime[], duration: number, definingPose: number, loop: boolean): (mode: Playback, elapsed: number, length?: number) => number;
export {};
