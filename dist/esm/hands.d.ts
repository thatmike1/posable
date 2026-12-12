import type { FK, Side } from './figure.js';
import { type Vec3 } from './math.js';
export declare const HAND_SHAPES: {
    open: [number, number, number];
    hook: [number, number, number];
    tabletop: [number, number, number];
    'straight-fist': [number, number, number];
    fist: [number, number, number];
};
export type FingerShape = keyof typeof HAND_SHAPES | Vec3;
export type Fingers = Partial<Record<Side, Vec3>>;
export type Digit = {
    name: string;
    radius: number;
    joints: Vec3[];
};
export declare function fingerAngles(value: unknown): Vec3 | null;
export declare function interpolateFingers(a: Fingers | undefined, b: Fingers | undefined, u: number): Partial<Record<"L" | "R", Vec3>> | undefined;
export declare function handGeometry(fk: FK, side: Side, angles?: Vec3): {
    wrist: Vec3;
    rotation: import("./math.js").Mat3;
    digits: Digit[];
};
