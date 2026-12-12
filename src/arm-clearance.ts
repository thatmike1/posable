// plan free-arm paths after the support and contact passes have settled the body.
// a separate nearest exit per frame can teleport a hand from one side of a thigh
// to the other. spread each small turn over neighbouring samples instead.
import { framePosition } from './flight.js';
import { armPenetration, bodyVolumes, quatAxisAngle } from './body.js';
import {
  boneLowestY, evaluateFK, figureBounds, getWorldContactPoints, SIDES, type FK, type Side,
} from './figure.js';
import {
  clamp, DEG, m3FromQuat, m3Mul, m3MulVec, m3RotX, m3ToEulerYZX, m3Transpose, quatFromM3,
  v3Add, v3Cross, v3Dist, v3Dot, v3Len, v3Lerp, v3Norm, v3Scale, v3Sub, type Vec3,
} from './math.js';
import type { Frame } from './solver.js';
import type { PoseTime } from './timeline.js';

export const ARM_SKIN = 0.012;
export type ArmCorrection = { bone: `hand${Side}`; time: number; distance: number };
type Turn = { shoulder: Vec3; bend: number };
type Step = Turn & {
  first: number;
  last: number;
  free: boolean;
  hit: boolean;
  minBend: number;
  maxBend: number;
  vols: ReturnType<typeof bodyVolumes>;
};

// use rotations for every trial, so neither segment changes length.
function trial(frame: Frame, side: Side, turn: Turn, weight = 1) {
  const upper = `arm${side}` as const, mid = `elbow${side}` as const;
  const amount = v3Len(turn.shoulder);
  if (!amount && !turn.bend) return frame;
  const swing = m3FromQuat(quatAxisAngle(v3Norm(turn.shoulder), amount * weight));
  const local = frame.fk.localRot;
  const quats = { ...frame.quats };
  quats[upper] = quatFromM3(m3Mul(swing, local[upper]));
  quats[mid] = quatFromM3(m3Mul(m3RotX(turn.bend * weight), local[mid]));
  return { quats, fk: evaluateFK({ quats, posOffsets: frame.posOffsets, rootOffset: frame.rootOffset }) };
}

function clearance(fk: FK, side: Side) {
  return Math.min(boneLowestY(fk, `elbow${side}`), boneLowestY(fk, `hand${side}`));
}

function nextTurn(fk: FK, side: Side, step: Step): Turn | undefined {
  const upper = `arm${side}` as const, mid = `elbow${side}` as const;
  let normal: Vec3, point: Vec3, push: number, canBend: boolean;
  if (clearance(fk, side) < -0.002) {
    const low = getWorldContactPoints(fk, [mid, `hand${side}`]).reduce((a, b) => a.pos[1] < b.pos[1] ? a : b);
    point = low.pos;
    normal = [0, 1, 0];
    push = -point[1];
    canBend = low.bone !== mid;
  } else {
    const hit = armPenetration(fk, side, step);
    if (!hit || hit.depth <= ARM_SKIN / 2) return;
    point = hit.point;
    normal = hit.normal;
    push = hit.depth - ARM_SKIN / 2;
    canBend = hit.part === 'hand' || hit.part === 'forearm';
    // a leg on the mat has no space for an arm to pass underneath.
    if (hit.shape === 'capsule' && hit.core[1] < 0.2 && normal[1] < 0.75) {
      normal = v3Norm([normal[0], 0.75, normal[2]]);
    }
  }

  // r × n gives travel along n per radian about each axis. share the
  // correction between the shoulder and the elbow's single bending axis.
  const axis = v3Cross(v3Sub(point, fk.worldPos[upper]), normal);
  const local = m3MulVec(m3Transpose(fk.worldRot.spine), axis);
  const hinge = canBend
    ? v3Dot(v3Cross(v3Sub(point, fk.worldPos[mid]), normal), m3MulVec(fk.worldRot[upper], [1, 0, 0]))
    : 0;
  const gain = v3Dot(axis, axis) + hinge * hinge;
  if (gain < 1e-10) return;
  const scale = Math.min(0.8 * push / (gain + 0.001), 0.2 / Math.sqrt(gain));
  const bend = clamp(step.bend + scale * hinge, step.minBend, step.maxBend) - step.bend;
  return { shoulder: v3Scale(local, scale), bend };
}

function addTurn(step: Step, change: Turn, weight: number) {
  const sum = v3Add(step.shoulder, v3Scale(change.shoulder, weight));
  // keep an impossible request visible to the checker instead of spinning the arm around.
  step.shoulder = v3Len(sum) > 0.9 ? v3Scale(v3Norm(sum), 0.9) : sum;
  step.bend = clamp(step.bend + change.bend * weight, step.minBend, step.maxBend);
}

