import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BONE_NAMES,
  BONE_PARENTS,
  SEAT_HEIGHT,
  SEGMENT_LENGTHS,
  lowestContactY,
} from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';
import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';

test('solver keeps standing feet grounded, closes loops, and never stretches bones', () => {
  const move = normalizeMove({
    id: 'test-side-bend',
    name: 'Test Side Bend',
    beat: 1.0,
    contacts: ['footL', 'footR'],
    poses: [
      { label: 'Stand', leg: [0, 0, 8] },
      { label: 'Bend right', leg: [0, 0, 8], spine: [0, 0, 22], armL: [-165, 0, -10], hold: 0.6 },
    ],
  });

  const solved = solveMove(move);
  assert.ok(solved.frames.length >= 60);

  const footL0 = solved.frames[0].fk.worldPos.footL;
  const footR0 = solved.frames[0].fk.worldPos.footR;

  for (const frame of solved.frames) {
    // Fixed bone lengths
    for (const bone of BONE_NAMES) {
      const p = BONE_PARENTS[bone];
      if (!p) continue;
      const d = v3Dist(frame.fk.worldPos[p], frame.fk.worldPos[bone]);
      assert.ok(Math.abs(d - SEGMENT_LENGTHS[`${p}->${bone}`]) < 1e-6);
    }

    // Never sinks through floor
    assert.ok(lowestContactY(frame.fk) >= -0.005, `Sunk to ${lowestContactY(frame.fk)}`);

    // Declared planted feet stay pinned (no sliding)
    const driftL = Math.hypot(frame.fk.worldPos.footL[0] - footL0[0], frame.fk.worldPos.footL[2] - footL0[2]);
    const driftR = Math.hypot(frame.fk.worldPos.footR[0] - footR0[0], frame.fk.worldPos.footR[2] - footR0[2]);
    assert.ok(driftL < 0.02, `footL slid ${(driftL * 100).toFixed(1)}cm`);
    assert.ok(driftR < 0.02, `footR slid ${(driftR * 100).toFixed(1)}cm`);
  }
});

test('solver grounds seated moves at chair seat height', () => {
  const move = normalizeMove({
    id: 'test-seated',
    name: 'Test Seated',
    seated: true,
    beat: 1.0,
    poses: [
      { leg: [-90, 0, 4], knee: [90, 0, 0] },
      { leg: [-90, 0, 4], knee: [90, 0, 0], spine: [25, 0, 0] },
    ],
  });
  const solved = solveMove(move);
  const pelvisY = lowestContactY(solved.frames[0].fk, true);
  assert.ok(Math.abs(pelvisY - SEAT_HEIGHT) < 0.015, `Seated pelvis bottom ${pelvisY} vs ${SEAT_HEIGHT}`);
});

test('smooth shoulder offsets stay bounded even at a curve overshoot', () => {
  const solved = solveMove(normalizeMove({ curve: 'smooth', poses: [
    {}, { 'arm.pos': [0, 0, 0.07] }, { 'arm.pos': [0, 0, 0.07] }, {},
  ] }));
  for (const f of solved.frames) assert.ok(Math.hypot(...(f.posOffsets.armL ?? [0])) <= 0.07000001);
});

test('at a contact change the pose itself owns the contacts, between poses only common contacts stay', () => {
  const solved = solveMove(normalizeMove({ beat: 1, poses: [
    { contacts: ['footR'] }, { contacts: ['footL', 'footR'] }, { contacts: ['footL'] },
  ] }));
  assert.deepEqual(solved.sampleAt(0.55).declaredContacts, ['footR']);
  assert.deepEqual(solved.sampleAt(1).declaredContacts, ['footL', 'footR']);
  assert.deepEqual(solved.sampleAt(1.5).declaredContacts, ['footL']);
  assert.deepEqual(solved.sampleAt(2.5).declaredContacts, []);
});

test('reject invalid frame clocks and excessive durations before allocating the bake', () => {
  const m = normalizeMove({ beat: 1, poses: [{}, {}] });
  for (const fps of [0, -1, NaN, Infinity]) assert.throws(() => solveMove(m, { fps }), /fps/);
  assert.throws(() => solveMove(m, { maxFrames: 60 }), /maxFrames/);
  assert.equal(solveMove(m, { maxFrames: 61 }).frames.length, 61);
  assert.throws(() => solveMove(normalizeMove({ poses: [{ hold: 1e15 }] })), /maxFrames/);
  assert.throws(() => solveMove(m).sampleAt(NaN), /finite time/);
});

test('a smooth move holds still for the entire authored hold', () => {
  const solved = solveMove(normalizeMove({
    curve: 'smooth', beat: 1, poses: [{}, { arm: [-90, 0, 0], hold: 1 }, {}],
  }));
  const start = solved.sampleAt(1).fk.worldPos;
  for (const f of solved.frames.filter((f) => f.time > 1 && f.time <= 2)) {
    for (const bone of BONE_NAMES) assert.ok(v3Dist(f.fk.worldPos[bone], start[bone]) < 1e-6, bone);
  }
});

test('a smooth path slows to rest on both sides of a hold, including the loop boundary', () => {
  const low = { arm: [0, 0, 35], fingers: 'open', hold: 0.5 };
  const high = { arm: [0, 0, 125], fingers: 'fist', pos: [0.1, 0, 0], focus: ['arms'], hold: 0.5 };
  const s = solveMove(normalizeMove({
    curve: 'smooth', contacts: [], beat: 1, poses: [low, high],
  }), { fps: 100 });
  assert.equal(s.duration, 3);
  for (const [t, dt] of [[0, -0.01], [0.5, 0.01], [1.5, -0.01], [2, 0.01]]) {
    const stop = s.sampleAt(t), near = s.sampleAt(t + dt), far = s.sampleAt(t + 2 * dt);
    const step = frame => v3Dist(stop.fk.worldPos.handL, frame.fk.worldPos.handL);
    assert.ok(step(near) < 0.0004 && step(far) > 3.5 * step(near), String(t));
    assert.ok(v3Dist(stop.fk.worldPos.hips, near.fk.worldPos.hips) < 0.00005);
    assert.ok(Math.abs(stop.fingers.L[0] - near.fingers.L[0]) < 0.04);
    assert.ok(Math.abs((stop.focusWeights.handL ?? 0) - (near.focusWeights.handL ?? 0)) < 0.001);
  }
});

test('smooth one-shots start and finish at rest but pass through a waypoint', () => {
  const s = solveMove(normalizeMove({
    curve: 'smooth', loop: false, beat: 2, contacts: [],
    poses: [
      { arm: [0, 0, 20], via: [{ arm: [0, 0, 90] }] },
      { arm: [0, 0, 160] },
    ],
  }), { fps: 100 });
  const wrist = t => s.sampleAt(t).fk.worldPos.handL;
  assert.ok(v3Dist(wrist(0), wrist(0.01)) < 0.00025);
  assert.ok(v3Dist(wrist(1.99), wrist(2)) < 0.00025);
  assert.ok(v3Dist(wrist(0.99), wrist(1.01)) > 0.01);
});
