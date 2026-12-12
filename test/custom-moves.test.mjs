import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';
import { getWorldContactPoints } from '../dist/esm/figure.js';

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
