import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSolvedMove, normalizeMove, solveMove } from 'posable';
import { armPenetration } from '../dist/esm/body.js';
import { v3Dist, v3Len, v3Sub } from '../dist/esm/math.js';

// keep the old inputs, even when the exercises gain better hand placements.
// independent corrections used to jump 48 cm during the swing and 21 cm in the twist.
const swing = {
  beat: 0.7,
  poses: [
    { legL: [-20, 0, 4], kneeL: [30, 0, 0], legR: [35, 0, -18], kneeR: [10, 0, 0],
      spine: [25, 10, 0], armR: [-70, 0, -35], armL: [40, 0, 8], pos: [0.12, 0, 0] },
    { legR: [-20, 0, 4], kneeR: [30, 0, 0], legL: [35, 0, -18], kneeL: [10, 0, 0],
      spine: [25, -10, 0], armL: [-70, 0, -35], armR: [40, 0, 8], pos: [-0.12, 0, 0] },
  ],
};
const seat = { leg: [-90, 0, 4], knee: [90, 0, 0] };
const twist = {
  beat: 1.3, seated: true,
  poses: [
    seat,
    { ...seat, spine: [0, 45, 0], neck: [0, 20, 0], armR: [-35, 0, -25], elbowR: [-35, 0, 0], armL: [20, 0, 25], hold: 1.5 },
    seat,
    { ...seat, spine: [0, -45, 0], neck: [0, -20, 0], armL: [-35, 0, -25], elbowL: [-35, 0, 0], armR: [20, 0, 25], hold: 1.5 },
  ],
};

test('a large clearance adjustment points the author to the actual wrist and time', () => {
  const s = solveMove(normalizeMove(swing));
  const result = checkSolvedMove(s);
  const warning = result.warnings.find(w => w.code === 'arm-detour');
  assert.ok(warning && warning.bone === s.armCorrection.bone);
  assert.ok(Math.abs(warning.time - s.armCorrection.time) < 0.001);
  assert.ok(Math.abs(warning.distanceCm - s.armCorrection.distance * 100) < 0.051);
  assert.ok(result.metrics.maxArmCorrectionCm > 27);
});

test('a swing or a twist can clear the body without popping through it', () => {
  for (const raw of [swing, twist]) {
    const move = normalizeMove(raw);
    const s = solveMove(move);
    assert.ok(s.armCorrection.distance > 0.1);
    assert.equal(checkSolvedMove(s).metrics.maxBoneStretchCm, 0);
    for (const side of ['L', 'R']) {
      const bone = 'hand' + side;
      const path = s.frames.map(f => f.fk.worldPos[bone]);
      assert.deepEqual(path[0], path.at(-1));
      for (const [i, f] of s.frames.entries()) {
        assert.ok((armPenetration(f.fk, side)?.depth ?? 0) < 0.012);
        if (!i) continue;
        const motion = v3Sub(path[i], path[i - 1]);
        assert.ok(v3Len(motion) < 0.13);
        const before = v3Sub(path[i - 1], i === 1 ? path.at(-2) : path[i - 2]);
        assert.ok(v3Dist(motion, before) < 0.045);
      }
    }
    for (const fps of [15, 24, 45, 60, 90, 120]) {
      const other = solveMove(move, { fps });
      for (const { time, fk } of s.frames) {
        const sample = other.sampleAt(time).fk;
        for (const hand of ['handL', 'handR']) assert.ok(v3Dist(fk.worldPos[hand], sample.worldPos[hand]) < 0.04);
      }
    }
  }
});

test('a correction stays constant throughout a hold and cannot affect a planted hand', () => {
  const s = solveMove(normalizeMove(twist));
  for (const { time, holdEnd } of s.poseTimes) {
    if (time === holdEnd) continue;
    const start = s.sampleAt(time).fk;
    for (const f of s.frames.filter(f => f.time >= time && f.time <= holdEnd)) {
      for (const hand of ['handL', 'handR']) assert.ok(v3Dist(f.fk.worldPos[hand], start.worldPos[hand]) < 1e-8);
    }
  }
  const stand = solveMove(normalizeMove({ poses: [{}, {}] }));
  assert.equal(stand.armCorrection, undefined);
  const reach = solveMove(normalizeMove({
    contacts: ['handL'], poses: [{ hips: [80, 0, 0], leg: [-80, 0, 0], knee: [90, 0, 0],
      arm: [-80, 0, 0], hand: [-75, 0, 0], foot: [75, 0, 0] }],
  }));
  assert.equal(reach.frames.every(f => f.planted.includes('handL')), true);
  assert.notEqual(reach.armCorrection?.bone, 'handL');
});
