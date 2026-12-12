import type { Projection } from '../camera.js';
import type { Context, Drawable } from './types.js';
type Span = {
    a: Projection;
    b: Projection;
    radius: number;
};
export type Layer = Drawable & {
    span?: Span;
    joint?: 'pelvis' | 'chest' | 'neck' | 'head';
};
export declare function span(a: Projection, b: Projection, radius: number): Span;
export declare function paint(ctx: Context, parts: Layer[]): void;
export {};
