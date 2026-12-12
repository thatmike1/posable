import type { Mat3, Quat, Vec3 } from './math.js';
export declare const BONE_NAMES: readonly ['hips', 'spine', 'neck', 'armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'];
export declare const SIDED_BASES: readonly ['arm', 'elbow', 'hand', 'leg', 'knee', 'foot'];
export declare const SIDES: readonly ['L', 'R'];
export type Bone = typeof BONE_NAMES[number];
export type PairedBone = typeof SIDED_BASES[number];
export type Side = typeof SIDES[number];
export type BoneMap<T> = Record<Bone, T>;
export type Offsets = Partial<BoneMap<Vec3>>;
export type Bounds = {
    min: Vec3;
    max: Vec3;
    center: Vec3;
};
export type FK = {
    worldPos: BoneMap<Vec3>;
    worldRot: BoneMap<Mat3>;
    localRot: BoneMap<Mat3>;
};
export declare function isBone(name: string): name is Bone;
export declare function isPaired(name: string): name is PairedBone;
export declare function filledBones<T>(value: T): BoneMap<T>;
export declare const SEAT_HEIGHT = 0.45;
export declare const FIGURE_HEIGHT = 1.75;
export declare const REST_JOINTS: BoneMap<Vec3>;
export declare const BONE_PARENTS: {
    readonly hips: null;
    readonly spine: 'hips';
    readonly neck: 'spine';
    readonly armL: 'spine';
    readonly elbowL: 'armL';
    readonly handL: 'elbowL';
    readonly armR: 'spine';
    readonly elbowR: 'armR';
    readonly handR: 'elbowR';
    readonly legL: 'hips';
    readonly kneeL: 'legL';
    readonly footL: 'kneeL';
    readonly legR: 'hips';
    readonly kneeR: 'legR';
    readonly footR: 'kneeR';
};
export declare const BONE_OFFSETS: BoneMap<Vec3>;
export declare const SEGMENT_LENGTHS: Record<string, number>;
export declare const LIMBS: readonly [{
    readonly id: 'legL';
    readonly side: 'L';
    readonly kind: 'leg';
    readonly upper: 'legL';
    readonly mid: 'kneeL';
    readonly end: 'footL';
    readonly sign: 1;
}, {
    readonly id: 'legR';
    readonly side: 'R';
    readonly kind: 'leg';
    readonly upper: 'legR';
    readonly mid: 'kneeR';
    readonly end: 'footR';
    readonly sign: 1;
}, {
    readonly id: 'armL';
    readonly side: 'L';
    readonly kind: 'arm';
    readonly upper: 'armL';
    readonly mid: 'elbowL';
    readonly end: 'handL';
    readonly sign: -1;
}, {
    readonly id: 'armR';
    readonly side: 'R';
    readonly kind: 'arm';
    readonly upper: 'armR';
    readonly mid: 'elbowR';
    readonly end: 'handR';
    readonly sign: -1;
}];
export type Limb = typeof LIMBS[number];
export declare const CONTACT_POINTS: BoneMap<Vec3[]>;
export declare const JOINT_LIMITS: Record<'spine' | 'neck' | PairedBone, Record<'x' | 'y' | 'z', [number, number]>>;
export declare function baseBoneName(bone: Bone): "arm" | "elbow" | "foot" | "hand" | "hips" | "knee" | "leg" | "neck" | "spine";
export declare function isRightBone(bone: Bone): boolean;
export declare function evaluateFK({ rotDeg, quats, posOffsets, rootOffset }: {
    rotDeg?: Offsets;
    quats?: Partial<BoneMap<Quat>> | null;
    posOffsets?: Offsets;
    rootOffset?: Vec3;
}): FK;
export declare function getWorldContactPoints(fk: FK, boneList?: readonly Bone[]): {
    bone: "armL" | "armR" | "elbowL" | "elbowR" | "footL" | "footR" | "handL" | "handR" | "hips" | "kneeL" | "kneeR" | "legL" | "legR" | "neck" | "spine";
    index: number;
    pos: Vec3;
}[];
export declare function lowestContactY(fk: FK, onlyPelvis?: boolean): number;
export declare function figureBounds(fk: FK): Bounds;
export declare function boneLowestY(fk: FK, boneName: Bone): number;
