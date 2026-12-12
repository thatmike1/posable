import type { Camera, Projection } from '../camera.js';
import type { Bounds, FK } from '../figure.js';
import type { Vec3 } from '../math.js';
import type { Contact, Focus, NormalizedMove } from '../move.js';
import type { Frame } from '../solver.js';
import type { Palette, PaletteInput } from './primitives.js';

// Node authors can import the solver and checker without installing browser globals.
// in a browser these resolve to the real platform interfaces, including their overloads.
export type BrowserInstance<K extends string> =
  typeof globalThis extends Record<K, { prototype: infer T }> ? T : never;
export type Context = BrowserInstance<'CanvasRenderingContext2D'>;
export type Face = (ctx: Context, state: {
  onFace(x: number, y: number): Projection;
  headR: number;
  alpha: number;
  palette: Palette;
  outlinePx: number;
}) => void;
export type FaceInput = string | Face | null;
export interface RenderState {
  worldBounds?: Bounds;
  fk: FK;
  frame: Frame;
  move: NormalizedMove;
  camera: Camera;
  width: number;
  height: number;
  dpr: number;
  focus: Focus[] | null;
  seated: boolean;
  planted: Contact[];
  palette: PaletteInput;
  face: FaceInput;
}
export interface Look {
  id: string;
  name?: string;
  summary?: string;
  palette?: Palette;
  render(ctx: Context, state: RenderState): void;
}
export type LookInput = Look | string;
export type Drawable = { depth: number; draw(ctx: Context): void };
export type MeshFace = { idx: number[]; n: Vec3; shadeRange?: [number, number] };
export type Mesh = { verts: Vec3[]; faces: MeshFace[] };
