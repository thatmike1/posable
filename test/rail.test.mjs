import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, playbackFrames, trackFeet } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { boneLowestY } from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const swings = ['front-leg-swing', 'standing-side-leg-swing', 'small-leg-circles'];
const lifts = ['side-leg-raise', 'back-leg-raise', 'standing-fire-hydrant', 'standing-hamstring-curl', 'standing-quad-stretch'];

test('the free leg clears the ground while the supporting foot and chair grip stay put', () => {
  for (const id of [...swings, ...lifts]) {
    const s = solve(id);
    const start = key(s, 0);
    const frames = playbackFrames(s, { substeps: 2 });
    const feet = trackFeet(frames);
    assert.ok((feet.footL.maxSlide?.travel ?? 0) < 0.01, id);
    assert.ok(feet.footL.maxLift.metres > 0.08 && feet.maxGap.metres < 0.03, id);
    assert.equal(feet.offFloor, 0, id);
    for (const frame of frames) {
      const { points: p } = measure(frame);
      for (const part of ['toeR', 'heelR', 'palmR']) {
        assert.ok(v3Dist(start[part], p[part]) < 0.001, id + ' moves ' + part);
      }
      if (swings.includes(id)) {
        assert.ok(boneLowestY(frame.fk, 'footL') > 0.02, id);
        assert.ok(v3Dist(start.head, p.head) < 0.001, id);
      }
    }
  }
});

test('swings travel in different planes and the side swing crosses in front', () => {
  const front = solve(swings[0]), side = solve(swings[1]);
  const a = key(front, 0), b = key(front, 1);
  assert.ok(a.footL[2] - b.footL[2] > 0.75);
  assert.ok(Math.abs(a.footL[0] - b.footL[0]) < 0.04);
  const c = key(side, 0), d = key(side, 1);
  assert.ok(c.footL[0] - d.footL[0] > 0.6);
  assert.ok(d.footL[0] < d.footR[0] - 0.07 && d.footL[2] > d.footR[2] + 0.14);
});

test('the ankle traces a small circle with the leg nearly straight', () => {
  const s = solve('small-leg-circles');
  const points = s.poseTimes.map((_, i) => key(s, i).footL);
  const center = points[0].map((_, i) => points.reduce((sum, p) => sum + p[i], 0) / points.length);
  for (const f of s.frames) {
    const p = measure(f).points;
    const radius = v3Dist(p.footL, center);
    assert.ok(radius > 0.12 && radius < 0.16);
    assert.ok(v3Dist(p.legL, p.footL) > 0.81);
  }
  assert.ok(key(s, 0).footL[2] - key(s, 4).footL[2] > 0.24);
  assert.ok(key(s, 2).footL[0] - key(s, 6).footL[0] > 0.27);
});

test('the raises settle into a hold and distinguish straight and bent knees', () => {
  for (const id of lifts) {
    const s = solve(id), p = key(s, 1);
    const ankle = Array.from({ length: 33 }, (_, i) =>
      measure(s.sampleAt(s.poseTimes[1].time * i / 32)).points.footL);
    const steps = ankle.slice(1).map((a, i) => v3Dist(a, ankle[i]));
    const average = steps.reduce((sum, d) => sum + d, 0) / steps.length;
    assert.ok(Math.max(...steps) < 2.2 * average, id + ' rushes the lift');
    assert.ok(steps.at(-1) < average, id + ' hits the hold');
    assert.ok(Math.abs(key(s, 0).heelL[1]) < 0.001, id);
    if (id === 'side-leg-raise' || id === 'back-leg-raise') assert.ok(v3Dist(p.legL, p.footL) > 0.81);
    if (id === 'side-leg-raise') assert.ok(p.footL[0] - p.hips[0] > 0.5 && p.toeL[2] > p.heelL[2] + 0.19);
    if (id === 'back-leg-raise') assert.ok(p.footL[2] < p.hips[2] - 0.35);
    if (id === 'standing-fire-hydrant') assert.ok(p.kneeL[0] - p.legL[0] > 0.29 && p.footL[2] < p.kneeL[2] - 0.36);
  }
});

test('the quad stretch holds the ankle while the curl leaves both hands on the rail', () => {
  const s = solve('standing-quad-stretch');
  const { time, holdEnd } = s.poseTimes[1];
  assert.ok(holdEnd - time >= 1.99);
  for (const f of s.frames.filter(f => time <= f.time && f.time <= holdEnd)) {
    const p = measure(f).points;
    assert.ok(v3Dist(p.palmL, p.footL) < 0.06);
    assert.ok(p.heelL[1] > p.hips[1] - 0.07);
  }
  const curl = solve('standing-hamstring-curl');
  const p = key(curl, 1);
  assert.ok(p.heelL[1] > 0.73 && Math.abs(p.legL[2] - p.kneeL[2]) < 0.02);
  assert.ok(v3Dist(p.palmL, key(curl, 0).palmL) < 0.001);
});
