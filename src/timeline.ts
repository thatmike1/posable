// put the authored poses, holds and waypoints on a single clock. these
// samples are the intended movement, before planting and collision checks.
import {
  BONE_NAMES, SEAT_HEIGHT, boneLowestY, evaluateFK, filledBones, isBone, lowestContactY,
  type BoneMap, type FK, type Offsets,
} from './figure.js';
import {
  clamp, m3FromEulerYZX, quatDot, quatFromM3, quatIdentity, quatNeg, quatSlerp, smoothstep,
  v3Len, v3Lerp, v3Scale, type Quat, type Vec3,
} from './math.js';
import { offsetLimit, type Contact, type Curve, type Focus, type NormalizedMove, type NormalizedPose } from './move.js';
import { interpolateFingers, type Fingers } from './hands.js';

export type PoseTime = {
  index: number; label: string; time: number; holdEnd: number;
  via?: { label: string; time: number }[];
};
export type FocusWeights = Partial<BoneMap<number>>;
export type Sample = {
  poseIndex: number;
  label: string;
  airborne?: boolean;
  quats: BoneMap<Quat>;
  posOffsets: Offsets;
  rootOffset: Vec3;
  focus: Focus[] | null;
  fingers?: Fingers;
};
type Key = Sample & {
  time: number; lift: number; contacts: Contact[] | null; curve: Curve;
  held: boolean; holdStart?: boolean;
  prop?: NormalizedPose['prop']; propRot?: Vec3;
};
type RawSample = Sample & { lift: number; contacts: Contact[] | null; focusWeights: FocusWeights };
type Timeline = { keyframes: Key[]; poseTimes: PoseTime[]; duration: number; loop: boolean };

// while sitting on the floor, a braced hand can dip between poses before
// the elbow bends to meet its target. only let the settled hand lift the body.
export function floorBeforeIK(fk: FK, contacts: Contact[] | null) {
  if (!contacts?.includes('hips')) return lowestContactY(fk);
  let min = Infinity;
  for (const bone of BONE_NAMES) {
    if ((bone === 'handL' || bone === 'handR' || bone === 'footL' || bone === 'footR') && contacts.includes(bone)) continue;
    min = Math.min(min, boneLowestY(fk, bone));
  }
  return min;
}

// build grounded keyframe sequence from a normalized move.
export function buildTimeline(move: NormalizedMove): Timeline {
  // intermediate poses guide the path without renumbering a workout's timed poses.
  const poseList: { pose: NormalizedPose; step: number; numbered: boolean }[] = [];
  for (const pose of move.poses) {
    const step = (pose.transition ?? move.beat) / (1 + (pose.via?.length ?? 0));
    poseList.push({ pose, step, numbered: true });
    for (const point of pose.via ?? []) poseList.push({ pose: point, step, numbered: false });
  }
  if (move.loop) poseList.push({ pose: { ...move.poses[0], hold: 0 }, step: 0, numbered: false });

  const keyframes: Key[] = [];
  const poseTimes: PoseTime[] = [];
  let t = 0;

  // pre-compute grounded keyframe quaternions and root offsets
  const prevQuats: Partial<BoneMap<Quat>> = {};

  for (const { pose, step, numbered } of poseList) {
    const quats = filledBones(quatIdentity());
    for (const bone of BONE_NAMES) {
      const deg = pose.rotDeg[bone];
      let q = deg ? quatFromM3(m3FromEulerYZX(deg[0], deg[1], deg[2])) : quatIdentity();
      if (prevQuats[bone] && quatDot(prevQuats[bone], q) < 0) {
        q = quatNeg(q);
      }
      prevQuats[bone] = q;
      quats[bone] = q;
    }

    // ground the keyframe
    const rawFk = evaluateFK({ quats, posOffsets: pose.posOffsets });
    const activeContacts = pose.contacts || move.contacts || null;
    let rootY = 0;
    if (move.seated) {
      rootY = SEAT_HEIGHT - lowestContactY(rawFk, true);
    } else {
      rootY = -floorBeforeIK(rawFk, activeContacts);
    }
    rootY += pose.lift || 0;

    const rootOffset: Vec3 = [0, rootY, 0];
    const activeFocus = pose.focus || move.focus || null;

    if (numbered) {
      poseTimes.push({
        index: pose.index,
        label: pose.label,
        time: Number(t.toPrecision(14)),
        holdEnd: Number((t + (pose.hold || 0)).toPrecision(14)),
        ...(pose.via?.length ? { via: pose.via.map((point, i) => ({
          label: point.label, time: Number((t + pose.hold + step * (i + 1)).toPrecision(14)),
        })) } : {}),
      });
    }

    const key: Key = {
      time: t,
      poseIndex: pose.index,
      label: pose.label,
      airborne: pose.airborne,
      quats,
      posOffsets: pose.posOffsets,
      rootOffset,
      lift: pose.lift,
      contacts: activeContacts,
      focus: activeFocus,
      fingers: pose.fingers,
      prop: pose.prop,
      propRot: pose.propRot,
      curve: pose.curve || move.curve,
      held: false,
    };
    keyframes.push(key);
    if (pose.hold > 0) {
      // zero the tangents at each end of a hold.
      t += pose.hold;
      keyframes.push({ ...key, time: t, held: true });
      key.holdStart = true;
    }

    t += step;
  }

  const duration = keyframes.length > 1 ? keyframes[keyframes.length - 1].time : move.beat;
  return { keyframes, poseTimes, duration, loop: move.loop };
}

