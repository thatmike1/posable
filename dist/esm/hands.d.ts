import type { FK, Side } from './figure.js';
import { type Vec3 } from './math.js';
export declare const HAND_SHAPES: {
    open: [number, number, number];
    hook: [number, number, number];
    tabletop: [number, number, number];
    'straight-fist': [number, number, number];
    fist: [number, number, number];
};
declare const names: readonly ['index', 'middle', 'ring', 'little'];
export type Finger = typeof names[number];
export type FingerBend = keyof typeof HAND_SHAPES | Vec3;
export type FingerShape = FingerBend | (Partial<Record<'all' | Finger, FingerBend>> & {
    thumb?: number;
});
type Thumb = [opposition: number, curl: number];
type Individual = Record<Finger, Vec3> & {
    all: Vec3;
    thumb?: Thumb;
};
export type HandAngles = Vec3 | Individual;
export type Fingers = Partial<Record<Side, HandAngles>>;
export type Digit = {
    name: Finger | 'thumb';
    radius: number;
    joints: Vec3[];
};
export declare function fingerAngles(value: unknown): HandAngles | string;
export declare function interpolateFingers(a: Fingers | undefined, b: Fingers | undefined, u: number): Partial<Record<"L" | "R", HandAngles>> | undefined;
export declare function curlChange(a: Fingers | undefined, b: Fingers | undefined, side: Side): number;
export declare const thumbSide: (side: Side) => -1 | 1;
export declare function handGeometry(fk: FK, side: Side, pose?: HandAngles): {
    wrist: Vec3;
    rotation: import("./math.js").Mat3;
    digits: Digit[];
};
export {};
