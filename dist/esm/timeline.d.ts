import { type BoneMap, type FK, type Offsets } from './figure.js';
import { type Quat, type Vec3 } from './math.js';
import { type Contact, type Curve, type Focus, type NormalizedMove, type NormalizedPose } from './move.js';
import { type FocusWeights } from './focus.js';
import { type Fingers } from './hands.js';
export type PoseTime = {
    index: number;
    label: string;
    time: number;
    holdEnd: number;
    via?: {
        label: string;
        time: number;
        autoLabel?: true;
    }[];
};
export type Sample = {
    poseIndex: number;
    label: string;
    airborne?: boolean;
    quats: BoneMap<Quat>;
    posOffsets: Offsets;
    rootOffset: Vec3;
    focus: Focus[] | null;
    fingers?: Fingers;
};
type Key = Sample & {
    time: number;
    lift: number;
    contacts: Contact[] | null;
    curve: Curve;
    held: boolean;
    holdStart?: boolean;
    prop?: NormalizedPose['prop'];
    propRot?: Vec3;
};
type RawSample = Sample & {
    lift: number;
    contacts: Contact[] | null;
    focusWeights: FocusWeights;
};
type Timeline = {
    keyframes: Key[];
    poseTimes: PoseTime[];
    duration: number;
    loop: boolean;
};
export declare function floorBeforeIK(fk: FK, contacts: Contact[] | null): number;
export declare function buildTimeline(move: NormalizedMove): Timeline;
export declare function sampleRawAt(timeline: Timeline, idx: number, t: number, linear: boolean): RawSample;
export {};