function focusListToWeights(list: Focus[] | null) {
  const w: FocusWeights = {};
  if (!list || list.length === 0) return w;
  for (const f of list) {
    if (f === 'armL') { w.armL = 1; w.elbowL = 1; w.handL = 1; }
    else if (f === 'armR') { w.armR = 1; w.elbowR = 1; w.handR = 1; }
    else if (f === 'legL') { w.legL = 1; w.kneeL = 1; w.footL = 1; }
    else if (f === 'legR') { w.legR = 1; w.kneeR = 1; w.footR = 1; }
    else if (f === 'arms') {
      w.armL = 1; w.elbowL = 1; w.handL = 1;
      w.armR = 1; w.elbowR = 1; w.handR = 1;
    } else if (f === 'legs') {
      w.legL = 1; w.kneeL = 1; w.footL = 1;
      w.legR = 1; w.kneeR = 1; w.footR = 1;
    } else if (f === 'torso') { w.hips = 1; w.spine = 1; }
    else { w[f] = 1; }
  }
  return w;
}

export function lerpFocusWeights(wa: FocusWeights, wb: FocusWeights, u: number) {
  const out: FocusWeights = {};
  const keys = new Set([...Object.keys(wa), ...Object.keys(wb)]);
  for (const k of keys) {
    if (!isBone(k)) continue;
    const val = (wa[k] || 0) * (1 - u) + (wb[k] || 0) * u;
    if (val > 0.005) out[k] = val;
  }
  return out;
}

/**
 * sample raw interpolated FK at time `t` from the keyframe timeline (before contact settling).
 */
