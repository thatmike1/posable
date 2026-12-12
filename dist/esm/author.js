import { PALM } from './support.js';
import { closestOnSegment, HEAD_OFFSET, segmentDistance } from './body.js';
import { balancePoint } from './flight.js';
import { BONE_NAMES, BONE_OFFSETS, BONE_PARENTS, LIMBS, SIDED_BASES, boneLowestY, filledBones, isBone, } from './figure.js';
import { RAD, clamp, m3FromEulerYZX, m3Mul, m3MulVec, m3RotX, m3ToEulerYZX, m3Transpose, v3Add, v3Cross, v3Dist, v3Len, v3Norm, v3Scale, v3Sub, } from './math.js';
import { CONTACTS, contactOrigin } from './contacts.js';
import { handGeometry } from './hands.js';
export { trackFeet } from './footwork.js';
function swap(source, left, right) {
    const l = source[left], r = source[right];
    if (l === undefined)
        delete source[right];
    else
        source[right] = l;
    if (r === undefined)
        delete source[left];
    else
        source[left] = r;
}
function reflect([x, y, z]) { return [-x || 0, y, z]; }
function mirrorAngle([x, y, z]) { return [x, -y || 0, -z || 0]; }
function opposite(value) { return value.replace(/[LR]$/, s => s === 'L' ? 'R' : 'L'); }
function copyFields(value) {
    const entries = Object.entries(value).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]);
    return Object.fromEntries(entries);
}
export function mirrorPose(pose) {
    const out = copyFields(pose);
    if ('bones' in out)
        out.bones = copyFields(out.bones);
    const bones = 'bones' in out ? out.bones : out;
    for (const base of SIDED_BASES)
        swap(bones, `${base}L`, `${base}R`);
    swap(bones, 'armL.pos', 'armR.pos');
    for (const bone of ['hips', 'spine', 'neck']) {
        if (bones[bone])
            bones[bone] = mirrorAngle(bones[bone]);
    }
    for (const key of ['hips.pos', 'neck.pos']) {
        if (bones[key])
            bones[key] = reflect(bones[key]);
    }
    for (const key of ['fingers', 'fingersL', 'fingersR']) {
        const shape = out[key];
        if (typeof shape === 'object' && !Array.isArray(shape))
            out[key] = copyFields(shape);
    }
    swap(out, 'fingersL', 'fingersR');
    if (out.pos)
        out.pos = reflect(out.pos);
    if (out.propRot)
        out.propRot = mirrorAngle(out.propRot);
    if (Array.isArray(out.prop))
        out.prop = reflect(out.prop);
    else if (out.prop === 'handL')
        out.prop = 'handR';
    else if (out.prop === 'handR')
        out.prop = 'handL';
    if (out.focus)
        out.focus = out.focus.map(f => {
            const other = opposite(f);
            return isBone(other) ? other : f;
        });
    if (out.contacts)
        out.contacts = out.contacts.map(c => CONTACTS.find(k => k === opposite(c)) ?? c);
    if (out.via)
        out.via = out.via.map(mirrorPose);
    return out;
}
function requireVector(name, value) {
    if (!Array.isArray(value) || value.length !== 3 || !Number.isFinite(value[0]) ||
        !Number.isFinite(value[1]) || !Number.isFinite(value[2])) {
        throw new RangeError(`${name} must be a finite 3-number vector`);
    }
}
export function pointOn(fk, bone, local) {
    if (!isBone(bone))
        throw new RangeError(`Unknown bone "${bone}"`);
    requireVector('local', local);
    return v3Add(fk.worldPos[bone], m3MulVec(fk.worldRot[bone], local));
}
export function aimLimb(fk, goal) {
    const limb = LIMBS.find(item => item.end === goal.end);
    if (!limb)
        throw new RangeError('Choose handL, handR, footL or footR');
    requireVector('target', goal.target);
    requireVector('bendToward', goal.bendToward);
    if (goal.rotation !== undefined && goal.along !== undefined)
        throw new RangeError('Choose rotation or along');
    if (goal.rotation === undefined && goal.marker !== undefined)
        throw new RangeError('marker requires rotation');
    const { upper, mid, end, side, sign } = limb;
    const start = fk.worldPos[upper], parent = fk.worldRot[BONE_PARENTS[upper]];
    const first = v3Len(BONE_OFFSETS[mid]);
    const along = goal.rotation === undefined ? goal.along ?? 0 : 0;
    if (!Number.isFinite(along) || along < 0)
        throw new RangeError('along must be non-negative metres');
    const second = v3Len(BONE_OFFSETS[end]) + along;
    let target = goal.target, rotation;
    if (goal.rotation !== undefined) {
        requireVector('rotation', goal.rotation);
        rotation = m3FromEulerYZX(...goal.rotation);
        if (goal.marker !== undefined) {
            requireVector('marker', goal.marker);
            target = v3Sub(target, m3MulVec(rotation, goal.marker));
        }
    }
    const delta = v3Sub(target, start), distance = v3Len(delta);
    const min = Math.abs(first - second), max = first + second;
    if (!Number.isFinite(distance) || !distance)
        throw new RangeError('Give a finite target distinct from the shoulder or hip');
    if (distance > max + 1e-10 || distance < min - 1e-10)
        return { ok: false, distance, min, max };
    const direction = v3Norm(delta);
    const normal = v3Cross(v3Sub(goal.bendToward, start), direction);
    if (!(v3Len(normal) > 1e-8))
        throw new RangeError('bendToward must be off the line to the target');
    const x = v3Scale(v3Norm(normal), sign);
    const pole = v3Scale(v3Cross(direction, x), sign);
    const alongRay = (first * first - second * second + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, first * first - alongRay * alongRay));
    const arm = v3Add(v3Scale(direction, alongRay), v3Scale(pole, height));
    const middle = v3Add(start, arm);
    const y = v3Scale(v3Norm(arm), -1), z = v3Cross(x, y);
    const upperWorld = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
    const bend = sign * Math.acos(clamp((distance * distance - first * first - second * second) / (2 * first * second), -1, 1));
    const convert = (local) => {
        const angles = m3ToEulerYZX(local);
        return side === 'R' ? mirrorAngle(angles) : angles;
    };
    const angles = {
        [upper]: convert(m3Mul(m3Transpose(parent), upperWorld)),
        [mid]: [bend * RAD, 0, 0],
        [end]: rotation ? convert(m3Mul(m3Transpose(m3Mul(upperWorld, m3RotX(bend))), rotation)) : [0, 0, 0],
    };
    return { ok: true, angles, middle };
}
export function measure(frame) {
    const { fk } = frame;
    const joints = filledBones([0, 0, 0]);
    const lowestY = filledBones(0);
    for (const bone of BONE_NAMES) {
        joints[bone] = [...fk.worldPos[bone]];
        lowestY[bone] = boneLowestY(fk, bone);
    }
    const tips = {};
    for (const side of ['L', 'R']) {
        const angles = frame.fingers?.[side];
        if (!angles)
            continue;
        const hand = `hand${side}`;
        for (const { name, joints, radius } of handGeometry(fk, side, angles).digits) {
            tips[`${name}${side}`] = joints[joints.length - 1];
            for (const p of joints)
                lowestY[hand] = Math.min(lowestY[hand], p[1] - radius);
        }
    }
    const props = {};
    if (frame.props) {
        const [first, second] = frame.props;
        if (second) {
            props.propL = [...first.center];
            props.propR = [...second.center];
        }
        else {
            props.prop = [...first.center];
            if (first.kind === 'band') {
                props.propL = [...first.ends[0]];
                props.propR = [...first.ends[1]];
            }
        }
    }
    const points = {
        ...joints,
        ...props,
        ...tips,
        balance: balancePoint(fk),
        head: pointOn(fk, 'neck', HEAD_OFFSET),
        palmL: pointOn(fk, 'handL', PALM), palmR: pointOn(fk, 'handR', PALM),
        heelL: contactOrigin(fk, 'heelL'), heelR: contactOrigin(fk, 'heelR'),
        toeL: contactOrigin(fk, 'toeL'), toeR: contactOrigin(fk, 'toeR'),
    };
    return {
        time: frame.time, label: frame.label, poseIndex: frame.poseIndex, points, lowestY,
        airborne: !!frame.airborne,
        planted: [...frame.planted], declared: frame.declaredContacts?.slice(),
    };
}
function getPoint(points, key) {
    const position = points[key];
    if (!Array.isArray(position))
        throw new RangeError(`Unknown or unavailable point "${key}"`);
    return position;
}
function range() {
    return { min: { metres: Infinity, time: 0 }, max: { metres: -Infinity, time: 0 } };
}
function include(values, metres, time) {
    if (metres < values.min.metres)
        values.min = { metres, time };
    if (metres > values.max.metres)
        values.max = { metres, time };
}
export function trackGap(frames, first, second) {
    if (!frames.length)
        throw new RangeError('Choose at least one frame to track');
    for (const segment of [first, second]) {
        if (!Array.isArray(segment) || segment.length !== 2)
            throw new RangeError('A segment needs two points');
    }
    const distance = range();
    for (const frame of frames) {
        const { points, time } = measure(frame);
        include(distance, segmentDistance(getPoint(points, first[0]), getPoint(points, first[1]), getPoint(points, second[0]), getPoint(points, second[1])), time);
    }
    return { segments: [first, second], distance };
}
export function trackPoint(frames, point, relativeTo) {
    if (!frames.length)
        throw new RangeError('Choose at least one frame to track');
    if (Array.isArray(relativeTo) && relativeTo.length !== 2)
        throw new RangeError('A segment needs two points');
    const x = range(), y = range(), z = range(), distance = range();
    let first, previous, travel = 0;
    for (const frame of frames) {
        const { points, time } = measure(frame);
        const get = (key) => getPoint(points, key);
        const p = get(point);
        first ?? (first = p);
        const reference = relativeTo === undefined ? undefined : typeof relativeTo === 'string'
            ? get(relativeTo) : closestOnSegment(p, get(relativeTo[0]), get(relativeTo[1]));
        const delta = reference ? v3Sub(p, reference) : p;
        include(x, delta[0], time);
        include(y, delta[1], time);
        include(z, delta[2], time);
        include(distance, v3Dist(p, reference ?? first), time);
        if (previous)
            travel += v3Dist(previous, delta);
        previous = delta;
    }
    return { point, relativeTo, x, y, z, distance, travel };
}
