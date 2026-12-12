import { type View } from './camera.js';
import type { FaceInput, LookInput, PaletteInput } from './looks/index.js';
import type { BrowserInstance } from './looks/types.js';
import type { MoveInput } from './move.js';
import type { Frame, SolvedMove } from './solver.js';
export interface RenderOptions {
    time?: number;
    look?: LookInput;
    palette?: PaletteInput;
    face?: FaceInput;
    view?: View | 'auto' | null;
    azimuthOffsetDeg?: number;
    elevOffsetDeg?: number;
    width?: number | null;
    height?: number | null;
    dpr?: number | null;
}
export interface PlayerOptions extends Omit<RenderOptions, 'width' | 'height' | 'dpr'> {
    move?: MoveInput;
    speed?: number;
    autoplay?: boolean;
    controls?: boolean;
    showLabel?: boolean;
    aspectRatio?: string;
}
export type Player = ReturnType<typeof mountPlayer>;
type Canvas = BrowserInstance<'HTMLCanvasElement'>;
type Container = BrowserInstance<'HTMLElement'>;
export type PlayerElement = Container & {
    get move(): MoveInput | null;
    set move(m: MoveInput);
    get look(): LookInput;
    set look(value: LookInput);
    get palette(): PaletteInput;
    set palette(value: PaletteInput);
    get face(): FaceInput;
    set face(value: FaceInput);
    get view(): View | 'auto' | null;
    set view(value: View | 'auto' | null);
    readonly player: Player | null;
};
declare global {
    interface HTMLElementTagNameMap {
        'posable-player': PlayerElement;
    }
}
export declare function renderFrameToCanvas(canvas: Canvas, solved: SolvedMove, { time, look, palette, face, view, azimuthOffsetDeg, elevOffsetDeg, width, height, dpr, }?: RenderOptions): Frame;
export declare function mountPlayer(container: Container, options?: PlayerOptions): {
    play: () => void;
    pause: () => void;
    stepPose: (delta: number) => void;
    setMove: (rawMove: MoveInput, { keepTime }?: {
        keepTime?: boolean | undefined;
    }) => void;
    setLook: (lookId: LookInput) => void;
    setPalette: (p: PaletteInput) => void;
    setFace: (f: FaceInput) => void;
    setView: (viewName: View | 'auto' | null) => void;
    setTime: (t: number) => void;
    setSpeed: (s: number) => void;
    getSolved: () => SolvedMove | null;
    getCanvas: () => Canvas;
    destroy: () => void;
};
export {};
