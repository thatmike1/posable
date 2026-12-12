import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, m3Transpose, v3Dist, v3Sub } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

test('the reaching palm rests on the far side of the head, just above the ear', () => {
  const s = solve('neck-side-stretch-hand');
  assert.equal(s.armCorrection, undefined);
  const rest = key(s, 0);
  for (const [i, side, opposite, sign] of [[1, 'L', 'R', 1], [3, 'R', 'L', -1]]) {
    const { time, holdEnd } = s.poseTimes[i];
    assert.ok(Math.abs(holdEnd - time - 1.6) < 0.001);
    for (const f of s.frames) {
      if (f.time < time || f.time > holdEnd) continue;
      const { points } = measure(f);
      const hand = v3Sub(points['palm' + side], points.head);
      const [x, y, z] = m3MulVec(m3Transpose(f.fk.worldRot.neck), hand);
      assert.ok(points.head[0] * sign > 0.08 && x * sign < -0.11);
      assert.ok(y > 0.065 && y < 0.095 && Math.abs(z) < 0.015);
      assert.ok(v3Dist(points['arm' + opposite], rest['arm' + opposite]) < 0.001);
    }
  }
  for (const f of s.frames) {
    const { points } = measure(f);
    for (const side of ['L', 'R']) {
      assert.ok(v3Dist(points['palm' + side], points.head) > 0.138);
      assert.ok(v3Dist(points['foot' + side], rest['foot' + side]) < 0.001);
    }
  }
});

test('both directions of the neck half-circle pass in front with the shoulders still', () => {
  const s = solve('neck-half-circle');
  const start = key(s, 0);
  assert.ok(start.head[0] < -0.08 && key(s, 2).head[0] > 0.08);
  for (const i of [1, 3]) {
    const chin = key(s, i).head;
    assert.ok(chin[1] < start.head[1] - 0.018 && chin[2] > start.head[2] + 0.11);
  }
  for (const frame of s.frames) {
    const { points } = measure(frame);
    assert.ok(points.head[2] >= start.head[2] - 0.001);
    assert.ok(v3Dist(start.armL, points.armL) < 0.001 && v3Dist(start.armR, points.armR) < 0.001);
  }
});
