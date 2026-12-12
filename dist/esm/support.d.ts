import { type Mat3, type Vec3 } from './math.js';
import type { NormalizedMove } from './move.js';
export declare const SUPPORTS: readonly ['chair', 'stool', 'couch', 'chair-back', 'wall'];
export type Support = typeof SUPPORTS[number];
export type Surface = {
    kind: Support;
    rotation: Mat3;
    centerX: number;
    height: number;
    halfWidth: number;
    back: number;
    front: number;
};
export declare function isSupport(value: unknown): value is Support;
export declare function supportSurface(move: NormalizedMove): Surface | null;
export declare const PALM: Vec3;
export declare function braceHand(surface: Surface, wrist: Vec3, orientation: Mat3): {
    pos: Vec3;
    rot: Mat3;
};
export declare function supportContact(surface: Surface, world: Vec3): {
    u: number;
    v: number;
    gap: number;
    outside: number;
};
