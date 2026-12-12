import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BONE_NAMES,
  BONE_PARENTS,
  SEAT_HEIGHT,
  SEGMENT_LENGTHS,
  lowestContactY,
} from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';
import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';

test('solver keeps standing feet grounded, closes loops, and never stretches bones', () => {
  const move = normalizeMove({
    id: 'test-side-bend',
    name: 'Test Side Bend',
    beat: 1.0,
    contacts: ['footL', 'footR'],
    poses: [
      { label: 'Stand', leg: [0, 0, 8] },
      { label: 'Bend right', leg: [0, 0, 8], spine: [0, 0, 22], armL: [-165, 0, -10], hold: 0.6 },
    ],
  });

  const solved = solveMove(move);
  assert.ok(solved.frames.length >= 60);

  const footL0 = solved.frames[0].fk.worldPos.footL;
  const footR0 = solved.frames[0].fk.worldPos.footR;

  for (const frame of solved.frames) {
    // Fixed bone lengths
    for (const bone of BONE_NAMES) {
      const p = BONE_PARENTS[bone];
      if (!p) continue;
      const d = v3Dist(frame.fk.worldPos[p], frame.fk.worldPos[bone]);
      assert.ok(Math.abs(d - SEGMENT_LENGTHS[`${p}->${bone}`]) < 1e-6);
    }

    // Never sinks through floor
    assert.ok(lowestContactY(frame.fk) >= -0.005, `Sunk to ${lowestContactY(frame.fk)}`);

    // Declared planted feet stay pinned (no sliding)
    const driftL = Math.hypot(frame.fk.worldPos.footL[0] - footL0[0], frame.fk.worldPos.footL[2] - footL0[2]);
    const driftR = Math.hypot(frame.fk.worldPos.footR[0] - footR0[0], frame.fk.worldPos.footR[2] - footR0[2]);
    assert.ok(driftL < 0.02, `footL slid ${(driftL * 100).toFixed(1)}cm`);
    assert.ok(driftR < 0.02, `footR slid ${(driftR * 100).toFixed(1)}cm`);
  }
});

test('solver grounds seated moves at chair seat height', () => {
  const move = normalizeMove({
    id: 'test-seated',
    name: 'Test Seated',
    seated: true,
    beat: 1.0,
    poses: [
      { leg: [-90, 0, 4], knee: [90, 0, 0] },
      { leg: [-90, 0, 4], knee: [90, 0, 0], spine: [25, 0, 0] },
    ],
  });
  const solved = solveMove(move);
  const pelvisY = lowestContactY(solved.frames[0].fk, true);
  assert.ok(Math.abs(pelvisY - SEAT_HEIGHT) < 0.015, `Seated pelvis bottom ${pelvisY} vs ${SEAT_HEIGHT}`);
});
