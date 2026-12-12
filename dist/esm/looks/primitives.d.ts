import type { Camera, Projection } from '../camera.js';
import type { Bone, FK, Side } from '../figure.js';
import type { Vec3, Mat3 } from '../math.js';
import type { Focus, NormalizedMove } from '../move.js';
import type { Context, Drawable, Mesh, MeshFace, RenderState } from './types.js';
export declare const LIGHT_DIR: Vec3;
export declare const WARM_PALETTE: {
    id: string;
    name: string;
    mode: 'light';
    summary: string;
    bgTop: string;
    bgBottom: string;
    outline: string;
    innerEdge: string;
    torso: string;
    pelvis: string;
    waist: string;
    head: string;
    nearSide: string;
    nearLower: string;
    farSide: string;
    farLower: string;
    joint: string;
    jointFocused: string;
    accentNear: string;
    accentNearLower: string;
    accentFar: string;
    accentFarLower: string;
    chair: string;
    grid: string;
    axis: string;
    shadow: string;
    mat: string;
    matBorder: string;
};
export type Palette = Omit<typeof WARM_PALETTE, 'mode'> & {
    mode: 'light' | 'dark';
};
export type PaletteOverrides = Partial<Palette> & {
    base?: string;
};
export type PaletteInput = string | PaletteOverrides | null;
export type PaletteKey = Exclude<keyof Palette, 'id' | 'mode' | 'name' | 'summary'>;
export declare const SAGE_PALETTE: Palette;
export declare const AUBERGINE_PALETTE: Palette;
export declare const FOREST_PALETTE: Palette;
export declare const INK_PALETTE: Palette;
export declare const GRAPHITE_PALETTE: Palette;
export declare const LINEN_PALETTE: Palette;
export declare const SANDSTONE_PALETTE: Palette;
export declare const PALETTES: Record<string, Palette>;
export declare const PALETTE_KEYS: PaletteKey[];
export declare function getPalette(id: PaletteOverrides): Palette;
export declare function getPalette(id?: PaletteInput): Palette | null;
export declare function registerPalette(palette: PaletteOverrides & {
    id: string;
}): Palette;
export declare function listPalettes(): Palette[];
export declare function resolvePalette(paletteOrId: PaletteInput, fallback?: Palette): Palette;
export declare const BOX_CORNERS: Vec3[];
export declare function projectMesh(center: Vec3, rot: Mat3, verts: Vec3[], faceDefs: MeshFace[], camera: Camera, baseColor: string, shadeRange?: number[]): {
    faces: {
        pts: {
            x: number;
            y: number;
            depth: number;
            scale: number;
        }[];
        depth: number;
        color: string;
        ndl: number;
    }[];
    hull: {
        x: number;
        y: number;
        depth: number;
        scale: number;
    }[];
    depth: number;
    scale: number;
};
export declare function buildBoxMesh(half: Vec3, { topScaleX, topScaleZ, botScaleX, botScaleZ }?: {
    botScaleX?: number | undefined;
    botScaleZ?: number | undefined;
    topScaleX?: number | undefined;
    topScaleZ?: number | undefined;
}): Mesh;
export declare function buildOctagonPrismMesh(radiusA: number, radiusB: number, halfLen: number, axis?: 'x' | 'y' | 'z'): Mesh;
export declare function buildSculptedHeadMesh(rx?: number, ry?: number, rz?: number): Mesh;
export declare function buildBoxFaces(center: Vec3, rot: Mat3, halfSize: Vec3, camera: Camera, baseColor: string, shadeRange?: number[]): {
    pts: {
        x: number;
        y: number;
        depth: number;
        scale: number;
    }[];
    depth: number;
    color: string;
    ndl: number;
}[];
export declare function drawFloorAndShadows(ctx: Context, fk: FK, camera: Camera, opts?: {
    gridColor?: string;
    axisColor?: string;
    shadowColor?: string;
    matColor?: string | null;
    matBorder?: string | null;
}): void;
export declare function buildSupport(camera: Camera, move: NormalizedMove, color: string, outline: string): Drawable[];
export declare function convexHull2D(points: Projection[]): {
    x: number;
    y: number;
    depth: number;
    scale: number;
}[];
export declare function tracePoly(ctx: Context, pts: Projection[]): void;
export declare function traceRoundedPoly(ctx: Context, pts: Projection[], r: number): void;
export declare function scaleHexColor(hex: string, factor: number): string;
export declare function lerpHexColor(hexA: string, hexB: string, t: number): string;
export declare function boneFocusWeight(bone: Bone, state: RenderState): number;
export declare function isBoneFocused(bone: Bone, focusList: Focus[] | null): boolean;
export declare function visualHipOffset(fk: FK, side: Side): Vec3;
export declare function visualShoulderOffset(fk: FK, side: Side): Vec3;
