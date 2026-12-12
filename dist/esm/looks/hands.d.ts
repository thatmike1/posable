import type { Side } from '../figure.js';
import { type Layer } from './depth.js';
import { type Palette } from './primitives.js';
import type { Context, RenderState } from './types.js';
export declare function handLayers(parts: Layer[], state: RenderState, side: Side, P: Palette, round: boolean, bodyColour?: string): void;
export declare function drawHandView(ctx: Context, state: RenderState, palette: Palette, round: boolean): boolean;
