import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

test('knees and wrists under load stay on the mat while a limb reaches', () => {
  for (const id of ['custom/bird-dog', 'floor-lying/bird-dog', 'bird-dog-easy', 'fire-hydrant', 'donkey-kick']) {
    const s = solve(id);
    const start = key(s, 0);
    for (const frame of s.frames) {
      const { points, lowestY, declared } = measure(frame);
      assert.ok(v3Dist(points.hips, start.hips) < 0.002, id);
      assert.ok(declared.length >= 2, id);
      for (const bone of declared) {
        assert.ok(v3Dist(points[bone], start[bone]) < 0.002, id);
        assert.ok(Math.abs(lowestY[bone]) < 0.003, id);
      }
    }
  }
});

test('the page bird dog reaches with the arm first, the imported one lifts both limbs together', () => {
  const page = solve('bird-dog'), both = solve('floor-lying/bird-dog');
  assert.equal(page.poseTimes.length, 6);
  assert.equal(both.poseTimes.length, 4);
  for (const [i, j, arm, leg] of [[0, 0, 'L', 'R'], [3, 2, 'R', 'L']]) {
    const one = key(page, i + 1);
    assert.ok(one['hand' + arm][2] > 0.95);
    assert.ok(one['knee' + leg][1] < 0.06);
    const { time, holdEnd } = both.poseTimes[j + 1];
    assert.ok(Math.abs(holdEnd - time - 2) < 0.001);
    for (const reach of [key(page, i + 2), key(both, j + 1)]) {
      assert.ok(reach['hand' + arm][2] > 0.95);
      assert.ok(reach['foot' + leg][2] < -0.84);
      assert.ok(Math.abs(reach['foot' + leg][1] - reach.hips[1]) < 0.05);
    }
  }
});

test('the easy reach slides the shoe, the hydrant opens sideways and the kick lifts the heel', () => {
  const easy = solve('bird-dog-easy');
  for (const frame of easy.frames) assert.ok(Math.abs(measure(frame).lowestY.footR) < 0.002);
  assert.ok(key(easy, 3).footR[2] < key(easy, 2).footR[2] - 0.3);
  const out = key(solve('fire-hydrant'), 1);
  assert.ok(out.kneeL[0] - out.kneeR[0] > 0.5);
  assert.ok(Math.abs(out.footL[1] - out.kneeL[1]) < 0.001);
  const up = key(solve('donkey-kick'), 1);
  assert.ok(up.heelR[1] > up.kneeR[1] + 0.43);
  assert.ok(Math.abs(up.kneeR[1] - up.hips[1]) < 0.04);
});
