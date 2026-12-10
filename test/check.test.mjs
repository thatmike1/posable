import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeMove } from '../src/move.js';
import { solveMove } from '../src/solver.js';
import { checkSolvedMove } from '../src/check.js';

test('checker catches impossible joint hyperextension (ROM violation)', () => {
  const bad = normalizeMove({
    id: 'broken-elbow',
    name: 'Broken Elbow',
    beat: 1.0,
    poses: [
      {},
      { elbowL: [75, 0, 0] }, // Elbows bend negative X; +75 deg is impossible backward hyperextension
    ],
  });
  const report = checkSolvedMove(solveMove(bad));
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((e) => e.code === 'joint-limit' && e.bone === 'elbowL'));
});

test('checker catches unknown bone names in schema', () => {
  const bad = normalizeMove({
    id: 'bad-bone',
    name: 'Bad Bone',
    beat: 1.0,
    poses: [{ shoulderL: [0, 0, 45] }],
  });
  const report = checkSolvedMove(solveMove(bad));
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((e) => e.code === 'schema'));
});

test('checker catches planted contact lifting off the floor', () => {
  const bad = normalizeMove({
    id: 'lifting-planted-foot',
    name: 'Lifting Planted Foot',
    beat: 1.0,
    contacts: ['footL', 'footR'],
    poses: [
      { label: 'Stand' },
      // Lift body 0.35m while claiming footL stays planted
      { label: 'Jump while claiming planted', lift: 0.35 },
    ],
  });
  const report = checkSolvedMove(solveMove(bad));
  assert.equal(report.ok, false);
  assert.ok(
    report.errors.some((e) => e.code === 'contact-lift' || e.code === 'contact-slide'),
    `Expected contact error, got: ${JSON.stringify(report.errors)}`
  );
});

test('checker catches floor penetration when seated feet sink below floor', () => {
  const bad = normalizeMove({
    id: 'sinking-feet',
    name: 'Sinking Feet',
    seated: true,
    beat: 1.0,
    poses: [
      // Straight legs pointing straight down from seated height 0.45m -> feet sink ~40cm underground!
      { leg: [0, 0, 0], knee: [0, 0, 0] },
    ],
  });
  const report = checkSolvedMove(solveMove(bad));
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((e) => e.code === 'floor-penetration'));
});
