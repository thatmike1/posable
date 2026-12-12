// authoring helpers. return ordinary pose data and stay out of the browser player.
import type { Frame, SolvedMove } from './solver.js';
import { PALM } from './support.js';
import { closestOnSegment, HEAD_OFFSET, segmentDistance } from './body.js';
import { balancePoint } from './flight.js';
import { BONE_NAMES, SIDED_BASES, boneLowestY, filledBones, isBone, type Bone, type FK } from './figure.js';
import { m3MulVec, v3Add, v3Dist, v3Sub, type Vec3 } from './math.js';
import { mirrorAngle, requireVector } from './reach.js';
import type { Pose } from './move.js';
import { CONTACTS, contactOrigin } from './contacts.js';
import { handGeometry, type Digit } from './hands.js';
export { aimLimb, type ReachGoal, type LimbAngles, type Reach } from './reach.js';
export { placeFeet, type FootTarget, type Stance, type StancePose } from './stance.js';
export { aimPalm, type PalmGoal, type PalmReach } from './palm.js';
export { trackFeet } from './footwork.js';

// insert samples from the actual player path. a fresh solve with a higher
// bake rate may make different decisions about planting hands and feet.
export function playbackFrames(solved: SolvedMove, { substeps = 4, maxFrames = 18001 } = {}): Frame[] {
  if (!Number.isSafeInteger(substeps) || substeps < 1) throw new RangeError('substeps must be a positive integer');
  if (!Number.isSafeInteger(maxFrames) || maxFrames < 2) throw new RangeError('maxFrames must be an integer of at least 2');
  const { frames } = solved;
  if ((frames.length - 1) * substeps + 1 > maxFrames) {
    throw new RangeError(`Playback exceeds ${maxFrames} frames. Reduce substeps or split the move`);
  }
  if (substeps === 1) return frames;
  const samples = [frames[0]];
  for (let i = 1; i < frames.length; i++) {
    const start = frames[i - 1].time;
    const end = frames[i];
    for (let j = 1; j < substeps; j++) {
      samples.push(solved.sampleAt(start + (end.time - start) * j / substeps));
    }
    // sampleAt(duration) wraps a loop. keep its actual last frame for seam checks.
    samples.push(end);
  }
  return samples;
}

function swap<T, K extends keyof T>(source: T, left: K, right: K) {
  const l = source[left], r = source[right];
  if (l === undefined) delete source[right];
  else source[right] = l;
  if (r === undefined) delete source[left];
  else source[left] = r;
}
function reflect([x, y, z]: Vec3): Vec3 { return [-x || 0, y, z]; }
function opposite(value: string) { return value.replace(/[LR]$/, s => s === 'L' ? 'R' : 'L'); }

// after swapping sides an author can edit a vector or list independently.
// nested bones, individual finger bends and waypoints are handled below.
function copyFields<T extends object>(value: T): T {
  const entries = Object.entries(value).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]);
  return Object.fromEntries(entries) as T;
}

// side-specific angles and shoulder translations are written in the left-side
// convention. swap them as-is. central bones and the root actually change sign.
export function mirrorPose(pose: Pose): Pose {
  const out = copyFields(pose);
  if ('bones' in out) out.bones = copyFields(out.bones);
  const bones = 'bones' in out ? out.bones : out;
  for (const base of SIDED_BASES) swap(bones, `${base}L`, `${base}R`);
  swap(bones, 'armL.pos', 'armR.pos');
  for (const bone of ['hips', 'spine', 'neck'] as const) {
    if (bones[bone]) bones[bone] = mirrorAngle(bones[bone]);
  }
  for (const key of ['hips.pos', 'neck.pos'] as const) {
    if (bones[key]) bones[key] = reflect(bones[key]);
  }
  for (const key of ['fingers', 'fingersL', 'fingersR'] as const) {
    const shape = out[key];
    if (typeof shape === 'object' && !Array.isArray(shape)) out[key] = copyFields(shape);
  }
  swap(out, 'fingersL', 'fingersR');
  if (out.pos) out.pos = reflect(out.pos);
  if (out.propRot) out.propRot = mirrorAngle(out.propRot);
  if (Array.isArray(out.prop)) out.prop = reflect(out.prop);
  else if (out.prop === 'handL') out.prop = 'handR';
  else if (out.prop === 'handR') out.prop = 'handL';
  if (out.focus) out.focus = out.focus.map(f => {
    const other = opposite(f);
    return isBone(other) ? other : f;
  });
  if (out.contacts) out.contacts = out.contacts.map(c => CONTACTS.find(k => k === opposite(c)) ?? c);
  if (out.via) out.via = out.via.map(mirrorPose);
  return out;
}

