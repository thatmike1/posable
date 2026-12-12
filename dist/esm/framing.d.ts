import type { View } from './camera.js';
import { type Bounds } from './figure.js';
import { type Vec3 } from './math.js';
import type { SolvedMove } from './solver.js';
export type ViewBounds = Bounds & {
    envelope?: Float32Array;
};
export declare function boundsForView(solved: SolvedMove, view: View): ViewBounds;
type Fit = {
    target: Vec3;
    distance: number;
};
export declare function fitEnvelope(points: Float32Array, center: Vec3, dir: Vec3, right: Vec3, up: Vec3, h: number, v: number): Fit;
export {};
