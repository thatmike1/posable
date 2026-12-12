import type { Frame, SolvedMove } from './solver.js';
import { type Bone, type FK } from './figure.js';
import { type Vec3 } from './math.js';
import type { Pose } from './move.js';
export { aimLimb, type ReachGoal, type LimbAngles, type Reach } from './reach.js';
export { placeFeet, type FootTarget, type Stance, type StancePose } from './stance.js';
export { aimPalm, type PalmGoal, type PalmReach } from './palm.js';
export { trackFeet } from './footwork.js';
export declare function playbackFrames(solved: SolvedMove, { substeps, maxFrames }?: {
    maxFrames?: number | undefined;
    substeps?: number | undefined;
}): Frame[];
export declare function mirrorPose(pose: Pose): Pose;
export declare function pointOn(fk: FK, bone: Bone, local: Vec3): Vec3;
export declare function measure(frame: Frame): {
    time: number;
    label: string;
    poseIndex: number;
    points: {
        balance: Vec3;
        head: Vec3;
        palmL: Vec3;
        palmR: Vec3;
        heelL: Vec3;
        heelR: Vec3;
        toeL: Vec3;
        toeR: Vec3;
        armL: Vec3;
        armR: Vec3;
        elbowL: Vec3;
        elbowR: Vec3;
        footL: Vec3;
        footR: Vec3;
        handL: Vec3;
        handR: Vec3;
        hips: Vec3;
        indexL?: Vec3 | undefined;
        indexR?: Vec3 | undefined;
        kneeL: Vec3;
        kneeR: Vec3;
        legL: Vec3;
        legR: Vec3;
        littleL?: Vec3 | undefined;
        littleR?: Vec3 | undefined;
        middleL?: Vec3 | undefined;
        middleR?: Vec3 | undefined;
        neck: Vec3;
        prop?: Vec3 | undefined;
        propL?: Vec3 | undefined;
        propR?: Vec3 | undefined;
        ringL?: Vec3 | undefined;
        ringR?: Vec3 | undefined;
        spine: Vec3;
        thumbL?: Vec3 | undefined;
        thumbR?: Vec3 | undefined;
    };
    lowestY: import("./figure.js").BoneMap<number>;
    airborne: boolean;
    planted: ("footL" | "footPivotL" | "footPivotR" | "footR" | "handL" | "handR" | "heelL" | "heelR" | "hips" | "kneeL" | "kneeR" | "supportHandL" | "supportHandR" | "toeL" | "toeR")[];
    declared: ("footL" | "footPivotL" | "footPivotR" | "footR" | "handL" | "handR" | "heelL" | "heelR" | "hips" | "kneeL" | "kneeR" | "supportHandL" | "supportHandR" | "toeL" | "toeR")[] | undefined;
};
export type PointName = keyof ReturnType<typeof measure>['points'];
export type Segment = readonly [PointName, PointName];
export type Reference = PointName | Segment;
export declare function trackGap(frames: readonly Frame[], first: Segment, second: Segment): {
    segments: readonly [Segment, Segment];
    distance: {
        min: {
            metres: number;
            time: number;
        };
        max: {
            metres: number;
            time: number;
        };
    };
};
export declare function trackPoint(frames: readonly Frame[], point: PointName, relativeTo?: Reference): {
    point: "armL" | "armR" | "balance" | "elbowL" | "elbowR" | "footL" | "footR" | "handL" | "handR" | "head" | "heelL" | "heelR" | "hips" | "indexL" | "indexR" | "kneeL" | "kneeR" | "legL" | "legR" | "littleL" | "littleR" | "middleL" | "middleR" | "neck" | "palmL" | "palmR" | "prop" | "propL" | "propR" | "ringL" | "ringR" | "spine" | "thumbL" | "thumbR" | "toeL" | "toeR";
    relativeTo: Reference | undefined;
    x: {
        min: {
            metres: number;
            time: number;
        };
        max: {
            metres: number;
            time: number;
        };
    };
    y: {
        min: {
            metres: number;
            time: number;
        };
        max: {
            metres: number;
            time: number;
        };
    };
    z: {
        min: {
            metres: number;
            time: number;
        };
        max: {
            metres: number;
            time: number;
        };
    };
    distance: {
        min: {
            metres: number;
            time: number;
        };
        max: {
            metres: number;
            time: number;
        };
    };
    travel: number;
};
