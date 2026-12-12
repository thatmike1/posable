import { type Bone, type Offsets, type PairedBone } from './figure.js';
import { type CameraAngles, type View } from './camera.js';
import type { Vec3 } from './math.js';
import { type Contact } from './contacts.js';
import { type Support } from './support.js';
import { type Equipment, type Grip } from './equipment.js';
import { type FingerShape, type Fingers } from './hands.js';
export { CONTACTS, type Contact } from './contacts.js';
export declare const DEFAULT_REST_POSE: {
    arm: [number, number, number];
    elbow: [number, number, number];
};
export type Focus = Bone | 'arms' | 'legs' | 'torso';
export type Curve = 'ease' | 'linear' | 'smooth';
type Translation = 'hips' | 'arm' | 'armL' | 'armR' | 'neck';
type BoneInput = Partial<Record<Bone | PairedBone | `${Translation}.pos`, Vec3>>;
type PoseOptions = {
    label?: string;
    airborne?: boolean;
    lift?: number;
    pos?: Vec3;
    contacts?: Contact[];
    focus?: Focus[];
    curve?: Curve | 'arc';
    prop?: Grip | Vec3;
    propRot?: Vec3;
    fingers?: FingerShape;
    fingersL?: FingerShape;
    fingersR?: FingerShape;
};
export type Waypoint = PoseOptions & (BoneInput | {
    bones: BoneInput;
});
export type Pose = Waypoint & {
    hold?: number;
    transition?: number;
    via?: Waypoint[];
};
export interface Attribution {
    source: string;
    upstream: string;
    license: string;
    copyright: string;
    notice: string;
}
export interface MoveCatalog {
    attribution?: Attribution;
    categories: {
        id: string;
        name: string;
    }[];
    moves: (Move & {
        id: string;
        name: string;
        category: string;
    })[];
}
type MoveOptions = {
    id?: string;
    name?: string;
    source?: string;
    attribution?: Attribution;
    category?: string;
    beat?: number;
    bpm?: number;
    amount?: string;
    loop?: boolean;
    seated?: boolean;
    support?: Support;
    equipment?: Equipment;
    view?: View;
    camera?: CameraAngles;
    linear?: boolean;
    curve?: Curve | 'arc';
    restPose?: 'zero' | 'default';
    definingPose?: number;
    steps?: string[];
    focus?: Focus[];
    contacts?: Contact[];
};
export type Move = MoveOptions & {
    poses: [Pose, ...Pose[]];
};
export type DeskBreakMove = MoveOptions & {
    keys: [Pose, ...Pose[]];
    en?: string;
    he?: string;
    once?: boolean;
    amount_en?: string;
    steps_en?: string[];
};
export type MoveInput = Move | DeskBreakMove;
export interface NormalizedWaypoint {
    index: number;
    label: string;
    autoLabel?: true;
    airborne?: boolean;
    hold: number;
    lift: number;
    contacts: Contact[] | null;
    focus: Focus[] | null;
    rotDeg: Offsets;
    posOffsets: Offsets;
    curve: Curve | null;
    prop?: Grip | Vec3;
    propRot?: Vec3;
    fingers?: Fingers;
}
export interface NormalizedPose extends NormalizedWaypoint {
    transition?: number;
    via?: NormalizedWaypoint[];
}
export interface NormalizedMove {
    id: string;
    name: string;
    category: string | null;
    source: string;
    steps: string[];
    beat: number;
    loop: boolean;
    linear: boolean;
    curve: Curve;
    seated: boolean;
    support: Support | null;
    equipment?: Equipment;
    view: View;
    camera?: CameraAngles;
    explicitView: boolean;
    contacts: Contact[] | null;
    focus: Focus[] | null;
    definingPose: number;
    poses: NormalizedPose[];
    schemaErrors: string[];
}
export declare function offsetLimit(name: string): number;
export declare function expandPose(value: unknown, { useRestPose }?: {
    useRestPose?: boolean | undefined;
}): {
    label: string | null;
    airborne?: boolean | undefined;
    hold: number;
    lift: number;
    contacts: ("footL" | "footPivotL" | "footPivotR" | "footR" | "handL" | "handR" | "heelL" | "heelR" | "hips" | "kneeL" | "kneeR" | "supportHandL" | "supportHandR" | "toeL" | "toeR")[] | null;
    focus: Focus[] | null;
    rotDeg: Partial<import("./figure.js").BoneMap<Vec3>>;
    posOffsets: Partial<import("./figure.js").BoneMap<Vec3>>;
    fingers: Partial<Record<"L" | "R", import("./hands.js").HandAngles>> | undefined;
    errors: string[];
};
export declare function normalizeMove(raw: unknown): NormalizedMove;
