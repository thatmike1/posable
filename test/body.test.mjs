import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';
import { evaluateFK } from '../dist/esm/figure.js';
import { armPenetration } from '../dist/esm/body.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readMove = (file, id) => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  return id ? data.moves.find((m) => m.id === id) : data;
};

// ear to shoulder with the same-side hand over the head: interpolated raw, the forearm goes
// through the head on its way to the far side
const HAND_OVER_HEAD = { neck: [0, 0, -32], armL: [0, 90, 170], elbowL: [-90, 0, 0] };

test('the raw hand-over-head pose puts the forearm inside the head', () => {
  const hit = armPenetration(evaluateFK({ rotDeg: HAND_OVER_HEAD }), 'L');
  assert.ok(hit && hit.against === 'head' && hit.depth > 0.04, JSON.stringify(hit));
});

test('the solver keeps free arms out of the head, torso and legs', () => {
  for (const [file, id] of [
    ['moves/custom/neck-side-stretch-hand.json'],
    ['moves/custom/single-knee-hug-behind-knee.json'],
    ['moves/desk-break/back-spine.json', 'seated-spinal-twist'],
    ['moves/desk-break/floor-lying.json', 'knee-to-chest-single'],
  ]) {
    const solved = solveMove(normalizeMove(readMove(file, id)));
    for (const frame of solved.frames) {
      for (const side of ['L', 'R']) {
        const hit = armPenetration(frame.fk, side);
        assert.ok(!hit || hit.depth < 0.02, `${id || file} t=${frame.time.toFixed(2)} arm${side} ${hit && hit.part} ${hit && (hit.depth * 100).toFixed(1)} cm into ${hit && hit.against}`);
      }
    }
  }
});

test('the checker flags an arm left inside the body', () => {
  const solved = solveMove(normalizeMove({ id: 'stand', beat: 1, poses: [{}, {}] }));
  const fk = evaluateFK({ rotDeg: HAND_OVER_HEAD });
  for (const frame of solved.frames) frame.fk = fk;
  const report = checkSolvedMove(solved);
  assert.ok(report.warnings.some((w) => w.code === 'self-collision' && w.bone === 'armL' && /head/.test(w.message)), JSON.stringify(report.warnings));
});

test('the checker flags knees floating on all fours, which grounding alone hides', () => {
  // the imported Desk Break cat pose: hands touch the floor, knees float 12 cm, nothing declared
  const floating = {
    id: 'cat-floating', view: 'floor', beat: 1, loop: true,
    poses: [
      { hips: [58, 0, 0], leg: [-58, 0, 0], knee: [90, 0, 0], arm: [-88, 0, 0], foot: [80, 0, 0], spine: [32, 0, 0], neck: [35, 0, 0], hold: 1 },
      { hips: [58, 0, 0], leg: [-58, 0, 0], knee: [90, 0, 0], arm: [-88, 0, 0], foot: [80, 0, 0], spine: [32, 0, 0], neck: [35, 0, 0], hold: 1 },
    ],
  };
  const report = checkSolvedMove(solveMove(normalizeMove(floating)));
  assert.ok(report.warnings.some((w) => w.code === 'contact-hover' && w.bone === 'kneeL'), JSON.stringify(report.warnings));

  for (const [file, id] of [['moves/desk-break/floor-lying.json', 'cat-cow'], ['moves/desk-break/yoga.json', 'yoga-cat-cow'], ['moves/custom/glute-bridge.json'], ['moves/custom/bird-dog.json']]) {
    const fixed = checkSolvedMove(solveMove(normalizeMove(readMove(file, id))));
    assert.equal(fixed.ok, true, JSON.stringify(fixed.errors));
    assert.deepEqual(fixed.warnings, [], `${id || file}`);
  }
});

test('a knee lifting off the floor does not drag the body along', () => {
  // bird dog: one knee stays down while the other leg extends; the planted knee must not slide
  const solved = solveMove(normalizeMove(readMove('moves/custom/bird-dog.json')));
  const xs = solved.frames.filter((f) => f.declaredContacts.includes('kneeL')).map((f) => f.fk.worldPos.kneeL[2]);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 0.01, `kneeL slides ${((Math.max(...xs) - Math.min(...xs)) * 100).toFixed(1)} cm`);
});
