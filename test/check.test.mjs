import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';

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

test('a contact typo at either level names the field, index and bad value', () => {
  for (const [move, path] of [
    [{ contacts: ['footl'], poses: [{}] }, 'move.contacts[0]'],
    [{ poses: [{}, { contacts: ['footR', 'FootL'] }] }, 'pose[1]: contacts[1]'],
  ]) {
    const report = checkSolvedMove(solveMove(normalizeMove(move)));
    assert.equal(report.ok, false);
    assert.ok(report.errors.some((e) => e.code === 'schema' && e.message.includes(path) && /footl/i.test(e.message)));
  }
});

test('allow only root motion and bounded neck and shoulder offsets, including nested bones', () => {
  for (const [key, val] of [
    ['elbowL.pos', [0, -0.25, 0]], ['knee.pos', [0, 0, 0]], ['handR.pos', [0.01, 0, 0]],
    ['arm.pos', [0.05, 0.05, 0]], ['armR.pos', [0, 0, -0.071]], ['neck.pos', [0, 0.046, 0]],
  ]) {
    for (const pose of [{ [key]: val }, { bones: { [key]: val } }]) {
      const bad = normalizeMove({ poses: [{}, pose] });
      const report = checkSolvedMove(solveMove(bad));
      assert.ok(report.errors.some((e) => e.code === 'schema' && e.message.includes('pose[1]') && e.message.includes(key)));
      assert.deepEqual(bad.poses[1].posOffsets, {}, key);
    }
  }
  const ok = normalizeMove({ poses: [
    { pos: [0.1, 0, 0], 'arm.pos': [0.01, 0.04, 0.02] },
    { bones: { 'hips.pos': [0.1, 0, 0], 'neck.pos': [0, 0, 0.04], 'armR.pos': [0.02, 0, 0] } },
  ] });
  assert.deepEqual(ok.schemaErrors, []);
  assert.deepEqual(ok.poses[0].posOffsets.armR, [-0.01, 0.04, 0.02]);
  const solved = solveMove(ok);
  assert.equal(checkSolvedMove(solved).metrics.maxBoneStretchCm, 0);
  solved.frames[0].fk.worldPos.armR[1] += 0.2;
  assert.ok(checkSolvedMove(solved).errors.some((e) => e.code === 'bone-stretch'));
});

test('bad durations, poses and camera choices give actionable diagnostics', () => {
  const move = normalizeMove({
    beat: -1, view: 'sideways', definingPose: 8, loop: 'false',
    poses: [
      { hold: -0.4, lift: Infinity, neck: [1, , 0], bones: [] },
      { arm: [0, 0, 0], bones: { elbow: [0, 0, 0] } },
      null,
    ],
  });
  for (const key of ['beat', 'view', 'definingPose', 'loop', 'hold', 'lift', 'neck', 'bones', 'arm', 'pose[2]']) {
    assert.ok(move.schemaErrors.some((s) => s.includes(key)), key);
  }
  assert.equal(checkSolvedMove(solveMove(move)).ok, false);
});

test('jump detection scales the frame interval at different bake rates', () => {
  for (const fps of [10, 30, 60]) {
    for (const turn of [120, 170]) {
      const move = normalizeMove({ loop: false, contacts: [], beat: 0.1, linear: true, poses: [{}, { hips: [0, turn, 0] }] });
      const report = checkSolvedMove(solveMove(move, { fps }));
      assert.equal(report.warnings.some((w) => w.code === 'sudden-jump'), turn === 170, turn + ' at ' + fps);
    }
  }
});

test('declaring hips measures the floor or seat without forcing the legs through it', () => {
  const solve = (pose, opts = {}) => solveMove(normalizeMove({ contacts: ['hips'], poses: [pose], ...opts }));
  const arms = { arm: [-90, 0, 0] };
  const raised = solve({ ...arms, leg: [-80, 60, 30], knee: [145, 0, 0] });
  const result = checkSolvedMove(raised);
  assert.ok(result.errors.some((e) => e.code === 'contact-lift' && e.bone === 'hips' && e.liftCm > 20));
  assert.ok(!raised.frames[0].planted.includes('hips'));
  const longSit = solve({ ...arms, leg: [-94, 0, 0] });
  assert.equal(checkSolvedMove(longSit).ok, true);
  assert.ok(longSit.frames[0].planted.includes('hips'));

  const seat = { ...arms, leg: [-87.26, 0, 4], knee: [87.26, 0, 0] };
  const onChair = solve(seat, { seated: true });
  assert.equal(checkSolvedMove(onChair).ok, true);
  assert.ok(onChair.frames[0].planted.includes('hips'));
  const offChair = solve({ ...seat, pos: [0.4, 0, 0] }, { seated: true });
  assert.ok(checkSolvedMove(offChair).errors.some((e) => e.code === 'support-miss' && e.bone === 'hips'));
  const above = solve({ ...seat, lift: 0.1 }, { support: 'couch' });
  assert.ok(checkSolvedMove(above).errors.some((e) => e.code === 'contact-lift' && e.bone === 'hips' && e.liftCm === 10));
});
