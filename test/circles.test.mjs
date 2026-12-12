import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, playbackFrames, trackFeet, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const sides = ['L', 'R'];

function steady(frames, names) {
  for (const point of names) {
    assert.ok(trackPoint(frames, point).distance.max.metres < 0.001, point + ' moves');
  }
}

// a diagonal swing can have the same width and height as a circle.
// measure the area enclosed by the path as well as its two diameters.
function orbit(path, x, y, width, height) {
  const size = i => Math.max(...path.map(p => p[i])) - Math.min(...path.map(p => p[i]));
  assert.ok(size(x) > width && size(y) > height, 'circle too small');
  const area = path.reduce((sum, p, i) => {
    const q = path[(i + 1) % path.length];
    return sum + (p[x] * q[y] - p[y] * q[x]) / 2;
  }, 0);
  assert.ok(Math.abs(area) > 0.65 * size(x) * size(y), 'path folds back on itself');
  return Math.sign(area);
}

for (const id of ['torso-circles', 'chair-torso-circles']) {
  test(id + ' draws a full circle while the palms stay on the hips or knees', () => {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined);
    const frames = playbackFrames(s);
    steady(frames, ['hips', 'heelL', 'heelR', 'toeL', 'toeR', 'palmL', 'palmR']);
    orbit(frames.map(f => measure(f).points.head), 0, 2, 0.26, 0.25);
    for (const side of sides) {
      const touch = trackPoint(frames, 'palm' + side, s.move.seated ? 'knee' + side : 'hips');
      if (s.move.seated) {
        assert.ok(touch.y.min.metres > 0.07 && touch.distance.max.metres < 0.10);
      } else {
        assert.ok(touch.y.min.metres > 0.03 && touch.distance.max.metres < 0.18);
        assert.ok(Math.abs(touch.x.min.metres) > 0.16);
      }
    }
  });
}

test('the ankle circles in both directions before the support changes feet', () => {
  const s = solve('chair-ankle-circles');
  const frames = playbackFrames(s);
  for (const [first, side, other] of [[1, 'L', 'R'], [7, 'R', 'L']]) {
    const directions = [0, 2].map(step => {
      const start = s.poseTimes[first + step].time, end = s.poseTimes[first + step + 2].time;
      const lap = frames.filter(f => f.time >= start && f.time <= end);
      steady(lap, ['foot' + side, 'knee' + side, 'heel' + other, 'toe' + other]);
      const points = lap.map(f => measure(f).points);
      for (const p of points) {
        assert.ok(p['toe' + side][1] > 0.06);
        assert.ok(Math.abs(p['heel' + other][1]) < 0.001);
      }
      return orbit(points.map(p => p['toe' + side]), 0, 1, 0.13, 0.12);
    });
    assert.equal(directions[0], -directions[1]);
  }
  const { footL, footR, offFloor } = trackFeet(frames);
  assert.equal(offFloor, 0);
  assert.ok(footL.maxSlide.travel < 0.01 && footR.maxSlide.travel < 0.01);
});

test('wrist circles turn loose fists or open hands without waving the forearms', () => {
  for (const id of ['wrist-circles', 'chair-wrist-circles']) {
    const s = solve(id);
    assert.equal(s.move.view, 'hands');
    const frames = playbackFrames(s);
    steady(frames, ['elbowL', 'elbowR', 'handL', 'handR']);
    const path = frames.map(f => measure(f).points);
    for (const side of sides) {
      const hand = path.map(p => v3Dist(p['middle' + side], p['hand' + side]));
      if (s.move.seated) assert.ok(Math.min(...hand) > 0.14);
      else assert.ok(Math.max(...hand) < 0.10);
      orbit(path.map(p => p['index' + side]), 0, 1, 0.06, 0.06);
    }
  }
});

test('both elbows circle while the fingertips stay close to the shoulders', () => {
  const s = solve('elbow-circles');
  assert.equal(s.armCorrection, undefined);
  const frames = playbackFrames(s);
  steady(frames, ['armL', 'armR', 'hips']);
  const path = frames.map(f => measure(f).points);
  for (const side of sides) {
    for (const p of path) {
      assert.ok(v3Dist(p['middle' + side], p['arm' + side]) < 0.08);
    }
    orbit(path.map(p => p['elbow' + side]), 0, 1, 0.22, 0.22);
  }
});

test('rolling forearms turn opposite one another in two beats', () => {
  const id = 'dance-rolling-hands';
  const s = solve(id);
  assert.equal(s.armCorrection, undefined);
  assert.ok(Math.abs(s.duration - 120 / byId(moves, id).bpm) < 1e-6);
  const frames = playbackFrames(s);
  steady(frames, ['armL', 'armR']);
  const path = frames.map(f => measure(f).points);
  for (const p of path) {
    const gap = v3Dist(p.palmL, p.palmR);
    assert.ok(gap > 0.24 && gap < 0.25);
    assert.ok(p.palmL[0] < -0.05 && p.palmR[0] > 0.05);
    assert.ok(p.palmL[2] > 0.22 && p.palmR[2] > 0.22);
  }
  for (const side of sides) {
    orbit(path.map(p => p['palm' + side]), 1, 2, 0.21, 0.21);
  }
});
