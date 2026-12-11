// Move normalization & validation.
// Accepts both native posable moves and raw Desk Break exercise JSONs.

import { BONE_NAMES, SIDED_BASES } from './figure.js';

export const DEFAULT_REST_POSE = {
  arm: [0, 0, 6],
  elbow: [-6, 0, 0],
};

const KNOWN_BONES = new Set(BONE_NAMES);
const VALID_VIEWS = new Set(['full', 'front', 'side', 'three-quarter', 'floor', 'upper', 'head']);
// how a segment travels from one pose to the next: 'ease' (default, eases in and out on a straight
// path), 'linear' (straight, constant speed) or 'smooth' (alias 'arc': a curve through the neighbouring
// poses at an even speed, for circles and arcs, stopping only at holds and at the ends of a one-shot)
export const CURVES = new Set(['ease', 'linear', 'smooth', 'arc']);

const RESERVED_POSE_KEYS = new Set([
  'label', 'hold', 'lift', 'pos', 'contacts', 'focus', 'bones', 'prop', 'propRot', 'curve',
]);

/**
 * Expand a single pose's shorthand bone map into explicit per-bone degrees and local offsets.
 * Mirrors right-side values: (x, -y, -z) for rotations and (-x, y, z) for offsets,
 * matching Desk Break's expand() semantics so right-side angles are authored just like left-side.
 */
export function expandPose(rawPose, { useRestPose = true } = {}) {
  const rotDeg = {};
  const posOffsets = {};
  const errors = [];

  const source = rawPose.bones && typeof rawPose.bones === 'object' ? rawPose.bones : rawPose;
  const merged = useRestPose ? { ...DEFAULT_REST_POSE, ...source } : { ...source };

  const applyEntry = (key, val) => {
    if (RESERVED_POSE_KEYS.has(key)) return;
    let k = key;
    if (k === 'pos') k = 'hips.pos';
    const isPos = k.endsWith('.pos');
    const name = isPos ? k.slice(0, -4) : k;

    if (!Array.isArray(val) || val.length !== 3 || val.some((n) => typeof n !== 'number' || Number.isNaN(n))) {
      errors.push(`Invalid 3-number tuple for "${key}"`);
      return;
    }

    let targets;
    if (SIDED_BASES.includes(name)) {
      targets = [[`${name}L`, false], [`${name}R`, true]];
    } else {
      const mirror = name.endsWith('R') && SIDED_BASES.includes(name.slice(0, -1));
      targets = [[name, mirror]];
    }

    for (const [bone, mirror] of targets) {
      if (!KNOWN_BONES.has(bone)) {
        errors.push(`Unknown bone "${bone}" (from key "${key}")`);
        continue;
      }
      if (isPos) {
        posOffsets[bone] = mirror ? [-val[0] || 0, val[1], val[2]] : [val[0], val[1], val[2]];
      } else {
        rotDeg[bone] = mirror ? [val[0], -val[1] || 0, -val[2] || 0] : [val[0], val[1], val[2]];
      }
    }
  };

  // Pass 1: apply defaults & paired shorthand
  for (const [key, val] of Object.entries(merged)) {
    applyEntry(key, val);
  }

  // Pass 2: specific L/R entries in raw pose always win over paired shorthand
  for (const [key, val] of Object.entries(source)) {
    if (RESERVED_POSE_KEYS.has(key)) continue;
    const isPos = key.endsWith('.pos');
    const name = isPos ? key.slice(0, -4) : key;
    if ((name.endsWith('L') || name.endsWith('R')) && SIDED_BASES.includes(name.slice(0, -1))) {
      applyEntry(key, val);
    }
  }

  // Handle top-level pos on pose wrapper even when `bones` sub-object is used
  if (rawPose.pos && !posOffsets.hips) {
    if (Array.isArray(rawPose.pos) && rawPose.pos.length === 3) {
      posOffsets.hips = [...rawPose.pos];
    } else {
      errors.push('Invalid pose.pos (expected [x, y, z])');
    }
  }

  return {
    label: typeof rawPose.label === 'string' ? rawPose.label : null,
    hold: typeof rawPose.hold === 'number' && rawPose.hold > 0 ? rawPose.hold : 0,
    lift: typeof rawPose.lift === 'number' ? rawPose.lift : 0,
    contacts: Array.isArray(rawPose.contacts) ? [...rawPose.contacts] : null,
    focus: Array.isArray(rawPose.focus) ? [...rawPose.focus] : null,
    rotDeg,
    posOffsets,
    errors,
  };
}

/**
 * Normalize either a native posable move or a raw Desk Break exercise JSON
 * into a canonical Move object.
 */
export function normalizeMove(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Move must be a JSON object');
  }

  const rawPoses = Array.isArray(raw.poses) ? raw.poses : Array.isArray(raw.keys) ? raw.keys : null;
  if (!rawPoses || rawPoses.length === 0) {
    throw new Error(`Move "${raw.id || 'unnamed'}" must have a non-empty "poses" or "keys" array`);
  }

  const errors = [];
  const id = String(raw.id || 'untitled-move');
  const name = String(raw.name || raw.en || raw.id || 'Untitled Move');
  const beat = typeof raw.beat === 'number' && raw.beat > 0 ? raw.beat : 1.2;
  const loop = raw.loop !== undefined ? Boolean(raw.loop) : !Boolean(raw.once);
  const linear = Boolean(raw.linear);
  const curveOf = (c, where) => {
    if (c === undefined || c === null) return null;
    if (!CURVES.has(c)) {
      errors.push(`${where}: curve must be one of ${[...CURVES].join(', ')}, got "${c}"`);
      return null;
    }
    return c === 'arc' ? 'smooth' : c;
  };
  const seated = Boolean(raw.seated);
  const explicitView = Boolean(raw.view && VALID_VIEWS.has(raw.view));
  const view = explicitView ? raw.view : 'full';
  const useRestPose = raw.restPose !== 'zero';

  const poses = [];

  for (let i = 0; i < rawPoses.length; i++) {
    const expanded = expandPose(rawPoses[i] || {}, { useRestPose });
    for (const err of expanded.errors) {
      errors.push(`pose[${i}]: ${err}`);
    }
    poses.push({
      index: i,
      label: expanded.label || `Pose ${i + 1}`,
      hold: expanded.hold,
      lift: expanded.lift,
      contacts: expanded.contacts,
      focus: expanded.focus,
      rotDeg: expanded.rotDeg,
      posOffsets: expanded.posOffsets,
      curve: curveOf((rawPoses[i] || {}).curve, `pose[${i}]`),
    });
  }
  const curve = curveOf(raw.curve, 'move') || (linear ? 'linear' : 'ease');

  return {
    id,
    name,
    category: raw.category || null,
    source: raw.source || (raw.he ? 'desk-break' : 'custom'),
    steps: Array.isArray(raw.steps_en) ? raw.steps_en : Array.isArray(raw.steps) ? raw.steps : [],
    beat,
    loop,
    linear,
    curve,
    seated,
    view,
    explicitView,
    contacts: Array.isArray(raw.contacts) ? [...raw.contacts] : null,
    focus: Array.isArray(raw.focus) ? [...raw.focus] : null,
    definingPose: typeof raw.definingPose === 'number' ? raw.definingPose : (poses.length > 1 ? 1 : 0),
    poses,
    schemaErrors: errors,
  };
}
