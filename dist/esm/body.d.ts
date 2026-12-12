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
export declare function bodyVolumes(fk: FK): Volume[];
export declare function armSpheres(fk: FK, side: Side): ArmSphere[];
export declare function volumeDistance(p: Vec3, vol: Volume): {
    dist: number;
    normal: Vec3;
    core: Vec3;
};
export declare function armPenetration(fk: FK, side: Side, { vols, prevSpheres }?: {
    vols?: Volume[];
    prevSpheres?: ArmSphere[] | null;
}): {
    depth: number;
    exit: number;
    part: "elbow" | "forearm" | "hand" | "upperArm";
    against: "chest" | "head" | "pelvis" | "shinL" | "shinR" | "thighL" | "thighR";
    point: Vec3;
    normal: Vec3;
    index: number;
} | null;
export declare function swingAbout(pivot: Vec3, point: Vec3, dir: Vec3, dist: number): {
    axis: Vec3;
    angle: number;
} | null;
export declare function quatAxisAngle(axis: Vec3, angle: number): Quat;
export {};