export function pointOn(fk: FK, bone: Bone, local: Vec3): Vec3 {
  if (!isBone(bone)) throw new RangeError(`Unknown bone "${bone}"`);
  requireVector('local', local);
  return v3Add(fk.worldPos[bone], m3MulVec(fk.worldRot[bone], local));
}

export function measure(frame: Frame) {
  const { fk } = frame;
  const joints = filledBones<Vec3>([0, 0, 0]);
  const lowestY = filledBones(0);
  for (const bone of BONE_NAMES) {
    joints[bone] = [...fk.worldPos[bone]];
    lowestY[bone] = boneLowestY(fk, bone);
  }
  const tips: Partial<Record<`${Digit['name']}${'L' | 'R'}`, Vec3>> = {};
  for (const side of ['L', 'R'] as const) {
    const angles = frame.fingers?.[side];
    if (!angles) continue;
    const hand = `hand${side}` as const;
    for (const { name, joints, radius } of handGeometry(fk, side, angles).digits) {
      tips[`${name}${side}`] = joints[joints.length - 1];
      for (const p of joints) lowestY[hand] = Math.min(lowestY[hand], p[1] - radius);
    }
  }
  const props: Partial<Record<'prop' | 'propL' | 'propR', Vec3>> = {};
  if (frame.props) {
    const [first, second] = frame.props;
    if (second) {
      props.propL = [...first.center];
      props.propR = [...second.center];
    } else {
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

export type PointName = keyof ReturnType<typeof measure>['points'];
export type Segment = readonly [PointName, PointName];
export type Reference = PointName | Segment;

function getPoint(points: ReturnType<typeof measure>['points'], key: PointName) {
  const position = points[key];
  if (!Array.isArray(position)) throw new RangeError(`Unknown or unavailable point "${key}"`);
  return position;
}

function range() {
  return { min: { metres: Infinity, time: 0 }, max: { metres: -Infinity, time: 0 } };
}
function include(values: ReturnType<typeof range>, metres: number, time: number) {
  if (metres < values.min.metres) values.min = { metres, time };
  if (metres > values.max.metres) values.max = { metres, time };
}

// measure the closest approach between two moving segments. the nearest
// points can slide along either segment as the limbs turn.
export function trackGap(frames: readonly Frame[], first: Segment, second: Segment) {
  if (!frames.length) throw new RangeError('Choose at least one frame to track');
  for (const segment of [first, second]) {
    if (!Array.isArray(segment) || segment.length !== 2) throw new RangeError('A segment needs two points');
  }
  const distance = range();
  for (const frame of frames) {
    const { points, time } = measure(frame);
    include(distance, segmentDistance(
      getPoint(points, first[0]), getPoint(points, first[1]),
      getPoint(points, second[0]), getPoint(points, second[1]),
    ), time);
  }
  return { segments: [first, second] as const, distance };
}

// with no reference the axes are world coordinates and distance is drift
// from the first frame. otherwise all readings use the reference at that
// instant, including the closest point on a moving segment.
export function trackPoint(frames: readonly Frame[], point: PointName, relativeTo?: Reference) {
  if (!frames.length) throw new RangeError('Choose at least one frame to track');
  if (Array.isArray(relativeTo) && relativeTo.length !== 2) throw new RangeError('A segment needs two points');
  const x = range(), y = range(), z = range(), distance = range();
  let first: Vec3 | undefined, previous: Vec3 | undefined, travel = 0;
  for (const frame of frames) {
    const { points, time } = measure(frame);
    const get = (key: PointName) => getPoint(points, key);
    const p = get(point);
    first ??= p;
    const reference = relativeTo === undefined ? undefined : typeof relativeTo === 'string'
      ? get(relativeTo) : closestOnSegment(p, get(relativeTo[0]), get(relativeTo[1]));
    const delta = reference ? v3Sub(p, reference) : p;
    include(x, delta[0], time);
    include(y, delta[1], time);
    include(z, delta[2], time);
    include(distance, v3Dist(p, reference ?? first), time);
    if (previous) travel += v3Dist(previous, delta);
    previous = delta;
  }
  return { point, relativeTo, x, y, z, distance, travel };
}
