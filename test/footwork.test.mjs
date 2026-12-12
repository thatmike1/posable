import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFK, normalizeMove, solveMove } from 'posable';
import { measure, trackFeet } from 'posable/author';
import { loadMove } from '../cli/library.mjs';
import { m3FromEulerYZX, m3MulVec, v3Sub } from '../dist/esm/math.js';

const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' != ' + y);
const standing = (time, x, lift = 0) => ({ time, fk: evaluateFK({ rootOffset: [x, lift, 0] }) });

test('travel follows the floor in either direction and ignores the step in the air', () => {
  const feet = trackFeet([
    standing(0, 0), standing(0.1, 0.18), standing(0.25, 0), standing(0.3, 0.05, 0.13),
    standing(0.39, 0.55), standing(0.46, 0.4),
  ]);
  assert.equal(feet.offFloor, 1);
  assert.equal(feet.maxGap.metres, 0);
  for (const foot of [feet.footL, feet.footR]) {
    assert.equal(foot.contacts.length, 2);
    assert.deepEqual(foot.contacts.map(c => [c.start, c.end]), [[0, 0.25], [0.39, 0.46]]);
    close(foot.maxSlide.travel, 0.36);
    close(foot.contacts[1].travel, 0.15);
    close(foot.maxLift.metres, 0.13);
    assert.equal(foot.maxLift.time, 0.3);
  }
  assert.throws(() => trackFeet([]), /at least one/);
  assert.throws(() => trackFeet([standing(2, 0), standing(1, 0)]), /time order/);
});

test('raising the toes or turning around the heel edge adds no slide', () => {
  const frames = solveMove(normalizeMove(loadMove('toe-raise'))).frames;
  const foot = trackFeet(frames).footL;
  assert.equal(foot.contacts.length, 1);
  close(foot.maxSlide.travel, 0);
  const pivot = [];
  for (let time = 0; time <= 90; time += 5) {
    const f = standing(time, 0);
    const rot = m3FromEulerYZX(-24, time, 0);
    f.fk.worldRot.footL = rot;
    f.fk.worldPos.footL = v3Sub([0.09, 0, 0], m3MulVec(rot, [0, -0.08, -0.045]));
    pivot.push(f);
  }
  close(trackFeet(pivot).footL.maxSlide.travel, 0);
});

test('the gap is horizontal, outside only, and absent without support under either sole', () => {
  const f = standing(0.11, 0, 0.2);
  const flying = trackFeet([f]);
  assert.equal(flying.maxGap, null);
  assert.equal(flying.footL.maxSlide, null);
  f.fk.worldPos.footL[1] -= 0.2;
  const feet = trackFeet([f]);
  const centre = measure({ ...f, planted: [] }).points.balance;
  close(feet.maxGap.metres, f.fk.worldPos.footL[0] - 0.042 - centre[0]);
  assert.equal(feet.maxGap.time, 0.11);
  assert.equal(feet.offFloor, 0);
});
