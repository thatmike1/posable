import { type ArmCorrection } from './arm-clearance.js';
import type { BoneMap, Bounds, FK, Limb, Offsets } from './figure.js';
import type { Vec3, Mat3, Quat } from './math.js';
import type { Contact, Focus, NormalizedMove } from './move.js';
import { type Playback } from './timing.js';
import { type Fingers } from './hands.js';
export type PoseTime = {
    index: number;
    label: string;
    time: number;
    holdEnd: number;
    via?: {
        label: string;
        time: number;
    }[];
};
type FocusWeights = Partial<BoneMap<number>>;
type Sample = {
    poseIndex: number;
    label: string;
    airborne?: boolean;
    quats: BoneMap<Quat>;
    posOffsets: Offsets;
    rootOffset: Vec3;
    focus: Focus[] | null;
    fingers?: Fingers;
};
export type Frame = Sample & {
    time: number;
    fk: FK;
    bounds: Bounds;
    planted: Contact[];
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
export declare function solveTwoBoneIK(fk: FK, limb: Limb, targetWorld: Vec3): {
    upperLocal: Mat3;
    upperWorld: Mat3;
    midLocal: Mat3;
    midWorld: Mat3;
    midPos: Vec3;
    endPos: Vec3;
};
export declare function solveMove(move: NormalizedMove, { fps, maxFrames }?: {
    fps?: number | undefined;
    maxFrames?: number | undefined;
}): SolvedMove;