export function sampleRawAt(timeline: Timeline, idx: number, t: number, linear: boolean): RawSample {
  const { keyframes } = timeline;
  const last = keyframes[keyframes.length - 1];
  if (keyframes.length === 1 || t <= 0 || t >= last.time) {
    const k = t <= 0 ? keyframes[0] : last;
    return {
      quats: { ...k.quats },
      posOffsets: { ...k.posOffsets },
      rootOffset: [...k.rootOffset],
      lift: k.lift,
      poseIndex: k.poseIndex,
      label: k.label,
      contacts: k.contacts,
      focus: k.focus,
      fingers: k.fingers,
      focusWeights: focusListToWeights(k.focus),
    };
  }

  const a = keyframes[idx];
  const b = keyframes[idx + 1];
  const span = b.time - a.time;
  const rawU = clamp((t - a.time) / span, 0, 1);
  const curve = linear && a.curve === 'ease' ? 'linear' : a.curve;
  const u = curve === 'ease' ? smoothstep(rawU) : rawU;

  const quats = filledBones(quatIdentity());
  const posOffsets: Offsets = {};
  // a hold repeats the pose exactly, without tangents from either neighbour.
  if (curve === 'smooth' && !a.holdStart) {
    const n = keyframes.length;
    const fromRest = a.held || (idx === 0 && !timeline.loop);
    const toRest = b.holdStart || (idx + 2 === n && (!timeline.loop || keyframes[0].holdStart));
    // the tangents are (b - p0) / 2 and (p3 - a) / 2. reuse the
    // opposite endpoint to zero a tangent, including at the loop seam.
    const p0 = fromRest ? b : (keyframes[idx - 1] ?? keyframes[n - 2]);
    const p3 = toRest ? a : (keyframes[idx + 2] ?? keyframes[1]);
    for (const bone of BONE_NAMES) {
      quats[bone] = quatCatmullRom(p0.quats[bone], a.quats[bone], b.quats[bone], p3.quats[bone], u);
      const pa = a.posOffsets[bone];
      const pb = b.posOffsets[bone];
      if (pa || pb) {
        const z: Vec3 = [0, 0, 0];
        const offset = v3CatmullRom(p0.posOffsets[bone] || z, pa || z, pb || z, p3.posOffsets[bone] || z, u);
        // a smooth curve can overshoot even when both endpoint translations are in range.
        const limit = offsetLimit(bone);
        const length = v3Len(offset);
        posOffsets[bone] = length > limit ? v3Scale(offset, limit / length) : offset;
      }
    }
    // lift, fingers and highlight use a scalar blend. give them the
    // same stops while keeping the blend within the two authored values.
    const blend = u + u * (1 - u) * ((toRest ? u : 0) - (fromRest ? 1 - u : 0));
    return finishRaw(a, b, rawU, blend, quats, posOffsets, v3CatmullRom(p0.rootOffset, a.rootOffset, b.rootOffset, p3.rootOffset, u));
  }
  for (const bone of BONE_NAMES) {
    quats[bone] = quatSlerp(a.quats[bone], b.quats[bone], u);
    const pa = a.posOffsets[bone];
    const pb = b.posOffsets[bone];
    if (pa || pb) {
      posOffsets[bone] = v3Lerp(pa || [0, 0, 0], pb || [0, 0, 0], u);
    }
  }
  return finishRaw(a, b, rawU, u, quats, posOffsets, v3Lerp(a.rootOffset, b.rootOffset, u));
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, u: number) {
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

function v3CatmullRom(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, u: number): Vec3 {
  const component = (i: number) => catmullRom(p0[i], p1[i], p2[i], p3[i], u);
  return [component(0), component(1), component(2)];
}

// componentwise Catmull-Rom on sign-aligned unit quaternions, renormalised: close to a spherical
// spline for the joint ranges a body has, and it passes exactly through every keyframe
function quatCatmullRom(q0: Quat, q1: Quat, q2: Quat, q3: Quat, u: number): Quat {
  const align = (q: Quat, ref: Quat) => (quatDot(q, ref) < 0 ? quatNeg(q) : q);
  const b1 = q1;
  const b2 = align(q2, b1);
  const b0 = align(q0, b1);
  const b3 = align(q3, b2);
  const out = [0, 1, 2, 3].map((i) => catmullRom(b0[i], b1[i], b2[i], b3[i], u));
  const len = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
  return [out[0] / len, out[1] / len, out[2] / len, out[3] / len];
}

function finishRaw(
  a: Key, b: Key, rawU: number, u: number, quats: BoneMap<Quat>, posOffsets: Offsets, rootOffset: Vec3,
): RawSample {

  let contacts = null;
  if (rawU <= 1e-9) contacts = a.contacts;
  else if (rawU >= 1 - 1e-9) contacts = b.contacts;
  else if (a.contacts && b.contacts) {
    const setB = new Set(b.contacts);
    contacts = a.contacts.filter((c) => setB.has(c));
  } else {
    contacts = rawU < 0.5 ? a.contacts : b.contacts;
  }

  return {
    quats,
    posOffsets,
    rootOffset,
    lift: a.lift + (b.lift - a.lift) * u,
    poseIndex: rawU < 0.5 ? a.poseIndex : b.poseIndex,
    label: rawU < 0.5 ? a.label : b.label,
    contacts,
    focus: rawU < 0.5 ? a.focus : b.focus,
    fingers: interpolateFingers(a.fingers, b.fingers, u),
    focusWeights: lerpFocusWeights(focusListToWeights(a.focus), focusListToWeights(b.focus), u),
  };
}
