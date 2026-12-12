import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BONE_NAMES } from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';
import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function worstJointGap(a, b) {
  let worst = 0;
  for (const bone of BONE_NAMES) worst = Math.max(worst, v3Dist(a.fk.worldPos[bone], b.fk.worldPos[bone]));
  return worst;
}

test('side step and balance wraps without the right foot snapping (review #3)', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'moves/desk-break/balance.json'), 'utf8'));
  const solved = solveMove(normalizeMove(data.moves.find((m) => m.id === 'side-step-and-hold')));

  // the two playback samples either side of the wrap show the same body
  const before = solved.sampleAt(solved.duration - 1e-6);
  const after = solved.sampleAt(solved.duration);
  assert.ok(worstJointGap(before, after) < 0.005, `wrap gap ${worstJointGap(before, after)}`);

  // and the step into the wrap is no bigger than ordinary motion inside the loop
  const fr = solved.frames;
  let inner = 0;
  for (let i = 1; i < fr.length - 1; i++) inner = Math.max(inner, worstJointGap(fr[i], fr[i - 1]));
  assert.ok(worstJointGap(fr[fr.length - 1], fr[fr.length - 2]) <= inner * 1.5 + 1e-6);

  assert.equal(checkSolvedMove(solved).warnings.filter((w) => w.code.startsWith('loop-seam')).length, 0);
});

test('the checker flags a world-space jump at the loop wrap that local angles miss', () => {
  const solved = solveMove(normalizeMove({ poses: [{ leg: [0, 0, 9] }, { leg: [0, 0, 9] }] }));
  const shifted = solved.frames[solved.frames.length - 1];
  const moved = { ...shifted, fk: { ...shifted.fk, worldPos: { ...shifted.fk.worldPos, footR: [shifted.fk.worldPos.footR[0] + 0.2, shifted.fk.worldPos.footR[1], shifted.fk.worldPos.footR[2]] } } };
  const report = checkSolvedMove({ ...solved, frames: [...solved.frames.slice(0, -1), moved] });
  assert.ok(report.warnings.some((w) => w.code === 'loop-seam-world' && w.bone === 'footR'), JSON.stringify(report.warnings));
});
