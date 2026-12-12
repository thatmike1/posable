// move solver: timeline interpolation, automatic grounding, resting-part anchoring,
// and closed-form 2-bone IK contact holding.
// bakes at a target of 30 Hz, with exact key times for playback and checking.

import {
  BONE_NAMES,
  boneLowestY,
  filledBones,
  isBone,
  BONE_OFFSETS,
  BONE_PARENTS,
  CONTACT_POINTS,
  LIMBS,
  SEAT_HEIGHT,
  evaluateFK,
  figureBounds,
  lowestContactY,
} from './figure.js';
import { clearArms, type ArmCorrection } from './arm-clearance.js';
import { flightShift, framePosition, planSamples, settleFlights } from './flight.js';
import {
  clamp,
  m3FromEulerYZX,
  m3FromQuat,
  m3Mul,
  m3MulVec,
  m3RotX,
  m3Swing,
  m3ToEulerYZX,
  m3Transpose,
  quatDot,
  quatFromM3,
  quatIdentity,
  quatNeg,
  quatSlerp,
  smoothstep,
  v3Add,
  v3Dist,
  v3Len,
  v3Lerp,
  v3Scale,
  v3Sub,
} from './math.js';

import type { Bone, BoneMap, Bounds, FK, Limb, Offsets, Side } from './figure.js';
import type { Vec3, Mat3, Quat } from './math.js';
import type { Contact, Curve, Focus, NormalizedMove, NormalizedPose } from './move.js';
import { offsetLimit } from './move.js';
import { braceHand, supportSurface } from './support.js';
import {
  contactBone, contactOrigin, edgeOffset, edgeRotation, isEdge, pivotFor, pivotOffset, type Pivot,
} from './contacts.js';
import { makeClock, type Playback } from './timing.js';
import { interpolateFingers, type Fingers } from './hands.js';

export type PoseTime = {
  index: number; label: string; time: number; holdEnd: number;
  via?: { label: string; time: number }[];
};
type FocusWeights = Partial<BoneMap<number>>;
type Sample = {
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
};
type RawSample = Sample & { lift: number; contacts: Contact[] | null; focusWeights: FocusWeights };
type Timeline = { keyframes: Key[]; poseTimes: PoseTime[]; duration: number; loop: boolean };

export type Frame = Sample & {
  time: number;
  fk: FK;
  bounds: Bounds;
  planted: Contact[];
  focusWeights: FocusWeights;
  declaredContacts?: Contact[];
};
export interface SolvedMove {
  move: NormalizedMove;
  fps: number;
  duration: number;
  poseTimes: PoseTime[];
  frames: Frame[];
  overallBounds: Bounds;
  armCorrection?: ArmCorrection;
  sampleAt(seconds: number): Frame;
  timeAt(mode: Playback, elapsed: number, length?: number): number;
}

type LimbState = { lastEndPos?: Vec3; lastEndRot?: Mat3 } & (
  | { mode: 'free' }
  | { mode: 'brace'; pos: Vec3; rot: Mat3 }
  | { mode: 'pivot'; contact: Pivot; footprint: Vec3; original: Mat3 }
  | { mode: 'fade'; fadeStep: number; dp: Vec3; dq: Quat }
  | { mode: 'plant'; anchorWorld: Vec3; anchorLocal: Vec3; anchorRot: Mat3; fk0: Vec3; rel0: Vec3; weight: number }
);

export { ARM_SKIN } from './arm-clearance.js';
export const BAKE_FPS = 30;

const TOUCH_Y = 0.02;
const SEATED_REACH = 0.06;
const LIFT_LO = 0.018;
const LIFT_HI = 0.07;
const SLIDE_START = 0.03;
const SLIDE_RELEASE = 0.16;
const SETTLED_SPEED = 0.18;
const RELEASE_SECONDS = 7 / BAKE_FPS;
const MAX_PELVIS_DROP = 0.06;

/**
 * find the contact point of `boneName` that sits lowest in world space.
 */
function boneLowestContact(fk: FK, boneName: Bone) {
  const pts = CONTACT_POINTS[boneName] || [[0, 0, 0]];
  const p = fk.worldPos[boneName];
  const R = fk.worldRot[boneName];
  let bestY = Infinity;
  let bestIdx = 0;
  let bestWorld = p;
  for (let i = 0; i < pts.length; i++) {
    const w = v3Add(p, m3MulVec(R, pts[i]));
    if (w[1] < bestY) {
      bestY = w[1];
      bestIdx = i;
      bestWorld = w;
    }
  }
  return { index: bestIdx, local: pts[bestIdx], world: bestWorld, y: bestY };
}

