import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSolvedMove, evaluateFK, expandPose, normalizeMove, solveMove } from 'posable';
import { aimPalm, measure, pointOn } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3FromEulerYZX, m3MulVec, quatFromM3, v3Dist } from '../dist/esm/math.js';

const base = { leg: [0, 0, 3] };
const solve = pose => solveMove(normalizeMove({ contacts: [], poses: [pose] }));
const pose = solve(base).frames[0];
const close = (u, v) => assert.ok(v3Dist(u, v) < 1e-7, u + ' != ' + v);
const down = { end: 'handL', target: [0.24, 1.05, 0.36], palmNormal: [0, -1, 0], fingerDirection: [0, 0, 1] };

test('place each palm on the waist without forcing the wrist to do all the twisting', () => {
  const snapshot = structuredClone(pose.fk);
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    const end = 'hand' + side;
    const target = pointOn(pose.fk, 'hips', [sign * 0.168, 0.041, 0.018]);
    const goal = {
      end, target, palmNormal: [-sign, 0, 0], fingerDirection: [0, -0.8, 0.6],
      bendToward: pointOn(pose.fk, 'hips', [sign * 0.41, 0.2, -0.08]),
    };
    const reach = aimPalm(pose.fk, goal);
    assert.ok(reach.ok, reach.reason);
    assert.deepEqual(aimPalm(pose.fk, goal), reach);
    assert.ok(Math.abs(reach.angles['elbow' + side][1]) > 50);
    const solved = solve({ ...base, ...reach.angles });
    const check = checkSolvedMove(solved);
    assert.deepEqual([...check.errors, ...check.warnings], []);
    assert.equal(solved.armCorrection, undefined);
    const frame = solved.frames[0], orientation = frame.fk.worldRot[end];
    close(measure(frame).points['palm' + side], target);
    close(frame.fk.worldPos['elbow' + side], reach.middle);
    close(m3MulVec(orientation, [0, 0, -1]), goal.palmNormal);
    close(m3MulVec(orientation, [0, -1, 0]), goal.fingerDirection);
  }
  assert.deepEqual(pose.fk, snapshot);
});

test('a rough finger direction projects onto the surface and uses the existing elbow by default', () => {
  const reach = aimPalm(pose.fk, { ...down, palmNormal: [0, -3, 0], fingerDirection: [0, -1, 4] });
  assert.ok(reach.ok, reach.reason);
  const frame = solve({ ...base, ...reach.angles }).frames[0];
  close(measure(frame).points.palmL, down.target);
  close(m3MulVec(frame.fk.worldRot.handL, [0, 0, -1]), [0, -1, 0]);
  close(m3MulVec(frame.fk.worldRot.handL, [0, -1, 0]), [0, 0, 1]);
});

test('recover grips on both sides after bending, rotating, shifting a shoulder or straightening an elbow', () => {
  const { moves } = loadLibrary();
  for (const id of ['dead-bug', 'hip-side-shift', 'couch-figure-four', 'single-knee-hug-behind-knee']) {
    const motion = solveMove(normalizeMove(byId(moves, id)));
    for (const { time } of motion.poseTimes) {
      const frame = motion.sampleAt(time);
      for (const side of ['L', 'R']) {
        const end = 'hand' + side, orientation = frame.fk.worldRot[end];
        const target = measure(frame).points['palm' + side];
        const reach = aimPalm(frame.fk, {
          end, target, palmNormal: m3MulVec(orientation, [0, 0, -1]),
          fingerDirection: m3MulVec(orientation, [0, -1, 0]),
        });
        assert.ok(reach.ok, [id, side, time, reach.reason].join(' '));
        const quats = { ...frame.quats }, { rotDeg } = expandPose(reach.angles);
        for (const bone of Object.keys(reach.angles)) {
          quats[bone] = quatFromM3(m3FromEulerYZX(...rotDeg[bone]));
        }
        const fk = evaluateFK({ ...frame, quats });
        close(measure({ ...frame, fk }).points['palm' + side], target);
        close(fk.worldPos['elbow' + side], reach.middle);
        for (let i = 0; i < 9; i++) assert.ok(Math.abs(fk.worldRot[end][i] - orientation[i]) < 1e-8);
      }
    }
  }
});

test('explain missed grips and reject ambiguous or non-finite palm directions', () => {
  const aim = patch => aimPalm(pose.fk, { ...down, ...patch });
  const far = aim({ target: [0.2, 1.05, 2] });
  assert.equal(far.reason, 'out-of-reach');
  assert.ok(far.distance > far.max && far.min > 0);
  const inward = { palmNormal: [-1, 0, 0], fingerDirection: [0, -0.8, 0.6], bendToward: [0.41, 1.15, -0.08] };
  assert.equal(aim({ ...inward, target: [0, 1.2, 0] }).reason, 'obstruction');
  assert.equal(aim({ ...inward, target: [0.18, 1.36, -0.02] }).reason, 'joint-limits');
  assert.throws(() => aim({ end: 'footR' }), /handL or handR/);
  assert.throws(() => aim({ palmNormal: [0, 0, 0] }), /nonzero/);
  assert.throws(() => aim({ fingerDirection: [0, 2, 0] }), /parallel/);
  assert.throws(() => aim({ fingerDirection: [0, NaN, 0] }), /fingerDirection/);
  assert.throws(() => aim({ bendToward: [0] }), /bendToward/);
  assert.throws(() => aim({ target: [0, -Infinity, 0] }), /target/);
});
