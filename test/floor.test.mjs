import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { boneLowestY, getWorldContactPoints, SIDES } from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';
import { byId, loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => s.sampleAt(s.poseTimes[i].time).fk;
const sole = (fk, side) => getWorldContactPoints(fk, ['foot' + side]).slice(0, 4).map(p => p.pos);

test('resting hands and head stay down during supine leg work and breathing', () => {
  for (const id of [
    'heel-slides', 'straight-leg-raise', 'leg-lowers', 'supine-marching', 'toe-taps',
    'slow-bicycle-legs', 'lying-ankle-pumps', 'legs-up-pose', 'savasana-rest', 'pelvic-tilt-lying',
  ]) {
    const s = solve(id);
    for (const { fk } of s.frames) {
      assert.ok(Math.abs(boneLowestY(fk, 'neck')) < 0.01, id);
      for (const hand of ['handL', 'handR']) {
        assert.ok(Math.abs(boneLowestY(fk, hand)) < 0.003, id + ' ' + hand);
        assert.ok(v3Dist(fk.worldPos[hand], s.frames[0].fk.worldPos[hand]) < 0.001, id + ' ' + hand);
      }
    }
  }
});

test('both heels slide along the mat, toes tap it, and ankle pumps roll over the heel', () => {
  const slides = solve('heel-slides');
  const taps = solve('toe-taps');
  const pumps = solve('lying-ankle-pumps');
  for (const side of SIDES) {
    const target = side === 'L' ? 1 : 3;
    const start = sole(key(slides, 0), side);
    const reach = sole(key(slides, target), side);
    for (let i = 0; i < 2; i++) {
      assert.ok(reach[i][2] - start[i][2] > 0.2);
      for (const { fk } of [...slides.frames, ...pumps.frames]) {
        assert.ok(Math.abs(sole(fk, side)[i][1]) < 0.005);
      }
      const foot = sole(key(taps, target), side);
      assert.ok(foot[i][1] > 0.06);
      assert.ok(Math.abs(foot[i + 2][1]) < 0.002);
    }
  }
});

test('the straight leg rises to bent-knee height and the pelvic tilt keeps both soles flat', () => {
  const raise = key(solve('straight-leg-raise'), 1);
  assert.ok(Math.abs(raise.worldPos.footR[1] - raise.worldPos.kneeL[1]) < 0.015);
  const tilt = solve('pelvic-tilt-lying');
  const rise = key(tilt, 1).worldPos.hips[1] - key(tilt, 0).worldPos.hips[1];
  assert.ok(rise > 0.02 && rise < 0.05);
  for (const { fk } of tilt.frames) {
    for (const side of SIDES) assert.ok(sole(fk, side).every(p => Math.abs(p[1]) < 0.002));
  }
});
