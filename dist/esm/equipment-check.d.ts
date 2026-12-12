import { bodyVolumes } from './body.js';
import type { Frame } from './solver.js';
import { type Surface } from './support.js';
export type EquipmentIssue = {
    code: 'equipment-penetration' | 'equipment-collision' | 'grip-miss';
    time: number;
    distanceCm: number;
    message: string;
};
export declare function checkEquipment(surface: Surface | null): {
    issues: Map<"equipment-collision" | "equipment-penetration" | "grip-miss", EquipmentIssue>;
    inspect({ props, fk, time }: Frame, body: ReturnType<typeof bodyVolumes>): void;
};
