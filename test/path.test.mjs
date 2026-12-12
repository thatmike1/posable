import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSolvedMove, normalizeMove, solveMove } from 'posable';
import { m3FromEulerYZX } from '../dist/esm/math.js';

test('equivalent rotations and exact limits are checked in the joint’s own range', () => {
  const solved = solveMove(normalizeMove({ poses: [{}] }));
  // isolate the rotation check from arm clearance and automatic foot planting.
  const range = (bone, ...degrees) => {
    const rot = m3FromEulerYZX(...degrees);
    const frames = solved.frames.map(f => ({
      ...f, fk: { ...f.fk, localRot: { ...f.fk.localRot, [bone]: rot } },
    }));
    const r = checkSolvedMove({ ...solved, frames });
    return [...r.errors, ...r.warnings].filter(d => d.code === 'joint-limit' && d.bone === bone);
  };
  assert.deepEqual(range('armL', -183, 15, 0), []);
  assert.deepEqual(range('armR', 177, -15, 0), []);
  assert.deepEqual(range('legL', 55, 75, 0), []);
  assert.deepEqual(range('armL', 0, 0, 180), []);
  assert.deepEqual(range('legR', -130, -40, -90), []);
  assert.deepEqual(range('footR', 30, 45, 0), []);
  assert.equal(range('armL', -189, 0, 0)[0].value, -189);
  assert.equal(range('footR', 30, 46, 0)[0].value, -46);
  assert.equal(range('legR', 55, -78, 0)[0].axis, 'y');
  assert.equal(range('legL', 0, 75.01, 0)[0].value, 75.01);
  assert.equal(range('legR', -130, -40, -89.9).length, 0);
});

test('a fifteen-degree excess is an error, a smaller excess is a warning', () => {
  for (const [degrees, severity] of [[89.98, 'warnings'], [90, 'errors']]) {
    const solved = solveMove(normalizeMove({ contacts: [], poses: [{ leg: [0, degrees, 0] }] }));
    const items = checkSolvedMove(solved)[severity].filter(d => d.code === 'joint-limit');
    assert.deepEqual(items.map(i => [i.bone, i.axis]), [['legL', 'y'], ['legR', 'y']]);
  }
});

test('a joint can travel fast without suddenly reversing direction', () => {
  for (const fps of [15, 30, 60]) {
    const solved = solveMove(normalizeMove({ beat: 1, loop: false, contacts: [], poses: [{}, {}] }), { fps });
    const translated = shift => solved.frames.map(f => {
      const worldPos = Object.fromEntries(Object.entries(f.fk.worldPos).map(([k, [x, y, z]]) =>
        [k, [x + shift(f.time), y, z]]));
      return { ...f, fk: { ...f.fk, worldPos } };
    });
    const fast = checkSolvedMove({ ...solved, frames: translated(t => t * 5) });
    assert.equal(fast.metrics.maxVelocityChange, 0);
    assert.ok(!fast.warnings.some(w => w.code === 'path-jump'));
    const pop = checkSolvedMove({ ...solved, frames: translated(t => t < 0.5 ? 0 : 0.3) });
    assert.ok(pop.warnings.some(w => w.code === 'path-jump' && w.speedChange >= 4.5));
    assert.equal(pop.metrics.maxStepCm, 30);
    assert.equal(pop.metrics.maxStepJumpDeg, 0);
  }
});

test('a sudden reversal is visible across an otherwise closed loop', () => {
  const m = normalizeMove({ loop: true, linear: true, beat: 0.3, contacts: [],
    poses: [{ pos: [0, 0, 0] }, { pos: [0.6, 0, 0] }, { pos: [0.85, 0, 0] },
      { pos: [0.85, 0, 0] }, { pos: [0.6, 0, 0] }] });
  const result = checkSolvedMove(solveMove(m));
  assert.equal(result.metrics.loopSeamCm, 0);
  assert.ok(result.warnings.some(w => w.code === 'path-jump' && w.time === 0));
});
