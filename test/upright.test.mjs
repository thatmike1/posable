import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsForView, createCamera, normalizeMove, solveMove } from 'posable';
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

// measure the whole path, including its direction and its return through the loop seam.
function oneTurn(s, joint, reference, radius, direction) {
  const path = s.frames.map(({ fk }) => v3Sub(fk.worldPos[joint], fk.worldPos[reference]));
  const middle = axis => {
    const values = path.map(p => p[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const y = middle(1), z = middle(2);
  let turn = 0;
  for (let i = 1; i < path.length; i++) {
    const [, a, b] = path[i - 1], [, c, d] = path[i];
    assert.ok(Math.abs(Math.hypot(c - y, d - z) - radius) < 0.003, s.move.id);
    const step = Math.atan2((a - y) * (d - z) - (b - z) * (c - y), (a - y) * (c - y) + (b - z) * (d - z));
    assert.ok(direction * step > 0, s.move.id);
    turn += step;
  }
  assert.ok(Math.abs(turn - direction * Math.PI * 2) < 0.001, s.move.id);
}

test('standing, chair and marching arm circles go around at shoulder height, also in a small player', () => {
  for (const id of ['arm-circles-small', 'chair-arm-circles', 'march-arm-circles']) {
    const s = solve(id);
    for (const side of ['L', 'R']) oneTurn(s, 'hand' + side, 'arm' + side, 0.112, 1);
    const { view, camera: angles } = s.move;
    const camera = createCamera({ view, angles, width: 276, height: 210, bounds: boundsForView(s, view) });
    const points = s.frames.map(f => camera.project(f.fk.worldPos.handL));
    const span = axis => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));
    assert.ok(span('x') > 12 && span('y') > 22, id);
    for (const f of s.frames) {
      const { declared, lowestY } = measure(f);
      assert.ok(declared.length >= 1);
      for (const foot of declared) assert.ok(Math.abs(lowestY[foot]) < 0.001, id);
    }
    if (id === 'march-arm-circles') {
      assert.ok(key(s, 0).heelL[1] > 0.1 && key(s, 0).hips[0] < -0.04);
      assert.ok(key(s, 2).heelR[1] > 0.1 && key(s, 2).hips[0] > 0.04);
    }
  }
});

test('shoulders roll in the named direction while the head stays still', () => {
  for (const id of ['shoulder-rolls-back', 'shoulder-rolls-forward', 'chair-shoulder-rolls']) {
    const s = solve(id);
    const direction = id.endsWith('forward') ? 1 : -1;
    for (const side of ['L', 'R']) oneTurn(s, 'arm' + side, 'hips', 0.047, direction);
    const start = key(s, 0);
    assert.ok(key(s, 2).armL[2] * direction > 0.045);
    assert.ok(start.armL[1] > key(s, 4).armL[1] + 0.09);
    for (const frame of s.frames) assert.ok(v3Dist(start.head, measure(frame).points.head) < 0.001, id);
  }
});
