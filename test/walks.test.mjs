import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackFeet } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = (name, fps = 30) => solveMove(normalizeMove(byId(moves, 'funny-' + name)), { fps });
const points = frame => measure(frame).points;

test('all six walks pick up each moving foot before carrying it across the floor', () => {
  for (const id of ['zombie-walk', 'penguin-waddle', 'walk-like-egyptian', 't-rex-arms', 'sneaky-tiptoe', 'slow-motion-run']) {
    for (const fps of [15, 30, 120]) {
      const s = solve(id, fps);
      const feet = trackFeet(s.frames);
      assert.equal(s.armCorrection, undefined, id);
      for (const foot of [feet.footL, feet.footR]) {
        assert.ok(foot.maxLift.metres > 0.025 && foot.contacts.length, id);
        assert.ok((foot.maxSlide?.travel ?? 0) < 0.01, id);
      }
      if (id !== 'slow-motion-run') {
        assert.equal(feet.offFloor, 0, id);
        assert.ok(feet.maxGap.metres < 0.04, id);
      }
    }
  }
});

test('the zombie keeps both arms out front with hands hanging and knees almost straight', () => {
  const s = solve('zombie-walk');
  for (const f of s.frames) {
    const p = points(f);
    for (const side of ['L', 'R']) {
      assert.ok(v3Dist(p['arm' + side], p['hand' + side]) > 0.539);
      assert.ok(p['palm' + side][2] > p['arm' + side][2] + 0.5);
      assert.ok(p['middle' + side][1] < p['hand' + side][1] - 0.16);
      assert.ok(v3Dist(p['leg' + side], p['foot' + side]) > 0.8);
    }
  }
  const [a, b] = s.poseTimes.map(({ time }) => s.sampleAt(time).fk.worldRot.neck);
  assert.ok(a[1] * b[1] < -0.07);
});

test('the waddle rocks over short steps with both palms turned out', () => {
  const s = solve('penguin-waddle');
  const [a, b] = s.poseTimes.map(({ time }) => points(s.sampleAt(time)));
  assert.ok(a.head[0] - b.head[0] > 0.36);
  const feet = trackFeet(s.frames);
  assert.ok(feet.footL.maxLift.metres < 0.04 && feet.footR.maxLift.metres < 0.04);
  for (const f of s.frames) {
    const p = points(f);
    assert.ok(-f.fk.worldRot.handL[2] > 0.14 && f.fk.worldRot.handR[2] > 0.14);
    assert.ok(p.middleL[0] > p.handL[0] + 0.14 && p.middleR[0] < p.handR[0] - 0.14);
  }
});

test('the head slides across the shoulders as two flat hands trade height and depth', () => {
  const s = solve('walk-like-egyptian');
  for (const [i, high, low, sign] of [[0, 'L', 'R', 1], [1, 'R', 'L', -1]]) {
    const f = s.sampleAt(s.poseTimes[i].time), p = points(f);
    assert.ok(f.fk.worldRot.neck[2] * sign > 0.8);
    assert.ok(f.posOffsets.neck[0] * sign > 0.04);
    assert.ok(p['palm' + high][1] > p['palm' + low][1] + 0.44);
    assert.ok(p['palm' + high][2] > p['palm' + low][2] + 0.38);
    for (const side of ['L', 'R']) assert.ok(Math.abs(p['middle' + side][1] - p['hand' + side][1]) < 0.02);
  }
});

test('the dinosaur tucks its elbows and stomps flat, the cat stays on tiptoe and looks both ways', () => {
  const stomp = solve('t-rex-arms');
  const peek = solve('sneaky-tiptoe');
  for (const [i, side, sign] of [[0, 'L', 1], [1, 'R', -1]]) {
    const high = points(stomp.sampleAt(stomp.poseTimes[i * 2].time));
    const low = points(stomp.sampleAt(stomp.poseTimes[i * 2 + 1].time));
    assert.ok(high['toe' + side][1] > 0.22 && low['toe' + side][1] < 0.001 && low['heel' + side][1] < 0.001);
    const f = peek.sampleAt(peek.poseTimes[i].time);
    assert.ok(f.fk.worldRot.neck[2] * sign > 0.8 && points(f)['toe' + side][1] > 0.27);
  }
  for (const f of stomp.frames) {
    const p = points(f);
    assert.ok(p.elbowL[0] - p.elbowR[0] < 0.51);
    assert.ok(p.middleL[1] < p.handL[1] - 0.14 && p.middleR[1] < p.handR[1] - 0.14);
  }
  for (const f of peek.frames) {
    const p = points(f);
    assert.ok(p.heelL[1] > 0.09 && p.heelR[1] > 0.09);
  }
});

test('the slow run rises into two suspended strides with the opposite fist ahead', () => {
  const s = solve('slow-motion-run');
  assert.ok(s.duration > 2.7 && s.duration < 2.9);
  for (const [i, lead, back] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
    const t = s.poseTimes[i].time;
    const p = points(s.sampleAt(t));
    assert.ok(p['knee' + lead][1] > p['knee' + back][1] + 0.3);
    assert.ok(p['palm' + back][2] > p['palm' + lead][2] + 0.65);
    assert.ok(p.toeL[1] > 0.2 && p.toeR[1] > 0.2);
    const stance = points(s.sampleAt(t + 0.7));
    assert.ok(stance['toe' + lead][1] < 0.001 && p.hips[1] > stance.hips[1] + 0.15);
  }
});

test('weight passes smoothly to the other foot without stopping or rocking back mid-step', () => {
  for (const id of ['penguin-waddle', 'zombie-walk', 'walk-like-egyptian']) {
    const s = solve(id);
    const head = Array.from({ length: 33 }, (_, i) => points(s.sampleAt(i * s.poseTimes[1].time / 32)).head);
    const distance = v3Dist(head[0], head[32]);
    const direction = Math.sign(head[32][0] - head[0][0]);
    let travel = 0;
    for (let i = 1; i < head.length; i++) {
      const step = v3Dist(head[i - 1], head[i]);
      assert.ok(step < 2.25 * distance / 32, id + ' rushes across the middle');
      assert.ok(direction * (head[i][0] - head[i - 1][0]) > -0.0001, id + ' reverses direction');
      travel += step;
    }
    assert.ok(travel - distance < 0.025, id + ' takes a detour');
  }
});
