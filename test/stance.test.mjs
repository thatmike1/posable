import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove, checkSolvedMove } from 'posable';
import { placeFeet, mirrorPose, measure, trackFeet } from 'posable/author';

const solve = poses => solveMove(normalizeMove({ curve: 'smooth', poses }));
const key = pose => measure(solve([pose]).frames[0]);
const left = { x: 0.11, z: 0.013, yaw: 4 };
const right = { x: -0.11, z: 0.013, yaw: -4 };

function near(p, expected) {
  assert.ok(Math.hypot(...p.map((x, i) => x - expected[i])) < 0.00005, p + ' != ' + expected);
}

test('flat stances set the minimum authored bend, respecting the shifted and rotated hips', () => {
  for (const bend of [0, 20, 45, 90]) {
    const hips = [8, 5, 0];
    const pose = placeFeet({ footL: left, footR: right, x: 0.02, z: -0.05, hips, bend });
    assert.equal(Math.min(pose.kneeL[0], pose.kneeR[0]), bend);
    assert.deepEqual(pose.contacts, ['footL', 'footR']);
    assert.deepEqual(pose.pos, [0.02, 0, -0.05]);
    assert.deepEqual(pose.hips, hips);
    assert.notEqual(pose.hips, hips);
    const { points: p } = key(pose);
    near(p.footL, [0.11, 0.08, 0.013]);
    near(p.footR, [-0.11, 0.08, 0.013]);
    assert.deepEqual(JSON.parse(JSON.stringify(pose)), pose);
  }
  const stand = placeFeet({ footL: left, footR: right });
  assert.deepEqual(stand.legL, stand.legR);
  assert.deepEqual(stand.kneeL, [15, 0, 0]);
  assert.deepEqual(stand.pos, [0, 0, 0.013]);
});

test('a roll pivots at the correct end of a turned footprint', () => {
  const footL = { x: 0.26, z: 0.3, yaw: 18 }, footR = { x: -0.22, z: -0.25, yaw: -9 };
  const base = key(placeFeet({ footL, footR })).points;
  const rolled = placeFeet({ footL: { ...footL, pitch: -10 }, footR: { ...footR, pitch: 33 } });
  assert.deepEqual(rolled.contacts, ['heelL', 'toeR']);
  const p = key(rolled).points;
  near(p.heelL, base.heelL);
  near(p.toeR, base.toeR);
  assert.ok(p.toeL[1] > 0.03 && p.heelR[1] > 0.1);
  const other = key(mirrorPose(rolled)).points;
  near(other.heelR, [-p.heelL[0], 0, p.heelL[2]]);
});

test('the knee can track a different direction from the shoe', () => {
  const make = kneeYaw => key(placeFeet({ footL: { ...left, kneeYaw }, footR: right, bend: 45 })).points;
  const a = make(4), b = make(27);
  near(a.footL, b.footL);
  near(a.toeL, b.toeL);
  assert.ok(b.kneeL[0] > a.kneeL[0] + 0.05);
  near(a.kneeR, b.kneeR);
});

test('placeFeet builds a checked side tap from a load, a lift and a landing', () => {
  const step = (x, footL = left) => placeFeet({ footL, footR: right, x, z: 0, bend: 16 });
  const stand = step(0), shift = step(-0.075);
  const up = step(-0.11, { ...left, x: 0.25, lift: 0.065 });
  const tap = step(-0.06, { ...left, x: 0.43, pitch: 25 });
  const s = solve([{ ...stand, via: [shift, up] }, { ...tap, hold: 0.3, via: [up, shift] }]);
  const check = checkSolvedMove(s);
  assert.deepEqual([...check.errors, ...check.warnings], []);
  assert.deepEqual(up.contacts, ['footR']);
  const gait = trackFeet(s.frames);
  assert.ok(Math.abs(gait.footL.maxLift.metres - 0.065) < 0.002);
  assert.ok(gait.footL.maxSlide.travel < 0.025);
  assert.ok(gait.footR.maxSlide.travel < 0.0001);
  const free = placeFeet({ footL: left, footR: { ...right, lift: 0.07 } });
  assert.deepEqual(free.pos, [0.11, 0, 0.013]);
  assert.deepEqual(free.contacts, ['footL']);
  assert.ok(Math.abs(key(free).lowestY.footR - 0.07) < 0.001);
});

test('invalid footprints fail before a broken move can be saved', () => {
  const make = (l, other) => () => placeFeet({ footL: { ...left, ...l }, footR: right, ...other });
  assert.throws(make({ x: 1.6 }, { x: -0.3 }), /footL.*closer/);
  assert.throws(make({ pitch: 82 }), /pitch.*footL/);
  assert.throws(make({ lift: 0.2 }, { footR: { ...right, lift: 0.08 } }), /one foot/);
  assert.throws(make({ lift: -0.02 }), /lift/);
  assert.throws(make({ lift: 2 }), /footL/);
  assert.throws(make({ kneeYaw: NaN }), /finite/);
  assert.throws(make({}, { bend: 180 }), /bend/);
  assert.throws(make({}, { z: Infinity }), /position/);
  assert.throws(make({}, { hips: [12, 0] }), /hips/);
  assert.throws(make({}, { footR: {} }), /footR/);
});
