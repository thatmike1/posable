import type { Projection } from '../camera.js';
import { type Side } from '../figure.js';
import type { Context, Drawable, RenderState } from './types.js';
type Span = {
    a: Projection;
    b: Projection;
    radius: number;
};
export declare function surface({ fk, camera }: RenderState, bone: 'hips' | 'spine', hull: Projection[]): {
    hull: {
        x: number;
        y: number;
        depth: number;
        scale: number;
    }[];
    centre: {
        x: number;
        y: number;
        depth: number;
        scale: number;
    };
    depth: number;
};
type Surface = ReturnType<typeof surface>;
export type Layer = Drawable & {
    surface?: Surface;
    parent?: Layer;
    outline?: Path2D;
    span?: Span;
    hand?: Side;
    joint?: 'pelvis' | 'chest' | 'neck' | 'head';
};
export declare function span(a: Projection, b: Projection, radius: number): Span;
export declare function paint(ctx: Context, parts: Layer[], ink?: string, line?: number): void;
export {};
