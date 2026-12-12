import type { Face, FaceInput } from './types.js';
export declare const DEFAULT_FACE = "smiley";
export declare function registerFace(id: string, draw: Face | null): Face | null;
export declare function getFace(idOrFn?: FaceInput): Face | null;
export declare function listFaces(): string[];
