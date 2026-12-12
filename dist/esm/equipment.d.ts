import type { FK, Side } from './figure.js';
import { type Mat3, type Vec3 } from './math.js';
import type { NormalizedWaypoint } from './move.js';
import type { Frame } from './solver.js';
export declare const EQUIPMENT: readonly ['dumbbell', 'dumbbells', 'band', 'ball', 'mouse'];
export type Equipment = typeof EQUIPMENT[number];
type Hand = `hand${Side}`;
export type Grip = Hand | 'hands';
type Solid = {
    kind: 'dumbbell' | 'ball' | 'mouse';
    center: Vec3;
    rotation: Mat3;
    heldBy?: Grip;
};
export type Prop = Solid | {
    kind: 'band';
    center: Vec3;
    ends: [Vec3, Vec3];
};
type Key = Pick<NormalizedWaypoint, 'prop' | 'propRot'> & {
    time: number;
};
export declare const BALL_RADIUS = 0.105;
export declare const PLATE_RADIUS = 0.055;
export declare const PLATE_OFFSET = 0.09;
export declare function equip(gear: Equipment, pose: NormalizedWaypoint, where: string, errors: string[]): void;
export declare function equipmentPath(gear: Equipment, keys: Key[], times: number[], frames: Frame[]): (fk: FK, t: number) => Prop[];
export declare function plateCenters(prop: Solid): [Vec3, Vec3];
export declare function propBounds(props: Prop[], include: (center: Vec3, radius: number) => void): void;
export {};
