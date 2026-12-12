import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BONE_NAMES,
  BONE_PARENTS,
  FIGURE_HEIGHT,
  SEGMENT_LENGTHS,
  evaluateFK,
  lowestContactY,
} from '../dist/esm/figure.js';
import {
  m3FromEulerYZX,
  m3MulVec,
  m3ToEulerYZX,
  v3Dist,
} from '../dist/esm/math.js';
import { expandPose } from '../dist/esm/move.js';

test('YZX Euler round-trip preserves rotation matrices', () => {
  const cases = [
    [0, 0, 0],
    [-90, 0, 0],
    [0, 90, 88],
    [-160, 0, -20],
    [35, -45, 22],
    [66, 0, 0],
    [-118, 15, -12],
  ];
  for (const [rx, ry, rz] of cases) {
    const m1 = m3FromEulerYZX(rx, ry, rz);
    const back = m3ToEulerYZX(m1);
    const m2 = m3FromEulerYZX(back[0], back[1], back[2]);
    for (let i = 0; i < 9; i++) {
      assert.ok(Math.abs(m1[i] - m2[i]) < 1e-6, `Mismatch at ${[rx, ry, rz]} index ${i}`);
    }
  }
});

test('Desk Break verified rotation directions match figure axes', () => {
  // Arm hangs down (0, -1, 0): [-90, 0, 0] -> straight forward (0, 0, +1)
  const armFwd = m3MulVec(m3FromEulerYZX(-90, 0, 0), [0, -1, 0]);
  assert.ok(Math.abs(armFwd[0]) < 1e-6 && Math.abs(armFwd[1]) < 1e-6 && Math.abs(armFwd[2] - 1) < 1e-6);

  // Arm out to left side [0, 0, 90] -> (+1, 0, 0)
  const armOut = m3MulVec(m3FromEulerYZX(0, 0, 90), [0, -1, 0]);
  assert.ok(Math.abs(armOut[0] - 1) < 1e-6 && Math.abs(armOut[1]) < 1e-6);

  // W / goal-post: arm [0, 90, 90] + elbow [-90, 0, 0] -> forearm points straight up (0, +1, 0)
  const forearmInArm = m3MulVec(m3FromEulerYZX(-90, 0, 0), [0, -1, 0]); // (0, 0, +1)
  const forearmWorld = m3MulVec(m3FromEulerYZX(0, 90, 90), forearmInArm);
  assert.ok(Math.abs(forearmWorld[0]) < 1e-6 && Math.abs(forearmWorld[1] - 1) < 1e-6);

  // Spine [0, 0, 22] bends to the right (-X)
  const spineRight = m3MulVec(m3FromEulerYZX(0, 0, 22), [0, 1, 0]);
  assert.ok(spineRight[0] < -0.35 && spineRight[1] > 0.9);
});

test('Rest skeleton stands on y = 0 at expected height and preserves fixed bone lengths under arbitrary poses', () => {
  const rest = evaluateFK({});
  assert.ok(Math.abs(lowestContactY(rest)) < 0.002, `Rest sole should touch y=0, got ${lowestContactY(rest)}`);
  assert.equal(FIGURE_HEIGHT, 1.75);

  const wild = evaluateFK({
    rotDeg: {
      hips: [66, -30, 12],
      spine: [25, 40, -20],
      neck: [-20, 35, 15],
      armL: [-155, 45, 20],
      elbowL: [-110, -40, 0],
      armR: [-70, -25, -40],
      elbowR: [-60, 0, 0],
      legL: [-95, 15, 25],
      kneeL: [115, 0, 0],
      legR: [25, -10, -15],
      kneeR: [20, 0, 0],
    },
  });

  for (const bone of BONE_NAMES) {
    const parent = BONE_PARENTS[bone];
    if (!parent) continue;
    const expected = SEGMENT_LENGTHS[`${parent}->${bone}`];
    const actual = v3Dist(wild.worldPos[parent], wild.worldPos[bone]);
    assert.ok(Math.abs(actual - expected) < 1e-10, `Bone ${parent}->${bone} stretched: ${actual} vs ${expected}`);
  }
});

test('expandPose mirrors right-side shorthand and lets specific sides override paired keys', () => {
  const pose = expandPose({
    arm: [0, 0, 88],
    armR: [-160, 0, -20],
    elbow: [-90, 0, 0],
  });
  assert.equal(pose.errors.length, 0);
  assert.deepEqual(pose.rotDeg.armL, [0, 0, 88]);
  assert.deepEqual(pose.rotDeg.armR, [-160, 0, 20]); // Y and Z mirrored on R
  assert.deepEqual(pose.rotDeg.elbowL, [-90, 0, 0]);
  assert.deepEqual(pose.rotDeg.elbowR, [-90, 0, 0]);
});
