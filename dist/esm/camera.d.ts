import { type ViewBounds } from './framing.js';
export { boundsForView, type ViewBounds } from './framing.js';
import type { Vec3 } from './math.js';
import type { SolvedMove } from './solver.js';
export declare const VIEW_PRESETS: {
    full: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    front: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    'three-quarter': {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    side: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    floor: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    overhead: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    upper: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
        cropY: number[];
    };
    head: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
        cropY: number[];
    };
    focus: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    hands: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
    feet: {
        azimDeg: number;
        elevDeg: number;
        fovDeg: number;
    };
};
export type View = keyof typeof VIEW_PRESETS;
export interface CameraAngles {
    azimDeg: number;
    elevDeg: number;
}
export type Camera = ReturnType<typeof createCamera>;
export type Projection = ReturnType<Camera['project']>;
export type CameraOptions = {
    view?: View;
    angles?: CameraAngles;
    bounds: ViewBounds;
    width: number;
    height: number;
    azimuthOffsetDeg?: number;
    elevOffsetDeg?: number;
};
export declare function isView(value: unknown): value is View;
export declare function defaultViewFor(solved: Pick<SolvedMove, 'move' | 'overallBounds'>): View;
export declare function createCamera({ view, angles, bounds, width, height, azimuthOffsetDeg, elevOffsetDeg }: CameraOptions): {
    view: "feet" | "floor" | "focus" | "front" | "full" | "hands" | "head" | "overhead" | "side" | "three-quarter" | "upper";
    pos: Vec3;
    target: Vec3;
    right: Vec3;
    up: Vec3;
    forward: Vec3;
    focal: number;
    width: number;
    height: number;
    distance: number;
    project: (worldPt: Vec3) => {
        x: number;
        y: number;
        depth: number;
        scale: number;
    };
    worldToCam: (worldPt: Vec3) => Vec3;
};
export declare function secondaryViewFor(primaryView: View, angles?: CameraAngles): View;
