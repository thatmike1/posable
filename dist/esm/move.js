import { isBone, isPaired } from './figure.js';
import { isView } from './camera.js';
export const DEFAULT_REST_POSE = {
    arm: [0, 0, 6],
    elbow: [-6, 0, 0],
};
export const CONTACTS = ['footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR'];
const RESERVED_POSE_KEYS = new Set([
    'label', 'hold', 'lift', 'pos', 'contacts', 'focus', 'bones', 'prop', 'propRot', 'curve',
]);
function record(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
function vector(value) {
    return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}
function list(value, key, valid, errors) {
    if (value == null)
        return null;
    if (!Array.isArray(value)) {
        errors.push(`${key} must be an array`);
        return null;
    }
    const result = [];
    for (const [i, item] of value.entries()) {
        if (typeof item === 'string' && valid(item))
            result.push(item);
        else
            errors.push(`${key}[${i}]: unknown value ${JSON.stringify(item)}`);
    }
    return result;
}
const isContact = (s) => CONTACTS.some((c) => s === c);
const isFocus = (s) => isBone(s) || s === 'arms' || s === 'legs' || s === 'torso';
function curveOf(value, where, errors) {
    if (value == null)
        return null;
    if (value === 'ease' || value === 'linear' || value === 'smooth')
        return value;
    if (value === 'arc')
        return 'smooth';
    errors.push(`${where}: curve must be one of ease, linear, smooth, arc, got "${value}"`);
    return null;
}
export function expandPose(value, { useRestPose = true } = {}) {
    const rotDeg = {};
    const posOffsets = {};
    const errors = [];
    const raw = record(value) ? value : {};
    if (raw !== value)
        errors.push('expected a pose object');
    const source = record(raw.bones) ? raw.bones : raw;
    const merged = useRestPose ? { ...DEFAULT_REST_POSE, ...source } : source;
    function apply(key, val) {
        if (RESERVED_POSE_KEYS.has(key))
            return;
        const isPos = key.endsWith('.pos');
        const name = isPos ? key.slice(0, -4) : key;
        if (!vector(val)) {
            errors.push(`Invalid 3-number tuple for "${key}"`);
            return;
        }
        const [x, y, z] = val;
        function write(bone) {
            const mirror = bone.endsWith('R');
            if (isPos)
                posOffsets[bone] = mirror ? [-x || 0, y, z] : [x, y, z];
            else
                rotDeg[bone] = mirror ? [x, -y || 0, -z || 0] : [x, y, z];
        }
        if (isPaired(name)) {
            write(`${name}L`);
            write(`${name}R`);
        }
        else if (isBone(name)) {
            write(name);
        }
        else {
            errors.push(`Unknown bone "${name}" (from key "${key}")`);
        }
    }
    const sided = (key) => /[LR](?:\.pos)?$/.test(key);
    for (const [key, val] of Object.entries(merged))
        if (!sided(key))
            apply(key, val);
    for (const [key, val] of Object.entries(source))
        if (sided(key))
            apply(key, val);
    if (raw.pos !== undefined && !posOffsets.hips) {
        if (vector(raw.pos))
            posOffsets.hips = [...raw.pos];
        else
            errors.push('Invalid pose.pos (expected [x, y, z])');
    }
    return {
        label: typeof raw.label === 'string' ? raw.label : null,
        hold: typeof raw.hold === 'number' && raw.hold > 0 && Number.isFinite(raw.hold) ? raw.hold : 0,
        lift: typeof raw.lift === 'number' && Number.isFinite(raw.lift) ? raw.lift : 0,
        contacts: list(raw.contacts, 'contacts', isContact, errors),
        focus: list(raw.focus, 'focus', isFocus, errors),
        rotDeg, posOffsets, errors,
    };
}
export function normalizeMove(raw) {
    if (!record(raw))
        throw new Error('Move must be a JSON object');
    const source = Array.isArray(raw.poses) ? raw.poses : raw.keys;
    if (!Array.isArray(source) || source.length === 0) {
        throw new Error(`Move "${raw.id || 'unnamed'}" must have a non-empty "poses" or "keys" array`);
    }
    const errors = [];
    const poses = source.map((pose, index) => {
        const { errors: problems, label, ...data } = expandPose(pose, { useRestPose: raw.restPose !== 'zero' });
        const where = `pose[${index}]`;
        for (const error of problems)
            errors.push(`${where}: ${error}`);
        const curve = curveOf(record(pose) ? pose.curve : undefined, where, errors);
        return { index, ...data, label: label || `Pose ${index + 1}`, curve };
    });
    const steps = Array.isArray(raw.steps_en) ? raw.steps_en : raw.steps;
    const linear = Boolean(raw.linear);
    return {
        id: String(raw.id || 'untitled-move'),
        name: String(raw.name || raw.en || raw.id || 'Untitled Move'),
        category: typeof raw.category === 'string' ? raw.category : null,
        source: typeof raw.source === 'string' ? raw.source : raw.he ? 'desk-break' : 'custom',
        steps: Array.isArray(steps) ? steps.filter((s) => typeof s === 'string') : [],
        beat: typeof raw.beat === 'number' && raw.beat > 0 && Number.isFinite(raw.beat) ? raw.beat : 1.2,
        loop: raw.loop !== undefined ? Boolean(raw.loop) : !raw.once,
        linear,
        curve: curveOf(raw.curve, 'move', errors) || (linear ? 'linear' : 'ease'),
        seated: Boolean(raw.seated),
        view: isView(raw.view) ? raw.view : 'full',
        explicitView: isView(raw.view),
        contacts: list(raw.contacts, 'move.contacts', isContact, errors),
        focus: list(raw.focus, 'move.focus', isFocus, errors),
        definingPose: typeof raw.definingPose === 'number' ? raw.definingPose : poses.length > 1 ? 1 : 0,
        poses,
        schemaErrors: errors,
    };
}
