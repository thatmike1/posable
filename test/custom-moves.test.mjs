import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeMove } from '../src/move.js';
import { solveMove } from '../src/solver.js';
import { checkSolvedMove } from '../src/check.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CUSTOM_DIR = path.join(ROOT, 'moves', 'custom');

test('all authored custom stretching moves pass checker with zero errors and zero warnings', () => {
  const files = fs.readdirSync(CUSTOM_DIR).filter((f) => f.endsWith('.json')).sort();
  assert.deepEqual(files, ['bird-dog.json', 'glute-bridge.json', 'standing-side-stretch.json']);

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(CUSTOM_DIR, file), 'utf8'));
    const report = checkSolvedMove(solveMove(normalizeMove(raw)));
    assert.equal(report.ok, true, `${file} failed: ${JSON.stringify(report.errors)}`);
    assert.equal(report.errors.length, 0, `${file} errors: ${JSON.stringify(report.errors)}`);
    assert.equal(report.warnings.length, 0, `${file} warnings: ${JSON.stringify(report.warnings)}`);
    assert.equal(report.metrics.maxBoneStretchCm, 0);
  }
});
