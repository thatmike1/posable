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

test('the 435 imported moves pass the checker without warnings at 15 and 30 Hz', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(DB_DIR, 'catalog.json'), 'utf8'));
  assert.equal(catalog.totalMoves, 435);
  assert.equal(catalog.attribution.license, 'MIT');

  let count = 0;
  const problems = [];

  for (const cat of catalog.categories) {
    const data = JSON.parse(fs.readFileSync(path.join(DB_DIR, cat.file), 'utf8'));
    for (const rawMove of data.moves) {
      count++;
      const move = normalizeMove(rawMove);
      assert.equal(move.schemaErrors.length, 0, `Schema error in ${rawMove.id}: ${move.schemaErrors}`);

      for (const fps of [15, 30]) {
        const solved = solveMove(move, { fps });
        const label = rawMove.id + ' at ' + fps + ' Hz';
        for (const frame of solved.frames) {
          for (const p of Object.values(frame.fk.worldPos)) {
            assert.ok(p.every(Number.isFinite), label);
          }
        }

        const report = checkSolvedMove(solved);
        assert.equal(report.metrics.maxBoneStretchCm, 0, label);
        for (const issue of [...report.errors, ...report.warnings]) {
          problems.push(label + ' [' + issue.code + '] ' + issue.message);
        }
      }
    }
  }

  assert.equal(count, 435);
  assert.deepEqual(problems, []);
});

test('the offline index agrees with the exercises after applying local overrides', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(DB_DIR, 'catalog.json'), 'utf8'));
  const entries = [];
  for (const { id, file, name, count } of catalog.categories) {
    const data = JSON.parse(fs.readFileSync(path.join(DB_DIR, file), 'utf8'));
    assert.deepEqual(data.category, { id, name });
    assert.equal(data.moves.length, count, id);
    for (const m of data.moves) {
      assert.equal(m.category, id, m.id);
      entries.push({
        id: m.id, name: m.name, category: id, file, view: m.view || 'full',
        seated: !!m.seated, poseCount: m.poses.length,
      });
    }
  }
  assert.equal(new Set(entries.map(e => e.id)).size, catalog.totalMoves);
  assert.deepEqual(catalog.moves, entries);
});
