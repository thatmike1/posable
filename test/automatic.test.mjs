import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove, checkSolvedMove } from 'posable';
import { boneLowestY } from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';

const rates = [15, 30, 60];
const solve = (poses, fps, options) => solveMove(normalizeMove({ poses, ...options }), { fps });

test('automatic foot contacts release through a seated slide and settle by the hold', () => {
  for (const fps of rates) {
    const s = solve([
      { leg: [-90, 0, 2], knee: [90, 0, 0] },
      { leg: [-88, 0, 24], knee: [86, 0, 0], hold: 0.4 },
    ], fps, { beat: 0.9, seated: true });
    const first = s.frames[0].fk.worldPos;
    const held = s.sampleAt(1).fk.worldPos;
    for (const foot of ['footL', 'footR']) {
      assert.ok(v3Dist(first[foot], held[foot]) > 0.15);
      for (const f of s.frames) {
        assert.ok(Math.abs(boneLowestY(f.fk, foot)) < 0.0021);
        if (f.time >= 0.9 && f.time <= 1.3) {
          assert.ok(v3Dist(f.fk.worldPos[foot], held[foot]) < 0.0001);
        }
      }
    }
    const { metrics } = checkSolvedMove(s);
    assert.ok(metrics.maxStepCm * fps < 55);
    assert.ok(metrics.maxVelocityChange < 0.25);
    assert.equal(metrics.loopSeamCm, 0);
  }
});

test('closing a hip gate bends the free knee without moving the supporting shoe', () => {
  for (const fps of rates) {
    const s = solve([
      {}, { legL: [-60, 45, 50], kneeL: [90, 0, 0] }, { legL: [-80, 0, 0], kneeL: [90, 0, 0] }, {},
    ], fps, { beat: 0.9 });
    assert.ok(boneLowestY(s.sampleAt(1.8).fk, 'footL') > 0.3);
    for (const f of s.frames) {
      assert.ok(v3Dist(f.fk.worldPos.footR, s.frames[0].fk.worldPos.footR) < 0.0001);
      assert.ok(boneLowestY(f.fk, 'footL') > -0.001);
    }
    assert.ok(checkSolvedMove(s).metrics.maxVelocityChange < 0.9);
  }
});

test('a shift of body weight does not release the feet', () => {
  const stance = { leg: [0, 0, 4], knee: [8, 0, 0] };
  for (const fps of rates) {
    const s = solve([stance, { ...stance, pos: [0.12, 0, 0] }], fps);
    assert.ok(s.sampleAt(1.2).fk.worldPos.hips[0] > 0.119);
    for (const foot of ['footL', 'footR']) {
      for (const f of s.frames) assert.ok(v3Dist(f.fk.worldPos[foot], s.frames[0].fk.worldPos[foot]) < 0.0001);
    }
    const squat = solve([{ leg: [0, 0, 9] }, { leg: [-55, 0, 9], knee: [100, 0, 0] }], fps);
    assert.ok(squat.frames[0].fk.worldPos.hips[1] - squat.sampleAt(1.2).fk.worldPos.hips[1] > 0.15);
    for (const f of squat.frames) {
      for (const foot of ['footL', 'footR']) {
        assert.ok(v3Dist(f.fk.worldPos[foot], squat.frames[0].fk.worldPos[foot]) < 0.004);
      }
    }
  }
});

test('an authored jump releases automatic contacts and reaches the full height', () => {
  for (const fps of rates) {
    for (const loop of [true, false]) {
      const s = solve([{}, { lift: 0.12 }, {}], fps, { loop, beat: 0.8 });
      const top = s.sampleAt(0.8);
      for (const foot of ['footL', 'footR']) {
        assert.ok(Math.abs(boneLowestY(top.fk, foot) - 0.12) < 0.0001);
        assert.ok(boneLowestY(s.sampleAt(1.6).fk, foot) < 0.001);
        assert.ok(s.frames.filter(f => f.time > 0 && f.time < 1.6).every(f => !f.planted.includes(foot)));
      }
      assert.ok(checkSolvedMove(s).metrics.maxVelocityChange < 1);
    }
  }
});

test('an automatic step bends the knee gradually before touchdown and through release', () => {
  const steps = [
    [0.5, [{ legL: [-50, 0, 0], kneeL: [60, 0, 0] }, { legR: [-50, 0, 0], kneeR: [60, 0, 0] }]],
    [0.5, [{}, { legL: [0, 0, 22] }, {}, { legR: [0, 0, 22] }]],
    [0.55, [
      { legL: [28, 0, 0], footL: [30, 0, 0], kneeR: [8, 0, 0] }, {},
      { legR: [28, 0, 0], footR: [30, 0, 0], kneeL: [8, 0, 0] }, {},
    ]],
  ];
  for (const [beat, poses] of steps) {
    const s = solve(poses, 120, { beat });
    const report = checkSolvedMove(s);
    assert.ok(report.metrics.maxVelocityChange < 1, JSON.stringify(report.metrics));
    assert.deepEqual(report.warnings, []);
    for (const side of ['L', 'R']) {
      const knee = 'knee' + side, shoe = 'foot' + side;
      let changes = 0;
      for (let i = 1; i < s.frames.length; i++) {
        const a = s.frames[i - 1], b = s.frames[i];
        if (a.planted.includes(shoe) === b.planted.includes(shoe)) continue;
        changes++;
        if (b.planted.includes(shoe)) assert.ok(v3Dist(a.fk.worldPos[knee], b.fk.worldPos[knee]) < 0.01);
      }
      assert.ok(changes >= 2);
    }
  }
});