function relax(frames: Frame[], path: Step[], side: Side, loop: boolean, fps: number, refine = false) {
  const n = path.length;
  const at = (i: number) => path[loop ? (i + n) % n : i];
  // resolve large obstacles on the same coarse time grid at different bake
  // rates, then refine every sample. alternate directions to avoid trailing.
  const radii = refine ? [0.16, 0.12] : [0.32, 0.32, 0.32, 0.31, 0.27, 0.22, 0.16];
  for (const [pass, seconds] of radii.entries()) {
    const stride = pass < radii.length - 2 ? Math.max(1, Math.round(fps / 15)) : 1;
    const radius = Math.min(seconds * fps, 32, loop ? n / 2 : n);
    if (pass && pass < radii.length - 1) for (const step of path) {
      step.shoulder = v3Scale(step.shoulder, 0.96);
      step.bend *= 0.96;
    }
    for (let j = 0; j < n; j++) {
      const i = pass % 2 ? n - 1 - j : j;
      const step = path[i];
      if (!step.free || step.first % stride || (!step.hit && !step.bend && !v3Len(step.shoulder))) continue;
      const { fk } = trial(frames[step.first], side, step);
      const change = nextTurn(fk, side, step);
      if (!change) continue;
      addTurn(step, change, 1);
      for (const dir of [-1, 1]) {
        let span = radius;
        // taper to zero at a planted hand. never propagate through it.
        for (let k = 1; k < span; k++) {
          const neighbour = at(i + dir * k);
          if (neighbour && !neighbour.free) span = k;
        }
        for (let k = 1; k < span; k++) {
          const neighbour = at(i + dir * k);
          if (!neighbour) break;
          addTurn(neighbour, change, 0.5 + 0.5 * Math.cos(Math.PI * k / span));
        }
      }
    }
  }
}

function armPath(frames: Frame[], times: PoseTime[], free: boolean[], side: Side) {
  const path: Step[] = [];
  let pose = 0;
  for (let i = 0; i < free.length; i++) {
    const frame = frames[i];
    // solve a hold once and apply the same turn to all its frames.
    while (pose + 1 < times.length && frame.time > times[pose].holdEnd + 1e-8) pose++;
    const { time, holdEnd } = times[pose];
    if (i && frames[i - 1].time >= time - 1e-8 && frame.time <= holdEnd + 1e-8 && free[i] === free[i - 1]) {
      path[path.length - 1].last = i;
      continue;
    }
    const vols = bodyVolumes(frame.fk);
    const hit = free[i] && (armPenetration(frame.fk, side, { vols })?.depth ?? 0) > ARM_SKIN;
    const bend = m3ToEulerYZX(frame.fk.localRot[`elbow${side}`])[0] * DEG;
    path.push({
      first: i, last: i, free: free[i], hit, vols, shoulder: [0, 0, 0], bend: 0,
      minBend: clamp(-154 * DEG - bend, -0.6, 0), maxBend: clamp(5 * DEG - bend, 0, 0.6),
    });
  }
  return path;
}

type Reference = { frames: Frame[]; times: number[]; slots: number[]; fps: number };

// a crowded pose can have two ways around the same obstacle. choose one
// on the playback clock, then refine on the requested clock. keep each
// hold rigid and never carry a turn into a planted wrist.
function guidePath(
  frames: Frame[], path: Step[], side: Side, loop: boolean, poses: PoseTime[], free: boolean[], guide: Reference,
) {
  const planned = armPath(guide.frames, poses, guide.slots.map(i => free[i]), side);
  relax(guide.frames, planned, side, loop, guide.fps);
  const turns: Step[] = [];
  for (const step of planned) {
    for (let i = step.first; i <= step.last; i++) turns.push(step);
  }
  if (loop) turns.push(turns[0]);
  for (const step of path) {
    if (!step.free) continue;
    const pos = framePosition(guide.times, frames[step.first].time);
    const i = Math.floor(pos), alpha = pos - i;
    const a = turns[i], b = turns[i + 1] ?? a;
    step.shoulder = v3Lerp(a.shoulder, b.shoulder, alpha);
    step.bend = clamp(a.bend + (b.bend - a.bend) * alpha, step.minBend, step.maxBend);
  }
}

export function clearArms(
  frames: Frame[], times: PoseTime[], free: Record<Side, boolean[]>, loop: boolean, fps: number,
  makeReference?: () => Reference,
) {
  let worst: ArmCorrection | undefined;
  let guide: Reference | undefined;
  for (const side of SIDES) {
    const path = armPath(frames, times, free[side], side);
    if (!path.some(step => step.hit)) continue;
    if (makeReference) {
      guide ??= makeReference();
      guidePath(frames, path, side, loop, times, free[side], guide);
    }
    relax(frames, path, side, loop, fps, !!guide);
    for (const step of path) {
      if (!step.bend && !v3Len(step.shoulder)) continue;
      for (let i = step.first; i <= step.last; i++) {
        const frame = frames[i];
        let adjusted = trial(frame, side, step);
        // a floor contact takes precedence over clearing the torso.
        if (clearance(adjusted.fk, side) < -0.004) {
          let lo = 0, hi = 1;
          for (let j = 0; j < 7; j++) {
            const mid = (lo + hi) / 2;
            if (clearance(trial(frame, side, step, mid).fk, side) < -0.004) hi = mid;
            else lo = mid;
          }
          adjusted = trial(frame, side, step, lo);
        }
        const bone = `hand${side}` as const;
        const distance = v3Dist(frame.fk.worldPos[bone], adjusted.fk.worldPos[bone]);
        if (!worst || distance > worst.distance) worst = { bone, time: frame.time, distance };
        frame.fk = adjusted.fk;
        frame.quats = adjusted.quats;
        frame.bounds = figureBounds(frame.fk);
      }
    }
  }
  return worst;
}
