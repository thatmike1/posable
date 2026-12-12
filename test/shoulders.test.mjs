import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = ['L', 'R'];

function steady(s) {
  assert.equal(s.armCorrection, undefined, s.move.id);
  for (const point of ['heelL', 'heelR', 'toeL', 'toeR', 'hips']) {
    assert.ok(trackPoint(s.frames, point).distance.max.metres < 0.001, s.move.id + ' ' + point);
  }
}

test('the trunk turns each way with level hands, a following head and stationary hips', () => {
  const s = solve('t-arms-trunk-rotation');
  steady(s);
  for (const f of s.frames) {
    const { worldPos: w, worldRot: r } = f.fk;
    assert.ok(Math.abs(w.handL[1] - w.handR[1]) < 0.001);
    assert.ok(Math.abs(w.armL[1] - w.handL[1]) < 0.001);
    assert.ok(m3MulVec(r.hips, [0, 0, 1])[2] > 0.999);
  }
  for (const [i, sign] of [[1, 1], [3, -1]]) {
    const { fk } = s.sampleAt(s.poseTimes[i].time);
    assert.ok(m3MulVec(fk.worldRot.neck, [0, 0, 1])[0] * sign > 0.8);
    assert.ok(fk.worldPos.handR[2] * sign > 0.55 && fk.worldPos.handL[2] * sign < -0.55);
  }
});

test('the chest lifts after the arms rise and the separate posture reset holds for three seconds', () => {
  const lift = solve('thoracic-reach-up'), reset = solve('posture-reset');
  steady(lift);
  steady(reset);
  const mid = measure(lift.sampleAt(lift.poseTimes[0].via.at(-1).time)).points;
  const top = key(lift, 1);
  assert.ok(mid.palmL[1] > mid.head[1] + 0.28);
  assert.ok(top.head[2] < mid.head[2] - 0.1);
  assert.ok(Math.abs(reset.poseTimes[1].holdEnd - reset.poseTimes[1].time - 3) < 0.001);
  const bent = key(reset, 0), tall = key(reset, 1);
  assert.ok(tall.head[1] > bent.head[1] + 0.05 && tall.head[2] < bent.head[2] - 0.20);
  assert.ok(tall.armL[2] < bent.armL[2] - 0.18);
});

test('the rounded arms leave space between the palms and both open stretches reach behind', () => {
  const round = solve('round-and-open');
  const start = key(round, 0);
  assert.ok(v3Dist(start.palmL, start.palmR) > 0.14 && v3Dist(start.palmL, start.palmR) < 0.22);
  assert.ok(start.elbowL[0] - start.elbowR[0] > 0.64);
  assert.ok(start.head[1] < key(round, 1).head[1] - 0.09);
  for (const s of [round, solve('arms-back-chest-stretch')]) {
    steady(s);
    const p = key(s, 1);
    for (const side of sides) {
      const palm = p['palm' + side], shoulder = p['arm' + side];
      assert.ok(palm[2] < shoulder[2] - 0.14 && palm[1] > shoulder[1] + 0.08);
    }
  }
});

test('scapular push-pull moves the hands through the shoulders and keeps the arms straight', () => {
  const s = solve('protraction-retraction');
  steady(s);
  for (const side of sides) {
    const hand = 'hand' + side, arm = 'arm' + side;
    const relative = trackPoint(s.frames, hand, arm);
    assert.ok(relative.distance.min.metres > 0.539);
    assert.ok(relative.travel < 0.001);
    assert.ok(key(s, 0)[hand][2] > key(s, 1)[hand][2] + 0.11);
  }
});
