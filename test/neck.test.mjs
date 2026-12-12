import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsForView, createCamera, normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, v3Sub } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const key = (s, i) => s.sampleAt(s.poseTimes[i].time);
const points = (s, i) => measure(key(s, i)).points;
const gaze = f => m3MulVec(f.fk.worldRot.neck, [0, 0, 1]);

function stillBody(id, stillArms = true) {
  const s = solveMove(normalizeMove(byId(moves, id)));
  assert.equal(s.armCorrection, undefined, id);
  const fixed = ['hips', 'spine', 'toeL', 'heelL', 'toeR', 'heelR'];
  if (stillArms) fixed.push('armL', 'armR', 'palmL', 'palmR');
  for (const point of fixed) assert.ok(trackPoint(s.frames, point).distance.max.metres < 0.001, id + ' ' + point);
  return s;
}

function held(s, i, seconds) {
  const { time, holdEnd } = s.poseTimes[i];
  assert.ok(Math.abs(holdEnd - time - seconds) < 0.001);
}

test('chin tucks slide straight back for a two-second hold, with eyes level', () => {
  for (const id of ['chin-tuck', 'chair-chin-tuck']) {
    const s = stillBody(id);
    held(s, 1, 2);
    const start = points(s, 0), end = points(s, 1);
    assert.ok(start.head[2] - end.head[2] > 0.06);
    for (const f of s.frames) {
      const { points: p } = measure(f);
      assert.ok(Math.abs(p.head[1] - start.head[1]) < 0.001 && Math.abs(p.head[0] - start.head[0]) < 0.001);
      assert.ok(gaze(f)[2] > 0.999);
    }
    const { view, camera: angles } = s.move;
    const c = createCamera({ view, angles, width: 220, height: 154, bounds: boundsForView(s, view) });
    assert.ok(Math.abs(c.project(start.head).x - c.project(end.head).x) > 10);
  }
});

test('both side tilts hold for three seconds without the shoulder rising to meet the ear', () => {
  for (const id of ['neck-side-tilt', 'chair-neck-tilt']) {
    const s = stillBody(id);
    for (const [i, sign] of [[1, 1], [3, -1]]) {
      held(s, i, 3);
      const start = points(s, i - 1), end = points(s, i);
      assert.ok(sign * (end.head[0] - start.head[0]) > 0.08 && end.head[1] < start.head[1] - 0.02);
      assert.ok(gaze(key(s, i))[2] > 0.999);
    }
  }
});

test('a level head turn, a nod and a turn followed by a nod follow different paths', () => {
  for (const id of ['neck-rotation', 'chair-neck-turn']) {
    const s = stillBody(id);
    for (const f of s.frames) assert.ok(Math.abs(gaze(f)[1]) < 0.001);
    assert.ok(gaze(key(s, 1))[0] > 0.84 && gaze(key(s, 3))[0] < -0.84);
  }
  const nod = stillBody('neck-nod');
  assert.ok(gaze(key(nod, 1))[1] < -0.58 && gaze(key(nod, 3))[1] > 0.3);
  const s = stillBody('levator-stretch');
  for (const [i, sign] of [[1, 1], [3, -1]]) {
    const turn = gaze(s.sampleAt(s.poseTimes[i - 1].via[0].time)), tilt = gaze(key(s, i));
    assert.ok(sign * turn[0] > 0.6 && Math.abs(turn[1]) < 0.001);
    assert.ok(sign * tilt[0] > 0.6 && tilt[1] < -0.4);
  }
});

test('shrugs raise both shoulders for one second while the head stays put', () => {
  for (const id of ['shoulder-shrugs', 'chair-shoulder-shrugs']) {
    const s = stillBody(id, false);
    held(s, 1, 1);
    assert.ok(trackPoint(s.frames, 'head').distance.max.metres < 0.001);
    for (const point of ['armL', 'armR', 'palmL', 'palmR']) {
      const [x, y, z] = v3Sub(points(s, 1)[point], points(s, 0)[point]);
      assert.ok(y > 0.065 && Math.hypot(x, z) < 0.001);
    }
  }
});

test('the trap stretch tilts first, then presses the opposite palm down and out', () => {
  const s = stillBody('trap-stretch', false);
  for (const [i, hand, sign] of [[1, 'R', 1], [3, 'L', -1]]) {
    const p = measure(s.sampleAt(s.poseTimes[i - 1].via[0].time)).points;
    const f = key(s, i), q = measure(f).points;
    assert.ok(sign * p.head[0] > 0.08);
    const [x, y] = v3Sub(q['palm' + hand], p['palm' + hand]);
    assert.ok(sign * x < -0.05 && y < -0.03);
    assert.ok(m3MulVec(f.fk.worldRot['hand' + hand], [0, 0, -1])[1] < -0.99);
  }
});
