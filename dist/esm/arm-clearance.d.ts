import { type Side } from './figure.js';
import type { Frame, PoseTime } from './solver.js';
export declare const ARM_SKIN = 0.012;
export type ArmCorrection = {
    bone: `hand${Side}`;
    time: number;
    distance: number;
};
type Reference = {
    frames: Frame[];
    times: number[];
    slots: number[];
    fps: number;
};
export declare function clearArms(frames: Frame[], times: PoseTime[], free: Record<Side, boolean[]>, loop: boolean, fps: number, makeReference?: () => Reference): ArmCorrection | undefined;
export {};
