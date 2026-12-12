import { type Vec3 } from '../math.js';
import type { Palette } from './primitives.js';
import type { Context, Face, FaceInput, RenderState } from './types.js';
export declare const DEFAULT_FACE = "smiley";
export declare function registerFace(id: string, draw: Face | null): Face | null;
export declare function getFace(idOrFn?: FaceInput): Face | null;
export declare function listFaces(): string[];
export declare function drawFace(c: Context, { camera, fk, face }: RenderState, palette: Palette, centre: Vec3, radius: number, outlinePx: number, flat?: boolean): void;
