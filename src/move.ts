// read both native moves and the compact keys from Desk Break.
import { isBone, isPaired, type Bone, type Offsets, type PairedBone } from './figure.js';
import { isView, type CameraAngles, type View } from './camera.js';
import type { Vec3 } from './math.js';
import { CONTACTS, isSupportHand, type Contact } from './contacts.js';
import { isSupport, type Support } from './support.js';
import { equip, EQUIPMENT, type Equipment, type Grip } from './equipment.js';
import { fingerAngles, type FingerShape, type Fingers } from './hands.js';
export { CONTACTS, type Contact } from './contacts.js';

export const DEFAULT_REST_POSE = {
  arm: [0, 0, 6],
  elbow: [-6, 0, 0],
} satisfies Record<string, Vec3>;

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
export type Waypoint = PoseOptions & (BoneInput | { bones: BoneInput });
export type Pose = Waypoint & { hold?: number; transition?: number; via?: Waypoint[] };

export interface Attribution {
  source: string;
  upstream: string;
  license: string;
  copyright: string;
  notice: string;
}

export interface MoveCatalog {
  attribution?: Attribution;
  categories: { id: string; name: string }[];
  moves: (Move & { id: string; name: string; category: string })[];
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
export type Move = MoveOptions & { poses: [Pose, ...Pose[]] };
export type DeskBreakMove = MoveOptions & {
  keys: [Pose, ...Pose[]]; en?: string; he?: string; once?: boolean; amount_en?: string; steps_en?: string[];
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

const RESERVED_POSE_KEYS = new Set([
  'label', 'hold', 'transition', 'via', 'lift', 'pos', 'contacts', 'focus', 'bones', 'prop', 'propRot', 'curve',
  'fingers', 'fingersL', 'fingersR', 'airborne',
]);

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function vector(value: unknown): value is Vec3 {
  return Array.isArray(value) && value.length === 3 &&
    Number.isFinite(value[0]) && Number.isFinite(value[1]) && Number.isFinite(value[2]);
}

// only these joints can translate relative to their parent. the root moves freely.
export function offsetLimit(name: string): number {
  if (name === 'hips') return Infinity;
  if (name === 'arm' || name === 'armL' || name === 'armR') return 0.07;
  if (name === 'neck') return 0.045;
  return 0;
}

function list<T extends string>(
  value: unknown, key: string, valid: (item: string) => item is T, errors: string[],
): T[] | null {
  if (value == null) return null;
  if (!Array.isArray(value)) {
    errors.push(`${key} must be an array`);
    return null;
  }
  const result: T[] = [];
  for (const [i, item] of value.entries()) {
    if (typeof item === 'string' && valid(item)) result.push(item);
    else errors.push(`${key}[${i}]: unknown value ${JSON.stringify(item)}`);
  }
  return result;
}

const isContact = (s: string): s is Contact => CONTACTS.some((c) => s === c);
const isFocus = (s: string): s is Focus => isBone(s) || s === 'arms' || s === 'legs' || s === 'torso';

function contactsOf(value: unknown, key: string, errors: string[]) {
  const contacts = list(value, key, isContact, errors);
  if (!contacts) return null;
  for (const side of ['L', 'R'] as const) {
    if (contacts.includes(`hand${side}`) && contacts.includes(`supportHand${side}`)) {
      errors.push(`${key}: choose hand${side} or supportHand${side} for the same hand`);
    }
    const shoe: Contact[] = [`foot${side}`, `footPivot${side}`, `heel${side}`, `toe${side}`];
    const chosen = shoe.filter(c => contacts.includes(c));
    if (chosen.length > 1) {
      errors.push(`${key}: choose ${chosen.join(' or ')} for the same foot`);
    }
  }
  return contacts;
}

function curveOf(value: unknown, where: string, errors: string[]): Curve | null {
  if (value == null) return null;
  if (value === 'ease' || value === 'linear' || value === 'smooth') return value;
  if (value === 'arc') return 'smooth';
  errors.push(`${where}: curve must be one of ease, linear, smooth, arc, got "${value}"`);
  return null;
}

// right-side rotations mirror y and z. translations mirror x.
export function expandPose(value: unknown, { useRestPose = true } = {}) {
  const rotDeg: Offsets = {};
  const posOffsets: Offsets = {};
  const errors: string[] = [];
  const raw = record(value) ? value : {};
  if (raw !== value) errors.push('expected a pose object');
  if (raw.bones !== undefined && !record(raw.bones)) errors.push('bones must be an object');
  if (raw.hold !== undefined && (typeof raw.hold !== 'number' || !Number.isFinite(raw.hold) || raw.hold < 0)) {
    errors.push('hold must be a non-negative number of seconds');
  }
  if (raw.lift !== undefined && !Number.isFinite(raw.lift)) errors.push('lift must be a finite number');
  if (raw.airborne !== undefined && typeof raw.airborne !== 'boolean') errors.push('airborne must be a boolean');
  const source = record(raw.bones) ? raw.bones : raw;
  if (source !== raw) {
    for (const key of Object.keys(raw)) {
      if (!RESERVED_POSE_KEYS.has(key)) errors.push(`move "${key}" inside bones`);
    }
    for (const key of Object.keys(source)) {
      if (RESERVED_POSE_KEYS.has(key)) errors.push(`move "${key}" outside bones`);
    }
  }
  const merged = useRestPose ? { ...DEFAULT_REST_POSE, ...source } : source;

  function apply(key: string, val: unknown) {
    if (RESERVED_POSE_KEYS.has(key)) return;
    const isPos = key.endsWith('.pos');
    const name = isPos ? key.slice(0, -4) : key;
    if (!vector(val)) {
      errors.push(`Invalid 3-number tuple for "${key}"`);
      return;
    }
    const [x, y, z] = val;
    if (isPos) {
      const limit = offsetLimit(name);
      if (!limit) {
        errors.push(`"${key}" cannot translate. Use pos for the root or a rotation for this joint`);
        return;
      }
      if (Math.hypot(x, y, z) > limit) {
        errors.push(`"${key}" exceeds its ${Number((limit * 100).toFixed(1))} cm translation limit`);
        return;
      }
    }
    function write(bone: Bone) {
      const mirror = bone.endsWith('R');
      if (isPos) posOffsets[bone] = mirror ? [-x || 0, y, z] : [x, y, z];
      else rotDeg[bone] = mirror ? [x, -y || 0, -z || 0] : [x, y, z];
    }
    if (isPaired(name)) {
      write(`${name}L`);
      write(`${name}R`);
    } else if (isBone(name)) {
      write(name);
    } else {
      errors.push(`Unknown bone "${name}" (from key "${key}")`);
    }
  }

  // paired values first, so a specific side wins regardless of property order.
  const sided = (key: string) => /[LR](?:\.pos)?$/.test(key);
  for (const [key, val] of Object.entries(merged)) if (!sided(key)) apply(key, val);
  for (const [key, val] of Object.entries(source)) if (sided(key)) apply(key, val);
  if (raw.pos !== undefined) {
    if (posOffsets.hips) errors.push('choose just one of pos and hips.pos');
    else if (vector(raw.pos)) posOffsets.hips = [...raw.pos];
    else errors.push('Invalid pose.pos (expected [x, y, z])');
  }

  let fingers: Fingers | undefined;
  for (const key of ['fingers', 'fingersL', 'fingersR'] as const) {
    if (raw[key] === undefined) continue;
    const angles = fingerAngles(raw[key]);
    if (typeof angles === 'string') {
      errors.push(`${key}: ${angles}`);
      continue;
    }
    fingers ??= {};
    if (key !== 'fingersR') fingers.L = angles;
    if (key !== 'fingersL') fingers.R = angles;
  }
  const contacts = contactsOf(raw.contacts, 'contacts', errors);
  if (raw.airborne === true && (raw.hold || raw.lift || posOffsets.hips || contacts?.length)) {
    errors.push('put holds, lift, root position and planted contacts on the poses around an airborne pose');
  }
  return {
    label: typeof raw.label === 'string' ? raw.label : null,
    ...(raw.airborne === true ? { airborne: true } : {}),
    hold: typeof raw.hold === 'number' && raw.hold > 0 && Number.isFinite(raw.hold) ? raw.hold : 0,
    lift: typeof raw.lift === 'number' && Number.isFinite(raw.lift) ? raw.lift : 0,
    contacts: raw.airborne === true ? [] : contacts,
    focus: list(raw.focus, 'focus', isFocus, errors),
    rotDeg, posOffsets, fingers, errors,
  };
}

export function normalizeMove(raw: unknown): NormalizedMove {
  if (!record(raw)) throw new Error('Move must be a JSON object');
  const source: unknown = Array.isArray(raw.poses) ? raw.poses : raw.keys;
  if (!Array.isArray(source) || source.length === 0) {
    throw new Error(`Move "${raw.id || 'unnamed'}" must have a non-empty "poses" or "keys" array`);
  }
  const errors: string[] = [];
  if (raw.beat !== undefined && (typeof raw.beat !== 'number' || !Number.isFinite(raw.beat) || raw.beat <= 0)) {
    errors.push('move.beat must be a positive number of seconds');
  }
  if (raw.view !== undefined && !isView(raw.view)) errors.push(`move.view: unknown view "${raw.view}"`);
  let camera: CameraAngles | undefined;
  if (raw.camera !== undefined) {
    const { azimDeg, elevDeg } = record(raw.camera) ? raw.camera : {};
    if (typeof azimDeg === 'number' && Number.isFinite(azimDeg)
      && typeof elevDeg === 'number' && Math.abs(elevDeg) < 90) {
      camera = { azimDeg, elevDeg };
    } else errors.push('move.camera needs a finite azimDeg and an elevDeg strictly between -90 and 90');
  }
  if (raw.restPose !== undefined && raw.restPose !== 'zero' && raw.restPose !== 'default') {
    errors.push('move.restPose must be "zero" or "default"');
  }
  for (const key of ['loop', 'once', 'linear', 'seated']) {
    if (raw[key] !== undefined && typeof raw[key] !== 'boolean') errors.push(`move.${key} must be a boolean`);
  }
  const defining = raw.definingPose;
  const validIndex = typeof defining === 'number' && Number.isInteger(defining) && defining >= 0 && defining < source.length;
  if (defining !== undefined && !validIndex) errors.push(`move.definingPose must be an index from 0 to ${source.length - 1}`);
  const loop = raw.loop !== undefined ? Boolean(raw.loop) : !raw.once;
  const equipment = EQUIPMENT.find(item => item === raw.equipment);
  if (raw.equipment !== undefined && !equipment) errors.push(`move.equipment: expected ${EQUIPMENT.join(', ')}`);
  const contacts = contactsOf(raw.contacts, 'move.contacts', errors);
  const normalizePose = (pose: unknown, index: number, where: string, fallback: string): NormalizedPose => {
    const { errors: problems, label, ...data } = expandPose(pose, { useRestPose: raw.restPose !== 'zero' });
    for (const error of problems) errors.push(`${where}: ${error}`);
    const curve = curveOf(record(pose) ? pose.curve : undefined, where, errors);
    const result: NormalizedPose = { index, ...data, label: label || fallback, curve };
    // unannotated Desk Break keys can carry legacy prop data. only an
    // explicit equipment choice opts a move into drawing and checking it.
    if (equipment && record(pose)) {
      const { prop, propRot } = pose;
      if (prop === 'handL' || prop === 'handR' || prop === 'hands' || vector(prop)) result.prop = prop;
      else if (prop !== undefined) errors.push(`${where}.prop: expected handL, handR, hands or [x, y, z]`);
      if (vector(propRot)) result.propRot = propRot;
      else if (propRot !== undefined) errors.push(`${where}.propRot: expected three angles in degrees`);
      equip(equipment, result, where, errors);
      for (const contact of result.contacts ?? contacts ?? []) {
        if (contact !== 'handL' && contact !== 'handR' && !isSupportHand(contact)) continue;
        const hand = contact.endsWith('L') ? 'handL' : 'handR';
        if (equipment === 'band' || equipment === 'dumbbells' || result.prop === 'hands' || result.prop === hand) {
          errors.push(`${where}: ${hand} cannot be planted and hold ${equipment} at the same time`);
        }
      }
    }
    return result;
  };
  const poses = Array.from(source, (pose: unknown, index: number) => {
    const where = `pose[${index}]`;
    const p = normalizePose(pose, index, where, `Pose ${index + 1}`);
    if (!record(pose)) return p;
    if (!loop && index === source.length - 1 && (pose.transition !== undefined || pose.via !== undefined)) {
      errors.push(`${where}: the last pose of a one-shot has no outgoing transition`);
    }
    if (pose.transition !== undefined) {
      if (typeof pose.transition === 'number' && Number.isFinite(pose.transition) && pose.transition > 0) {
        p.transition = pose.transition;
      } else errors.push(`${where}.transition must be a positive number of seconds`);
    }
    if (pose.via !== undefined) {
      if (!Array.isArray(pose.via)) errors.push(`${where}.via must be an array of intermediate poses`);
      else p.via = Array.from(pose.via, (point: unknown, i: number) => {
        const path = `${where}.via[${i}]`;
        if (record(point) && ('hold' in point || 'via' in point || 'transition' in point)) {
          errors.push(`${path}: put hold, via and transition on the numbered pose`);
        }
        const via = normalizePose(point, index, path, `Via ${i + 1}`);
        if (!record(point) || !point.label) via.autoLabel = true;
        return via;
      });
    }
    return p;
  });
  // once requested on a side, keep that hand visible even on unspecified (open) poses.
  const all = poses.flatMap((p) => [p, ...(p.via ?? [])]);
  for (const side of ['L', 'R'] as const) {
    if (all.some((p) => p.fingers?.[side])) {
      for (const pose of all) (pose.fingers ??= {})[side] ??= [0, 0, 0];
    }
  }
  const support = isSupport(raw.support) ? raw.support : raw.seated ? 'chair' : null;
  const seated = support === 'chair' || support === 'stool' || support === 'couch';
  if (all[0].airborne || (!loop && all[all.length - 1].airborne)) {
    errors.push('an airborne pose needs a takeoff before it and a landing after it');
  }
  if (seated && all.some(p => p.airborne)) errors.push('use lift for a seated move, not airborne');
  if (raw.support !== undefined && !isSupport(raw.support)) errors.push(`move.support: unknown support "${raw.support}"`);
  if (typeof raw.seated === 'boolean' && raw.seated !== seated) errors.push('move.seated conflicts with move.support');
  const braced = (p: NormalizedWaypoint) => p.contacts?.some(isSupportHand);
  if (!support && (contacts?.some(isSupportHand) || poses.some((p) => braced(p) || p.via?.some(braced)))) {
    errors.push('supportHandL and supportHandR require a support or seated: true');
  }
  const steps = Array.isArray(raw.steps_en) ? raw.steps_en : raw.steps;
  const linear = Boolean(raw.linear);
  return {
    id: String(raw.id || 'untitled-move'),
    name: String(raw.name || raw.en || raw.id || 'Untitled Move'),
    category: typeof raw.category === 'string' ? raw.category : null,
    source: typeof raw.source === 'string' ? raw.source : raw.he ? 'desk-break' : 'custom',
    steps: Array.isArray(steps) ? steps.filter((s): s is string => typeof s === 'string') : [],
    beat: typeof raw.beat === 'number' && raw.beat > 0 && Number.isFinite(raw.beat) ? raw.beat : 1.2,
    loop,
    linear,
    curve: curveOf(raw.curve, 'move', errors) || (linear ? 'linear' : 'ease'),
    seated, support,
    ...(equipment ? { equipment } : {}),
    view: isView(raw.view) ? raw.view : 'full',
    camera,
    explicitView: isView(raw.view),
    contacts,
    focus: list(raw.focus, 'move.focus', isFocus, errors),
    definingPose: validIndex ? defining : poses.length > 1 ? 1 : 0,
    poses,
    schemaErrors: errors,
  };
}
