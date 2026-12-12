import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_DIR = path.join(ROOT, 'moves', 'desk-break');

test('all 435 imported Desk Break moves normalize, solve with zero NaN and zero bone stretch', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(DB_DIR, 'catalog.json'), 'utf8'));
  assert.equal(catalog.totalMoves, 435);
  assert.equal(catalog.attribution.license, 'MIT');

  let count = 0;
  let cleanChecks = 0;
  let stretchFailures = 0;
  let nanFailures = 0;

  for (const cat of catalog.categories) {
    const data = JSON.parse(fs.readFileSync(path.join(DB_DIR, cat.file), 'utf8'));
    for (const rawMove of data.moves) {
      count++;
      const move = normalizeMove(rawMove);
      assert.equal(move.schemaErrors.length, 0, `Schema error in ${rawMove.id}: ${move.schemaErrors}`);

      const solved = solveMove(move, { fps: 15 });
      for (const frame of solved.frames) {
        for (const p of Object.values(frame.fk.worldPos)) {
          if (Number.isNaN(p[0]) || Number.isNaN(p[1]) || Number.isNaN(p[2])) {
            nanFailures++;
          }
        }
      }

      const report = checkSolvedMove(solved);
      if (report.metrics.maxBoneStretchCm > 0.2) stretchFailures++;
      if (report.ok) cleanChecks++;
    }
  }

  assert.equal(count, 435);
  assert.equal(nanFailures, 0, 'Expected zero NaN coordinates across all 435 Desk Break moves');
  assert.equal(stretchFailures, 0, 'Expected zero bone stretch across all 435 Desk Break moves');
  console.log(`Desk Break corpus: ${count}/435 solved cleanly (0 NaN, 0 bone stretch); ${cleanChecks}/435 pass strict anatomical checker without errors.`);
});
