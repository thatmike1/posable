import { type BoneMap } from './figure.js';
import type { Focus } from './move.js';
export type FocusWeights = Partial<BoneMap<number>>;
export declare function focusListToWeights(list: Focus[] | null): Partial<BoneMap<number>>;
export declare function lerpFocusWeights(wa: FocusWeights, wb: FocusWeights, u: number): Partial<BoneMap<number>>;