/**
 * closed-form 2-bone IK: bends the middle joint around local X (never stretching bones)
 * and swings the upper bone so the end joint reaches target `targetWorld`.
 * returns updated local rotation matrices for upper & mid bones and achieved end position.
 */
export function solveTwoBoneIK(fk: FK, limb: Limb, targetWorld: Vec3) {
  const { upper, mid, end, sign } = limb;
  const parentName = BONE_PARENTS[upper];
  const parentRot = fk.worldRot[parentName];
  const H = fk.worldPos[upper];
  const offM = BONE_OFFSETS[mid];
  const offE = BONE_OFFSETS[end];
  const L1 = v3Len(offM);
  const L2 = v3Len(offE);

  const want = v3Dist(H, targetWorld);
  const maxReach = Math.max(1e-4, L1 + L2 - 1e-4);
  const minReach = Math.abs(L1 - L2) + 0.04;
  const clampedWant = clamp(want, minReach, maxReach);

  // law of cosines for bend angle theta at middle joint (0 = straight, +/- pi = folded)
  const cosTheta = clamp((clampedWant * clampedWant - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const bendMag = clamp(Math.acos(cosTheta), 0, 2.75);
  const theta = sign * bendMag;

  // preserve existing twist/side components of mid joint, replace only its X bend
  const curMidEuler = m3ToEulerYZX(fk.localRot[mid]);
  const midRest = m3Mul(m3RotX((-curMidEuler[0] * Math.PI) / 180), fk.localRot[mid]);
  const newMidLocal = m3Mul(m3RotX(theta), midRest);

  // current end vector in upper-bone space after new mid bend
  const endInUpper = v3Add(offM, m3MulVec(newMidLocal, offE));
  const curWorldVec = m3MulVec(fk.worldRot[upper], endInUpper);
  const desiredVec = v3Sub(targetWorld, H);
  const swing = m3Swing(curWorldVec, desiredVec);

  const newUpperWorld = m3Mul(swing, fk.worldRot[upper]);
  const newUpperLocal = m3Mul(m3Transpose(parentRot), newUpperWorld);
  const newMidWorld = m3Mul(newUpperWorld, newMidLocal);
  const newMidPos = v3Add(H, m3MulVec(newUpperWorld, offM));
  const achievedEnd = v3Add(newMidPos, m3MulVec(newMidWorld, offE));

  return {
    upperLocal: newUpperLocal,
    upperWorld: newUpperWorld,
    midLocal: newMidLocal,
    midWorld: newMidWorld,
    midPos: newMidPos,
    endPos: achievedEnd,
  };
}

// while sitting on the floor, a braced hand can dip between poses before
// the elbow bends to meet its target. only let the settled hand lift the body.
function floorBeforeIK(fk: FK, contacts: Contact[] | null) {
  if (!contacts?.includes('hips')) return lowestContactY(fk);
  let min = Infinity;
  for (const bone of BONE_NAMES) {
    if ((bone === 'handL' || bone === 'handR' || bone === 'footL' || bone === 'footR') && contacts.includes(bone)) continue;
    min = Math.min(min, boneLowestY(fk, bone));
  }
  return min;
}

// build grounded keyframe sequence from a normalized move.
function buildTimeline(move: NormalizedMove): Timeline {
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

    keyframes.push({
      time: t,
      poseIndex: pose.index,
      label: pose.label,
      airborne: pose.airborne,
      quats,
      posOffsets: pose.posOffsets,
      rootOffset,
      lift: pose.lift || 0,
      contacts: activeContacts,
      focus: activeFocus,
      fingers: pose.fingers,
      curve: pose.curve || move.curve || 'ease',
      held: false,
    });

    if (pose.hold > 0) {
      t += pose.hold;
      keyframes.push({
        time: t,
        poseIndex: pose.index,
        label: pose.label,
        quats,
        posOffsets: pose.posOffsets,
        rootOffset,
        lift: pose.lift || 0,
        contacts: activeContacts,
        focus: activeFocus,
        fingers: pose.fingers,
        curve: pose.curve || move.curve || 'ease',
        held: true,
      });
      // the keyframe that starts a hold ends a still segment: the curve must arrive at rest
      keyframes[keyframes.length - 2].holdStart = true;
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

function lerpFocusWeights(wa: FocusWeights, wb: FocusWeights, u: number) {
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
function sampleRawAt(timeline: Timeline, idx: number, t: number, linear: boolean): RawSample {
  const { keyframes } = timeline;
  if (keyframes.length === 1 || t <= keyframes[0].time) {
    const k = keyframes[0];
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
  const last = keyframes[keyframes.length - 1];
  if (t >= last.time) {
    return {
      quats: { ...last.quats },
      posOffsets: { ...last.posOffsets },
      rootOffset: [...last.rootOffset],
      lift: last.lift,
      poseIndex: last.poseIndex,
      label: last.label,
      contacts: last.contacts,
      focus: last.focus,
      fingers: last.fingers,
      focusWeights: focusListToWeights(last.focus),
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

/**
 * compile and settle a Move into a ready-to-play BakedMove (30 Hz frames).
 * applies re-grounding, resting-body anti-skid, and 2-bone IK contact holding.
 */
// two baked frames show the same body to within half a millimetre at every joint
function framesMatch(a: Frame, b: Frame) {
  for (const name of BONE_NAMES) {
    const p = a.fk.worldPos[name];
    const q = b.fk.worldPos[name];
    if (Math.abs(p[0] - q[0]) > 5e-4 || Math.abs(p[1] - q[1]) > 5e-4 || Math.abs(p[2] - q[2]) > 5e-4) return false;
  }
  return true;
}

export function solveMove(move: NormalizedMove, { fps = BAKE_FPS, maxFrames = 18001 } = {}): SolvedMove {
  if (!Number.isFinite(fps) || fps <= 0) throw new RangeError('fps must be a positive finite number');
  if (!Number.isSafeInteger(maxFrames) || maxFrames < 2) throw new RangeError('maxFrames must be an integer of at least 2');
  const timeline = buildTimeline(move);
  const surface = supportSurface(move);
  const { times, arcs, segments } = planSamples(timeline.keyframes, timeline.duration, fps, maxFrames);
  const numFrames = times.length;

  // pass 1: evaluate raw FK, push up out of floor between keys, anchor non-IK resting parts in XZ
  const rawSamples = [];
  const shifts: Vec3[] = [];
  const stillBones: Bone[] = ['hips', 'spine', 'neck', 'kneeL', 'kneeR', 'elbowL', 'elbowR'];
  let prevAnchorPts: Map<string, [number, number]> | null = null;
  let accumXZ = [0, 0];

  // walk the keys once in sample order, even on a dense path.
  let segment = 0;
  for (let f = 0; f < numFrames; f++) {
    const t = times[f];
    while (timeline.keyframes[segment + 1]?.time < t) segment++;
    const raw = sampleRawAt(timeline, segment, t, move.linear);
    const fk = evaluateFK(raw);

    const arc = segments[f];
    if (arc && f > arc.first) {
      // translate the entire figure. tucking the legs moves the hips,
      // without changing the path of the figure's balance point.
      raw.airborne = true;
      raw.contacts = [];
      const shift = flightShift(arc, t, fk);
      shifts.push([shift[0] + accumXZ[0], shift[1], shift[2] + accumXZ[1]]);
      prevAnchorPts = null;
      rawSamples.push({ t, raw, fk, anchored: false, restingLimb: [] });
      continue;
    }

    // only push up out of floor between keys (never pull down to chase a swinging foot)
    let dy = 0;
    if (move.seated) {
      dy = Math.max(0, SEAT_HEIGHT - lowestContactY(fk, true));
    } else {
      const targetFloor = raw.lift;
      dy = Math.max(0, targetFloor - floorBeforeIK(fk, raw.contacts));
    }

    // track non-IK parts resting on the floor (knees on all fours, back lying down, pelvis seated)
    const restingPts = new Map<string, [number, number]>();
    const checkBones: Bone[] = move.seated ? (raw.lift > 0 ? [] : ['hips']) : stillBones;
    const floorRef = move.seated ? SEAT_HEIGHT + 0.02 : 0.025;
    for (const bName of checkBones) {
      // a planted toe can take over from a resting shin. pinning both would
      // drag the pelvis back as the knee leaves the mat.
      if ((bName === 'kneeL' || bName === 'kneeR') && raw.contacts) {
        if (raw.contacts.includes(bName)) {
          // the shin can roll around the planted knee. follow the same joint
          // centre as the slide check, only while the knee is actually down.
          if (boneLowestY(fk, bName) + dy < floorRef) {
            const [x, , z] = fk.worldPos[bName];
            restingPts.set(`${bName}:centre`, [x, z]);
          }
          continue;
        }
        const side = bName === 'kneeL' ? 'L' : 'R';
        if (raw.contacts.some(c => contactBone(c) === `foot${side}`)) continue;
      }
      const pts = CONTACT_POINTS[bName];
      if (!pts) continue;
      const p = fk.worldPos[bName];
      const R = fk.worldRot[bName];
      for (let i = 0; i < pts.length; i++) {
        const w = v3Add(p, m3MulVec(R, pts[i]));
        if (w[1] + dy < floorRef) {
          restingPts.set(`${bName}:${i}`, [w[0], w[2]]);
        }
      }
    }

    if (prevAnchorPts && restingPts.size > 0) {
      // follow the resting bone that moved least: a knee lifting off or a leg swinging pivots its
      // contact points round the hip, and averaging it in would drag the whole body along
      const perBone = new Map<string, Vec3>();
      for (const [key, curXZ] of restingPts) {
        const prevXZ = prevAnchorPts.get(key);
        if (!prevXZ) continue;
        const bName = key.slice(0, key.indexOf(':'));
        const acc = perBone.get(bName) || [0, 0, 0];
        acc[0] += prevXZ[0] - curXZ[0];
        acc[1] += prevXZ[1] - curXZ[1];
        acc[2]++;
        perBone.set(bName, acc);
      }
      let best = null;
      for (const acc of perBone.values()) {
        const d = [acc[0] / acc[2], acc[1] / acc[2]];
        const step = Math.hypot(d[0] - accumXZ[0], d[1] - accumXZ[1]);
        if (!best || step < best.step) best = { d, step };
      }
      if (best) accumXZ = best.d;
    }

    const shiftedPts = new Map<string, [number, number]>();
    for (const [key, xz] of restingPts) {
      shiftedPts.set(key, [xz[0] + accumXZ[0], xz[1] + accumXZ[1]]);
    }
    prevAnchorPts = shiftedPts;

    const restingLimb = LIMBS.map((limb) => {
      const uY = boneLowestY(fk, limb.upper) + dy;
      const mY = boneLowestY(fk, limb.mid) + dy;
      return uY < 0.025 || mY < 0.025;
    });

    rawSamples.push({ t, raw, fk, anchored: restingPts.size > 0, restingLimb });
    shifts.push([accumXZ[0], dy, accumXZ[1]]);
  }

  // close XZ drift over the loop cleanly
  if (move.loop && numFrames > 1) {
    const endDx = shifts[numFrames - 1][0] - shifts[0][0];
    const endDz = shifts[numFrames - 1][2] - shifts[0][2];
    for (let f = 0; f < numFrames; f++) {
      const alpha = times[f] / timeline.duration;
      shifts[f][0] -= endDx * alpha;
      shifts[f][2] -= endDz * alpha;
    }
  }

  // measure touchdown speed on both sides of the sample. the first frame of a
  // loop can be in mid-stride. only a one-shot starts at rest by convention.
  const cyclic = move.loop && numFrames > 2;
  const sampleRate = (numFrames - 1) / timeline.duration;
  const hasFlight = !move.seated && timeline.keyframes.some(k => k.lift > 0);
  const fadeFrames = Math.max(2, Math.round(RELEASE_SECONDS * sampleRate));
  const fkEnds = rawSamples.map((s, f) =>
    LIMBS.map((limb) => v3Add(s.fk.worldPos[limb.end], shifts[f]))
  );
  const endSpeeds = fkEnds.map((row, f) => {
    if (!cyclic && f === 0) return row.map(() => 0);
    const prev = f === 0 ? numFrames - 2 : f - 1;
    const next = f < numFrames - 1 ? f + 1 : cyclic ? 1 : f;
    const rate = 1 / (times[next] - times[prev] + (prev >= next ? timeline.duration : 0));
    return row.map((_, li) => v3Dist(fkEnds[prev][li], fkEnds[next][li]) * rate);
  });

  // pass 2: contact-holding 2-bone IK, repeated for seamless loop continuity
  // a loop's last sample is the same instant as its first, so the cycle is frames 0..N-2 and the
  // last frame is a copy of the first: playback then wraps exactly onto the frame it left. The
  // contact state is carried round the cycle until it repeats (it is periodic), so planted feet
  // sit in the same place on both sides of the wrap instead of snapping back to the first pass.
  const limbState: LimbState[] = LIMBS.map(() => ({ mode: 'free' }));
  const freeArms: Record<Side, boolean[]> = { L: [], R: [] };
  let bakedFrames: Frame[] = [];
  const cycleFrames = cyclic ? numFrames - 1 : numFrames;
  const maxPasses = cyclic ? 6 : 1;
  let prevFirst = null;

  for (let pass = 0; pass < maxPasses; pass++) {
    bakedFrames = [];

    for (let f = 0; f < cycleFrames; f++) {
      const sample = rawSamples[f];
      const shift = shifts[f];
      const baseRoot = v3Add(sample.raw.rootOffset, shift);
      const quats = { ...sample.raw.quats };
      let fk = evaluateFK({ quats, posOffsets: sample.raw.posOffsets, rootOffset: baseRoot });

      const declared = sample.raw.contacts ? new Set(sample.raw.contacts) : null;
      const goals = new Map<number, { pos: Vec3; rot: Mat3; support?: number }>();
      const plantedNow = new Set<Contact>();

      for (let li = 0; li < LIMBS.length; li++) {
        const limb = LIMBS[li];
        let st = limbState[li];
        const hfk = fk.worldPos[limb.end];
        const Rfk = fk.worldRot[limb.end];
        if (surface && limb.kind === 'arm' && declared?.has(`supportHand${limb.side}`)) {
          if (st.mode !== 'brace') {
            st = { mode: 'brace', ...braceHand(surface, hfk, Rfk) };
            limbState[li] = st;
          }
          goals.set(li, st);
          plantedNow.add(`supportHand${limb.side}`);
          continue;
        }
        if (st.mode === 'brace') st = { mode: 'free' };
        const contact = limb.kind === 'leg' && declared && pivotFor(declared, limb.side);
        if (limb.kind === 'leg' && contact) {
          if (st.mode !== 'pivot' || st.contact !== contact) {
            const origin = contactOrigin(fk, contact);
            st = { mode: 'pivot', contact, footprint: [origin[0], 0, origin[2]], original: Rfk };
            limbState[li] = st;
          }
          const rot = isEdge(contact) ? edgeRotation(contact, Rfk) : Rfk;
          const offset = isEdge(contact) ? edgeOffset(contact, rot) : pivotOffset(limb.end, rot, st.original);
          goals.set(li, { pos: v3Sub(st.footprint, offset), rot });
          plantedNow.add(contact);
          continue;
        }
        if (st.mode === 'pivot') st = { mode: 'free' };
        const low = boneLowestContact(fk, limb.end);
        const yMin = low.y;
        const speed = endSpeeds[f][li];

        const explicitlyPlanted = declared ? declared.has(limb.end) : false;
        // a jump carries the whole figure off the floor. lifting from a
        // chair instead changes the pelvis height relative to the seat.
        const explicitlyFree = declared ? !explicitlyPlanted : hasFlight && sample.raw.lift > 0;

        // relative position of end joint seen from hips
        const hipsInv = m3Transpose(fk.worldRot.hips);
        const rel = m3MulVec(hipsInv, v3Sub(hfk, fk.worldPos.hips));

        if (st.mode === 'plant') {
          const moved = v3Sub(hfk, st.fk0);
          const relDelta = v3Sub(rel, st.rel0);
          const byBody = v3Sub(moved, m3MulVec(fk.worldRot.hips, relDelta));
          // let the foot slide progressively as the leg opens, without
          // penalising a squat or sway that carries the whole body along.
          const travel = Math.max(0, v3Len(moved) - v3Len(byBody));
          const lift = Math.min(yMin, yMin - byBody[1]);
          if (explicitlyPlanted) {
            st.weight = 1;
          } else if (explicitlyFree || lift > LIFT_HI || travel >= SLIDE_RELEASE) {
            st = { mode: 'free' };
          } else if (sample.restingLimb[li]) {
            // a resting elbow or shin can release an automatic plant. keep an
            // explicit one until the author lifts it, even when both bear weight.
            st = {
              mode: 'fade', fadeStep: 0,
              dp: v3Sub(st.lastEndPos || hfk, hfk),
              dq: quatFromM3(m3Mul(st.lastEndRot || Rfk, m3Transpose(Rfk))),
            };
          } else {
            st.weight = smoothstep(Math.min(
              (LIFT_HI - lift) / (LIFT_HI - LIFT_LO),
              (SLIDE_RELEASE - travel) / (SLIDE_RELEASE - SLIDE_START),
            ));
          }
        }

        // the seat fixes the pelvis height. let a sliding shoe follow the
        // floor vertically even after releasing its horizontal anchor. leave
        // large penetrations visible to the checker.
        const seatFoot = move.seated && limb.kind === 'leg';
        const settle = seatFoot && !declared && Math.abs(yMin) < SEATED_REACH &&
          (st.mode === 'free' || (st.mode === 'plant' && st.weight < 1));
        const autoStep = limb.kind === 'leg' && !declared && !hasFlight &&
          !sample.anchored && !move.seated && !sample.restingLimb[li];
        // ease the last two centimetres down as the shoe slows. otherwise
        // the first still frame can yank a hovering toe straight to the floor.
        const approach = autoStep
          ? smoothstep(2 - yMin / TOUCH_Y) * smoothstep((3 - speed / SETTLED_SPEED) / 2)
          : 0;
        const groundWeight = settle
          ? smoothstep((SEATED_REACH - Math.abs(yMin)) / (SEATED_REACH - TOUCH_Y))
          : approach;
        const floorGap = clamp(yMin, 0, 0.002);
        const freePos = groundWeight ? v3Add(hfk, [0, (floorGap - yMin) * groundWeight, 0]) : hfk;
        let targetPos = freePos;
        let targetRot = Rfk;

        if (st.mode === 'fade' && explicitlyFree) st = { mode: 'free' };
        if (st.mode === 'fade') {
          st.fadeStep++;
          if (st.fadeStep > fadeFrames) {
            st = { mode: 'free' };
          } else {
            const w = 1 - smoothstep(st.fadeStep / fadeFrames);
            targetPos = v3Add(hfk, [st.dp[0] * w, st.dp[1] * w, st.dp[2] * w]);
            targetRot = m3Mul(m3FromQuat(quatSlerp(quatIdentity(), st.dq, w)), Rfk);
          }
        }

        const shouldAutoPlant =
          !declared && !explicitlyFree &&
          st.mode === 'free' &&
          (!seatFoot || yMin >= -TOUCH_Y) &&
          yMin < TOUCH_Y &&
          !sample.restingLimb[li] &&
          speed < SETTLED_SPEED;

        const shouldExplicitPlant = explicitlyPlanted && st.mode !== 'plant';

        if (shouldExplicitPlant || shouldAutoPlant) {
          // anchor the lowest contact point on the floor at y = 0
          st = {
            mode: 'plant',
            anchorWorld: [low.world[0], floorGap, low.world[2]],
            anchorLocal: low.local, anchorRot: Rfk, fk0: hfk, rel0: rel, weight: 1,
          };
        }
        limbState[li] = st;

        if (st.mode === 'plant') {
          // keep the end joint positioned so anchorLocal sits right on anchorWorld (y = 0)
          const plantedRot = st.anchorRot;
          const plantedEndPos = v3Sub(st.anchorWorld, m3MulVec(plantedRot, st.anchorLocal));
          const s = st.weight;
          targetPos = v3Lerp(freePos, plantedEndPos, s);
          const qBlend = quatSlerp(quatFromM3(Rfk), quatFromM3(plantedRot), s);
          targetRot = m3FromQuat(qBlend);
          if (s > 0.5) plantedNow.add(limb.end);
        }

        // a straight leg gains about 12° of knee bend when the pelvis
        // settles just 5 mm. ease into that bend before an automatic
        // plant and carry it through release, without pinning a moving shoe.
        const nearFloor = autoStep ? smoothstep((LIFT_HI - yMin) / (LIFT_HI - TOUCH_Y)) : 0;
        if (st.mode !== 'free' || settle || nearFloor) {
          const support = autoStep ? Math.max(nearFloor, st.mode === 'plant' ? st.weight : 0) : 1;
          goals.set(li, { pos: targetPos, rot: targetRot, support });
        }
      }

      // standing pelvis micro-drop so planted legs can reach cleanly without over-extending
      let drop = 0;
      if (!sample.anchored && !move.seated) {
        // keep standing knees soft. a jump needs full reach on takeoff and
        // landing. a plank or a wall stretch can also use the full leg length.
        const wallBrace = surface?.kind === 'wall' && (declared?.has('supportHandL') || declared?.has('supportHandR'));
        const fullReach = (hasFlight && !declared) || wallBrace || declared?.has('handL') || declared?.has('handR');
        for (const [li, goal] of goals) {
          const limb = LIMBS[li];
          if (limb.kind !== 'leg') continue;
          const H = fk.worldPos[limb.upper];
          const support = fullReach ? 0 : (goal.support ?? 1);
          const maxR = v3Len(BONE_OFFSETS[limb.mid]) + v3Len(BONE_OFFSETS[limb.end]) - 0.003 * support;
          const hor = Math.hypot(goal.pos[0] - H[0], goal.pos[2] - H[2]);
          if (hor < maxR) {
            const needDrop = (H[1] - goal.pos[1]) - Math.sqrt(maxR * maxR - hor * hor) + 0.002 * support;
            if (needDrop > drop) drop = needDrop;
          }
        }
        drop = clamp(drop, 0, MAX_PELVIS_DROP);
        if (drop > 1e-5) {
          fk = evaluateFK({
            quats,
            posOffsets: sample.raw.posOffsets,
            rootOffset: [baseRoot[0], baseRoot[1] - drop, baseRoot[2]],
          });
        }
      }

      // apply 2-bone IK for each active limb goal
      for (const [li, goal] of goals) {
        const limb = LIMBS[li];
        // the airborne part of the step travels with the lowering pelvis.
        const follow = drop * (1 - (goal.support ?? 1));
        const solved = solveTwoBoneIK(fk, limb, follow ? v3Add(goal.pos, [0, -follow, 0]) : goal.pos);
        quats[limb.upper] = quatFromM3(solved.upperLocal);
        quats[limb.mid] = quatFromM3(solved.midLocal);
        // keep planted foot/hand orientation flat
        const endLocal = m3Mul(m3Transpose(solved.midWorld), goal.rot);
        quats[limb.end] = quatFromM3(endLocal);

        const st = limbState[li];
        st.lastEndPos = solved.endPos;
        st.lastEndRot = goal.rot;
      }

      // re-evaluate final clean FK from resulting quaternions (guarantees exact bone lengths!)
      let finalRoot: Vec3 = [baseRoot[0], baseRoot[1] - drop, baseRoot[2]];
      let finalFk = evaluateFK({
        quats,
        posOffsets: sample.raw.posOffsets,
        rootOffset: finalRoot,
      });

      // a free toe dipping during a pelvis drop should bend its own knee.
      // lifting the planted leg instead makes that knee pop at touchdown.
      if (!sample.raw.airborne && ((surface && !move.seated) || (drop > 0 && !declared))) {
        for (const [li, limb] of LIMBS.entries()) {
          if (limb.kind !== 'leg' || goals.has(li)) continue;
          const clearance = boneLowestY(finalFk, limb.end);
          // smoothly approach the floor over the last few millimetres. keep
          // exact toe height for a swing with a braced hand.
          const radius = surface ? 0 : Math.min(drop, 0.006);
          if (clearance >= radius) continue;
          const raise = clearance <= -radius ? -clearance : (radius - clearance) ** 2 / (4 * radius);
          const target = v3Add(finalFk.worldPos[limb.end], [0, raise, 0]);
          const leg = solveTwoBoneIK(finalFk, limb, target);
          quats[limb.upper] = quatFromM3(leg.upperLocal);
          quats[limb.mid] = quatFromM3(leg.midLocal);
          quats[limb.end] = quatFromM3(m3Mul(m3Transpose(leg.midWorld), finalFk.worldRot[limb.end]));
          finalFk = evaluateFK({ quats, posOffsets: sample.raw.posOffsets, rootOffset: finalRoot });
        }
      }

      // safety floor clamp: if IK pushed any part below y = -0.003, lift slightly
      if (!move.seated && !sample.raw.airborne) {
        const minY = lowestContactY(finalFk, false);
        if (minY < -0.003 && (sample.raw.lift || 0) === 0) {
          finalRoot = [finalRoot[0], finalRoot[1] - minY, finalRoot[2]];
          finalFk = evaluateFK({
            quats,
            posOffsets: sample.raw.posOffsets,
            rootOffset: finalRoot,
          });
        }
      }

      // only unrestrained arms can take a detour around the body. even a
      // fading contact still has a target for this frame.
      for (let li = 0; li < LIMBS.length; li++) {
        const limb = LIMBS[li];
        if (limb.kind === 'arm') freeArms[limb.side][f] = !goals.has(li);
        if (!goals.has(li)) {
          limbState[li].lastEndPos = finalFk.worldPos[limb.end];
          limbState[li].lastEndRot = finalFk.worldRot[limb.end];
        }
      }

      // report actual resting contacts without forcing the pelvis or knees down
      for (const b of ['kneeL', 'kneeR'] as const) {
        if (!sample.raw.airborne && boneLowestY(finalFk, b) < 0.025) plantedNow.add(b);
      }
      if (declared?.has('hips') && Math.abs(boneLowestY(finalFk, 'hips') - (move.seated ? SEAT_HEIGHT : 0)) < 0.025) {
        plantedNow.add('hips');
      }

      bakedFrames.push({
        time: sample.t,
        ...(sample.raw.airborne ? { airborne: true } : {}),
        poseIndex: sample.raw.poseIndex,
        label: sample.raw.label,
        quats,
        posOffsets: sample.raw.posOffsets,
        rootOffset: finalRoot,
        fk: finalFk,
        bounds: figureBounds(finalFk),
        planted: [...plantedNow],
        declaredContacts: sample.raw.contacts ? [...sample.raw.contacts] : [],
        focus: sample.raw.focus,
        fingers: sample.raw.fingers,
        focusWeights: sample.raw.focusWeights,
      });
    }

    if (!cyclic) break;
    const first = bakedFrames[0];
    if (prevFirst && pass >= 1 && framesMatch(prevFirst, first)) break;
    prevFirst = first;
  }

  // a reference sample next to the seam needs both ends, including the wrap.
  if (cyclic) bakedFrames.push({ ...bakedFrames[0], time: timeline.duration });
  function armReference() {
    const grid = planSamples(timeline.keyframes, timeline.duration, BAKE_FPS, maxFrames).times;
    const steps = cyclic ? grid.slice(0, -1) : grid;
    return {
      fps: BAKE_FPS, times: grid,
      frames: steps.map(t => sampleAt(t)),
      slots: steps.map(t => Math.round(framePosition(times, t)) % cycleFrames),
    };
  }
  // never exceed a caller's frame budget for a low-rate bake.
  const useReference = fps !== BAKE_FPS && timeline.duration * BAKE_FPS + 2 * timeline.keyframes.length <= maxFrames;
  const armCorrection = clearArms(bakedFrames, timeline.poseTimes, freeArms, cyclic, fps, useReference ? armReference : undefined);
  if (cyclic) bakedFrames[numFrames - 1] = { ...bakedFrames[0], time: timeline.duration };
  settleFlights(arcs, bakedFrames);

  // compute overall bounding box across the whole move so the camera stays rock-still (no jitter!)
  const overallBounds: Bounds = {
    center: [0, 0, 0],
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
  };
  for (const frame of bakedFrames) {
    for (let i = 0; i < 3; i++) {
      if (frame.bounds.min[i] < overallBounds.min[i]) overallBounds.min[i] = frame.bounds.min[i];
      if (frame.bounds.max[i] > overallBounds.max[i]) overallBounds.max[i] = frame.bounds.max[i];
    }
  }
  if (surface?.kind === 'chair-back') {
    // leave room for the seat beyond the rail.
    for (const x of [-surface.halfWidth, surface.halfWidth]) {
      const p = m3MulVec(surface.rotation, [surface.centerX + x, 0, surface.front + 0.43]);
      for (const i of [0, 2]) {
        overallBounds.min[i] = Math.min(overallBounds.min[i], p[i]);
        overallBounds.max[i] = Math.max(overallBounds.max[i], p[i]);
      }
    }
  }
  overallBounds.center = [
    (overallBounds.min[0] + overallBounds.max[0]) * 0.5,
    (overallBounds.min[1] + overallBounds.max[1]) * 0.5,
    (overallBounds.min[2] + overallBounds.max[2]) * 0.5,
  ];

  function sampleAt(timeSec: number): Frame {
    if (!Number.isFinite(timeSec)) throw new RangeError('sampleAt needs a finite time in seconds');
    const dur = timeline.duration;
    let t = timeSec;
    if (move.loop && dur > 0) {
      t %= dur;
      if (t < 0) t += dur;
    } else {
      t = clamp(t, 0, dur);
    }

    const pos = framePosition(times, t);
    const i0 = Math.floor(pos);
    const i1 = Math.min(bakedFrames.length - 1, i0 + 1);
    const alpha = pos - i0;

    if (1 - alpha < 1e-9) return bakedFrames[i1];
    if (alpha < 1e-9 || i0 === i1) return bakedFrames[i0];

    const f0 = bakedFrames[i0];
    const f1 = bakedFrames[i1];
    const quats = filledBones(quatIdentity());
    const posOffsets: Offsets = {};
    for (const b of BONE_NAMES) {
      quats[b] = quatSlerp(f0.quats[b], f1.quats[b], alpha);
      if (f0.posOffsets[b] || f1.posOffsets[b]) {
        posOffsets[b] = v3Lerp(f0.posOffsets[b] || [0, 0, 0], f1.posOffsets[b] || [0, 0, 0], alpha);
      }
    }
    let rootOffset = v3Lerp(f0.rootOffset, f1.rootOffset, alpha);
    let fk = evaluateFK({ quats, posOffsets, rootOffset });
    const arc = segments[i0];
    if (arc) {
      rootOffset = v3Add(rootOffset, flightShift(arc, t, fk));
      fk = evaluateFK({ quats, posOffsets, rootOffset });
    }
    return {
      time: t,
      ...(arc ? { airborne: true } : {}),
      poseIndex: alpha < 0.5 ? f0.poseIndex : f1.poseIndex,
      label: alpha < 0.5 ? f0.label : f1.label,
      quats,
      posOffsets,
      rootOffset,
      fk,
      bounds: figureBounds(fk),
      // don't claim the next foot has landed half a frame early.
      planted: arc ? [] : f0.planted.filter(c => f1.planted.includes(c)),
      declaredContacts: arc ? [] : f0.declaredContacts?.filter(c => f1.declaredContacts?.includes(c)),
      focus: alpha < 0.5 ? f0.focus : f1.focus,
      fingers: interpolateFingers(f0.fingers, f1.fingers, alpha),
      focusWeights: lerpFocusWeights(f0.focusWeights || {}, f1.focusWeights || {}, alpha),
    };
  }

  return {
    move,
    fps,
    duration: timeline.duration,
    poseTimes: timeline.poseTimes,
    frames: bakedFrames,
    overallBounds,
    armCorrection,
    sampleAt,
    timeAt: makeClock(timeline.poseTimes, timeline.duration, move.definingPose, move.loop),
  };
}
