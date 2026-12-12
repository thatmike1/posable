import type { FK, Side } from './figure.js';
import type { Mat3, Quat, Vec3 } from './math.js';
type Volume = {
    type: 'sphere';
    id: 'head';
    c: Vec3;
    r: number;
} | {
    type: 'capsule';
    id: `thigh${Side}` | `shin${Side}`;
    a: Vec3;
    b: Vec3;
    r: number;
} | {
    type: 'box';
    id: 'chest' | 'pelvis';
    c: Vec3;
    R: Mat3;
    half: Vec3;
    taper?: [number, number];
};
type ArmSphere = {
    part: 'upperArm' | 'elbow' | 'forearm' | 'hand';
    p: Vec3;
    r: number;
};
export declare const HEAD_RADIUS = 0.132;
export declare const HEAD_OFFSET: Vec3;
export declare function bodyVolumes(fk: FK): Volume[];
export declare function armSpheres(fk: FK, side: Side): ArmSphere[];
export declare function closestOnSegment(p: Vec3, a: Vec3, b: Vec3): Vec3;
export declare function segmentDistance(a: Vec3, b: Vec3, c: Vec3, d: Vec3): number;
export declare function volumeDistance(p: Vec3, vol: Volume): {
    dist: number;
    normal: Vec3;
    core: Vec3;
};
export declare function armPenetration(fk: FK, side: Side, { vols }?: {
    vols?: Volume[];
}): {
    depth: number;
    part: "elbow" | "forearm" | "hand" | "upperArm";
    against: "chest" | "head" | "pelvis" | "shinL" | "shinR" | "thighL" | "thighR";
    point: Vec3;
    normal: Vec3;
    core: Vec3;
    shape: "box" | "capsule" | "sphere";
} | null;
export declare function quatAxisAngle(axis: Vec3, angle: number): Quat;
export {};
