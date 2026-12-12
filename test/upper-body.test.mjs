import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = ['L', 'R'];

function stableBase(s) {
  assert.ok(trackPoint(s.frames, 'hips').distance.max.metres < 0.001);
  for (const foot of ['heelL', 'heelR', 'toeL', 'toeR']) {
    const p = trackPoint(s.frames, foot);
    assert.ok(p.distance.max.metres < 0.001 && Math.abs(p.y.max.metres) < 0.001, s.move.id);
  }
}

test('the shoulder blades squeeze for three seconds as the forearms stay level', () => {
  for (const id of ['scapular-squeeze', 'chair-scapular-squeeze']) {
    const s = solve(id);
    stableBase(s);
    const start = key(s, 0), end = key(s, 1);
    assert.equal(s.poseTimes[1].holdEnd - s.poseTimes[1].time, 3);
    assert.ok(v3Dist(start.armL, start.armR) - v3Dist(end.armL, end.armR) > 0.05);
    for (const side of sides) {
      const elbow = 'elbow' + side, hand = 'hand' + side;
      assert.ok(start[elbow][2] - end[elbow][2] > 0.2);
      for (const { fk: { worldPos: p } } of s.frames) {
        assert.ok(Math.abs(p[hand][1] - p[elbow][1]) < 0.02);
        assert.ok(Math.abs(p[elbow][0]) < 0.26);
      }
    }
  }
});

test('both W squeezes begin level at the shoulders, pull down and back, and hold one second', () => {
  for (const id of ['w-squeeze', 'chair-w-squeeze']) {
    const s = solve(id);
    stableBase(s);
    assert.equal(s.poseTimes[1].holdEnd - s.poseTimes[1].time, 1);
    const start = key(s, 0), end = key(s, 1);
    for (const side of sides) {
      const elbow = 'elbow' + side, hand = 'hand' + side;
      assert.ok(Math.abs(start[elbow][1] - start['arm' + side][1]) < 0.002);
      assert.ok(start[hand][1] - start[elbow][1] > 0.249);
      assert.ok(start[elbow][2] - end[elbow][2] > 0.12 && start[elbow][1] - end[elbow][1] > 0.22);
      assert.ok(end[hand][1] - end[elbow][1] > 0.20);
    }
  }
});

test('the hands meet behind the back before the chest opens and clear the seat', () => {
  for (const id of ['chest-opener-clasp', 'chair-chest-opener']) {
    const s = solve(id);
    stableBase(s);
    const start = key(s, 0), end = key(s, 1);
    const join = s.poseTimes[0].via[0].time;
    const release = s.poseTimes[1].via[0].time;
    const clasp = measure(s.sampleAt(join)).points;
    assert.ok(v3Dist(start.palmL, start.palmR) > 0.35);
    assert.ok(clasp.palmL[2] - end.palmL[2] > 0.12 && clasp.palmL[1] - end.palmL[1] > 0.02);
    for (const frame of s.frames) {
      const { points: p, lowestY } = measure(frame);
      if (frame.time >= join && frame.time <= release) {
        assert.ok(v3Dist(p.palmL, p.palmR) < 0.005);
      }
      if (s.move.seated) {
        assert.equal(s.move.support, 'stool');
        assert.ok(Math.min(lowestY.handL, lowestY.handR) > 0.45);
      }
    }
  }
});
