import { type FK, type Limb } from './figure.js';
import { type Vec3 } from './math.js';
export declare function solveTwoBoneIK(fk: FK, limb: Limb, targetWorld: Vec3): {
    upperLocal: import("./math.js").Mat3;
    upperWorld: import("./math.js").Mat3;
    midLocal: import("./math.js").Mat3;
    midWorld: import("./math.js").Mat3;
    midPos: Vec3;
    endPos: Vec3;
};
