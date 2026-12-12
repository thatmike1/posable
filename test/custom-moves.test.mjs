import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';
import { getWorldContactPoints } from '../dist/esm/figure.js';
import { quatAngleDeg, v3Dist } from '../dist/esm/math.js';
import { curlChange } from '../dist/esm/hands.js';
import { byId, loadLibrary } from '../cli/library.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CUSTOM_DIR = path.join(ROOT, 'moves', 'custom');

test('all authored custom stretching moves pass checker with zero errors and zero warnings', () => {
  const files = fs.readdirSync(CUSTOM_DIR).filter((f) => f.endsWith('.json')).sort();
  for (const expected of ['bird-dog.json', 'glute-bridge.json', 'standing-side-stretch.json']) {
    assert.ok(files.includes(expected), `missing ${expected}`);
  }

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(CUSTOM_DIR, file), 'utf8'));
    const report = checkSolvedMove(solveMove(normalizeMove(raw)));
    assert.equal(report.ok, true, `${file} failed: ${JSON.stringify(report.errors)}`);
    assert.equal(report.errors.length, 0, `${file} errors: ${JSON.stringify(report.errors)}`);
    assert.equal(report.warnings.length, 0, `${file} warnings: ${JSON.stringify(report.warnings)}`);
    assert.equal(report.metrics.maxBoneStretchCm, 0);
  }
});

test('glute bridge keeps the heels and toes on the mat throughout the move', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(CUSTOM_DIR, 'glute-bridge.json'), 'utf8'));
  const { frames } = solveMove(normalizeMove(raw));
  const feet = ['footL', 'footR'];

  for (const frame of frames) {
    const points = getWorldContactPoints(frame.fk, feet);
    for (const { bone, index, pos } of points) {
      // the first four contact points are the heel and toe corners of the sole
      if (index >= 4) continue;
      assert.ok(Math.abs(pos[1]) < 0.015, `${bone} sole corner ${index} at ${frame.time}s is ${pos[1]}m from the mat`);
    }
  }
});

function assertRepeats(s, timing) {
  for (const [side, [from, to]] of (timing.rep ?? [[0, s.poseTimes.length]]).entries()) {
    const key = `${s.move.id} poses ${from} to ${to}`;
    const first = s.poseTimes[from].time;
    assert.equal(s.timeAt({ ...timing, side }, 0), first, key);
    const start = s.sampleAt(first);
    // sampling at duration wraps to the first frame and would hide a bad return.
    const end = to === s.poseTimes.length ? s.frames.at(-1) : s.sampleAt(s.poseTimes[to].time);
    for (const [bone, p] of Object.entries(start.fk.worldPos)) {
      assert.ok(v3Dist(p, end.fk.worldPos[bone]) < 0.001, key + ' position ' + bone);
      assert.ok(quatAngleDeg(start.quats[bone], end.quats[bone]) < 0.05, key + ' angle ' + bone);
      const change = (start.focusWeights[bone] ?? 0) - (end.focusWeights[bone] ?? 0);
      assert.ok(Math.abs(change) < 0.01, key + ' highlight ' + bone);
    }
    for (const hand of ['L', 'R']) {
      assert.equal(!!start.fingers?.[hand], !!end.fingers?.[hand], key + ' hand detail ' + hand);
      assert.ok(curlChange(start.fingers, end.fingers, hand) < 1e-8, key + ' fingers ' + hand);
    }
  }
}

test('all twelve repeat ranges in the original stretching timer end where they started', () => {
  // the timer indexes these poses directly. a new in-between pose belongs in via.
  const { moves } = loadLibrary();
  for (const [id, rep] of Object.entries({
    'squat-w-to-y': [[0, 4]],
    'small-hops': [[0, 4]],
    'pelvic-tilt-lying': [[0, 2]],
    'knee-rolls': [[0, 2], [2, 4]],
    'glute-bridge': [[0, 2]],
    'bird-dog': [[0, 3], [3, 6]],
    'standing-back-extension': [[0, 2]],
    'couch-figure-four': [[0, 3], [4, 7]],
    'couch-hip-rotations': [[0, 4]],
  })) assertRepeats(solveMove(normalizeMove(byId(moves, id))), { rep });
});

test('all six optional stretching figures run through their side ranges and loop back to the same body', () => {
  const extra = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples/stretching.json')));
  assert.equal(Object.keys(extra).length, 6);
  for (const [id, timing] of Object.entries(extra)) {
    const raw = JSON.parse(fs.readFileSync(path.join(CUSTOM_DIR, timing.move + '.json')));
    const s = solveMove(normalizeMove(raw));
    assert.equal(s.move.id, id);
    assertRepeats(s, timing);
  }
});

test('the shake-out travels through the wrists with both feet still', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(CUSTOM_DIR, 'shake-out.json')));
  const { frames, duration } = solveMove(normalizeMove(raw));
  assert.ok(Math.abs(5 * duration - 15) < 1e-8);
  const range = (bone, axis) => {
    const positions = frames.map(({ fk }) => fk.worldPos[bone][axis]);
    return Math.max(...positions) - Math.min(...positions);
  };
  for (const side of ['L', 'R']) {
    assert.ok(range('hand' + side, 2) > 2 * range('elbow' + side, 2));
    for (const i of [0, 1, 2]) assert.ok(range('foot' + side, i) < 0.001);
  }
});
