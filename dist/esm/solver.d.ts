import { type Prop } from './equipment.js';
import { type ArmCorrection } from './arm-clearance.js';
import type { Bounds, FK } from './figure.js';
import type { Contact, NormalizedMove } from './move.js';
import { type Playback } from './timing.js';
import { type FocusWeights } from './focus.js';
import { type PoseTime, type Sample } from './timeline.js';
export { solveTwoBoneIK } from './ik.js';
export type { PoseTime } from './timeline.js';
export type Frame = Sample & {
    time: number;
    fk: FK;
    bounds: Bounds;
    planted: Contact[];
    props?: Prop[];
    focusWeights: FocusWeights;
    declaredContacts?: Contact[];
};
export interface SolvedMove {
    move: NormalizedMove;
    fps: number;
    duration: number;
    poseTimes: PoseTime[];
    frames: Frame[];
    overallBounds: Bounds;
    armCorrection?: ArmCorrection;
    sampleAt(seconds: number): Frame;
    timeAt(mode: Playback, elapsed: number, length?: number): number;
}
export { ARM_SKIN } from './arm-clearance.js';
export declare const BAKE_FPS = 30;
export declare function solveMove(move: NormalizedMove, { fps, maxFrames }?: {
    fps?: number | undefined;
    maxFrames?: number | undefined;
}): SolvedMove;
