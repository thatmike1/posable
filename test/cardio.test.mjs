import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

// for each down, up, down sequence measure both edges of the supporting shoe.
function alternating(s, inspect) {
  for (const [i, leg, support] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
    const first = s.poseTimes[i - 1].time, last = s.poseTimes[i + 1]?.time ?? s.duration;
    const turn = s.frames.filter(f => f.time >= first && f.time <= last);
    for (const point of ['heel' + support, 'toe' + support]) {
      const shoe = trackPoint(turn, point);
      assert.ok(Math.abs(shoe.y.max.metres) < 0.001 && shoe.distance.max.metres < 0.001, s.move.id);
    }
    const p = key(s, i);
    if (!s.move.seated) {
      const foot = p['foot' + support];
      assert.ok(Math.abs(p.balance[0] - foot[0]) < 0.04, s.move.id);
      assert.ok(p.balance[2] > foot[2] - 0.05 && p.balance[2] < foot[2] + 0.145, s.move.id);
    }
    inspect(leg, support, p, i, turn);
  }
}

test('the side crunch brings the same elbow down, the cross crunch and bicycle bring the opposite one', () => {
  for (const [id, reach] of [
    ['chair-knee-drive-twist', 0.21], ['standing-bicycle-crunch', 0.21],
    ['standing-cross-crunch', 0.115], ['standing-side-crunch', 0.14],
  ]) {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined, id);
    for (const palm of ['palmL', 'palmR']) {
      const d = trackPoint(s.frames, palm, 'head').distance;
      assert.ok(d.min.metres > 0.14 && d.max.metres < 0.17, id);
    }
    alternating(s, (leg, support, p) => {
      const knee = p['knee' + leg], side = id === 'standing-side-crunch';
      const near = p['elbow' + (side ? leg : support)];
      const far = p['elbow' + (side ? support : leg)];
      assert.ok(v3Dist(knee, near) < reach && v3Dist(knee, far) > 0.6, id);
      assert.ok(near[1] > knee[1] && knee[1] > p.hips[1] + 0.07, id);
      if (side) assert.ok(Math.abs(knee[0] - p.hips[0]) > 0.4);
    });
  }
});
