import { type EquipmentIssue } from './equipment-check.js';
import type { Bone } from './figure.js';
import { type Contact } from './contacts.js';
import type { SolvedMove } from './solver.js';
type Axis = 'x' | 'y' | 'z';
type JointLimit = {
    bone: Bone;
    axis: Axis;
    value: number;
    limit: [number, number];
    time: number;
};
export type Diagnostic = {
    message: string;
} & (EquipmentIssue | {
    code: 'schema' | 'bone-stretch' | 'loop-seam' | 'motion-locked';
} | {
    code: 'floor-penetration';
    time: number;
    depthCm: number;
} | {
    code: 'wall-penetration';
    bone: Bone;
    time: number;
    depthCm: number;
} | ({
    code: 'joint-limit';
} & JointLimit) | {
    code: 'sudden-jump' | 'self-collision' | 'contact-hover';
    bone: Bone;
    time: number;
} | {
    code: 'path-jump';
    bone: Bone;
    time: number;
    speedChange: number;
} | {
    code: 'arm-detour';
    bone: Bone;
    time: number;
    distanceCm: number;
} | {
    code: 'limb-crossing';
    bone: Bone;
    otherBone: Bone;
    time: number;
    gapCm: number;
} | {
    code: 'loop-seam-world';
    bone: Bone;
} | {
    code: 'support-miss';
    bone: Contact;
    time: number;
    distanceCm: number;
} | {
    code: 'contact-slide';
    bone: Contact;
    time: number;
    slideCm: number;
} | {
    code: 'contact-lift';
    bone: Contact;
    time: number;
    liftCm: number;
});
export type CheckReport = ReturnType<typeof checkSolvedMove>;
type Limits = Record<Axis, [number, number]>;
export declare function violations(x: number, y: number, z: number, limits: Limits): {
    ax: "x" | "y" | "z";
    val: number;
    lo: number;
    hi: number;
    over: number;
}[];
export declare function checkSolvedMove(solved: SolvedMove): {
    ok: boolean;
    moveId: string;
    duration: number;
    poseCount: number;
    errors: Diagnostic[];
    warnings: Diagnostic[];
    metrics: {
        maxBoneStretchCm: number;
        lowestFloorCm: number;
        maxStepJumpDeg: number;
        maxStepCm: number;
        maxVelocityChange: number;
        maxArmCorrectionCm: number;
        loopSeamDeg: number;
        loopSeamCm: number;
        contacts: Partial<Record<"footL" | "footPivotL" | "footPivotR" | "footR" | "handL" | "handR" | "heelL" | "heelR" | "hips" | "kneeL" | "kneeR" | "supportHandL" | "supportHandR" | "toeL" | "toeR", {
            maxSlideCm: number;
            maxLiftCm: number;
        }>>;
    };
};
export {};
