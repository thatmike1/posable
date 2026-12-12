import type { Palette } from './looks/index.js';
import type { Frame, SolvedMove } from './solver.js';
export declare function createPlayerUI(container: HTMLElement, actions: {
    toggle(): void;
    step(delta: number): void;
    seek(phase: number): void;
}): {
    root: HTMLDivElement;
    stage: HTMLDivElement;
    canvas: HTMLCanvasElement;
    tag: HTMLDivElement;
    status: (solved: SolvedMove | null, playing: boolean) => void;
    frame: (solved: SolvedMove, sample: Frame, seconds: number) => void;
    controls: (show: boolean) => void;
    palette: (p?: Palette) => void;
    clear: (message: string) => void;
};
