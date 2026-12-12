import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

test('six side-lying movements leave the pelvis and lower palm on the mat', () => {
  for (const id of ['clam-shell', 'side-lying-leg-lift', 'side-leg-swing', 'side-lying-inner-thigh',
    'side-lying-quad-stretch', 'open-book']) {
    const s = solve(id);
    const start = key(s, 0);
    for (const frame of s.frames) {
      const { points, lowestY } = measure(frame);
      assert.ok(Math.abs(lowestY.hips) < 0.002, id);
      assert.ok(Math.abs(lowestY.handL) < 0.002, id);
      assert.ok(v3Dist(points.hips, start.hips) < 0.001, id);
      assert.ok(v3Dist(points.palmL, start.palmL) < 0.001, id);
    }
  }
});

test('the clamshell opens the knee without separating the shoes', () => {
  const s = solve('clam-shell');
  const start = key(s, 0), end = key(s, 1);
  assert.ok(end.kneeR[1] - start.kneeR[1] > 0.24);
  for (const frame of s.frames) {
    const { points } = measure(frame);
    for (const part of ['toe', 'heel']) {
      const a = points[part + 'L'], b = points[part + 'R'];
      assert.ok(v3Dist(a, b) < 0.098);
      assert.ok(v3Dist(b, start[part + 'R']) < 0.002);
    }
  }
});

test('the swing stays low, the lift goes up and the inner thigh works underneath', () => {
  const swing = solve('side-leg-swing'), lift = solve('side-lying-leg-lift');
  assert.ok(key(swing, 0).footR[2] - key(swing, 1).footR[2] > 0.8);
  assert.ok(key(lift, 1).footR[1] - key(lift, 0).footR[1] > 0.5);
  const height = key(swing, 0).footR[1];
  for (const frame of swing.frames) {
    assert.ok(Math.abs(measure(frame).points.footR[1] - height) < 0.002);
  }
  const inner = solve('side-lying-inner-thigh');
  assert.ok(key(inner, 1).footL[1] - key(inner, 0).footL[1] > 0.19);
  for (const frame of inner.frames) assert.ok(Math.abs(measure(frame).lowestY.footR) < 0.002);
});

test('the quad stretch reaches the ankle and the book opens without moving the knees', () => {
  const hold = key(solve('side-lying-quad-stretch'), 1);
  assert.ok(v3Dist(hold.palmR, hold.footR) < 0.085);
  assert.ok(v3Dist(hold.kneeL, hold.kneeR) < 0.14);
  const book = solve('open-book');
  const start = key(book, 0), end = key(book, 1);
  assert.ok(start.palmR[2] - end.palmR[2] > 1.15);
  assert.ok(Math.abs(measure(book.sampleAt(book.poseTimes[1].time)).lowestY.handR) < 0.002);
  for (const frame of book.frames) {
    const { points } = measure(frame);
    for (const knee of ['kneeL', 'kneeR']) assert.ok(v3Dist(start[knee], points[knee]) < 0.001);
  }
});
