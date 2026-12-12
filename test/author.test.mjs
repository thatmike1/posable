import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BONE_NAMES, checkSolvedMove, evaluateFK, expandPose, normalizeMove, solveMove } from 'posable';
import { aimLimb, measure, mirrorPose, pointOn, trackPoint } from 'posable/author';
import { loadLibrary } from '../cli/library.mjs';
import { m3FromEulerYZX, m3MulVec, v3Add, v3Dist } from '../dist/esm/math.js';

const fkOf = pose => evaluateFK(expandPose(pose));
const close = (u, v) => assert.ok(v3Dist(u, v) < 1e-7, u + ' != ' + v);
const opposite = key => key.replace(/[LR]$/, s => s === 'L' ? 'R' : 'L');

test('every shipped pose mirrors twice back to its original data', () => {
  for (const move of loadLibrary().moves) {
    for (const pose of move.poses.flatMap(p => [p, ...p.via ?? []])) {
      const other = mirrorPose(pose);
      assert.deepEqual(mirrorPose(other), pose, move.id);
      const left = fkOf(pose), right = fkOf(other);
      for (const key of BONE_NAMES) {
        const [x, y, z] = left.worldPos[key];
        close([-x, y, z], right.worldPos[opposite(key)]);
      }
    }
  }
});

test('mirroring swaps contacts, finger shapes and waypoints while keeping the labels', () => {
  const pose = {
    label: 'Reach', pos: [0.2, 0, 0.1], fingersL: 'hook',
    bones: { hips: [12, 4, 7], armL: [0, -15, 75], 'armR.pos': [0.01, 0, 0], 'neck.pos': [0.012, 0, 0] },
    contacts: ['hips', 'footPivotL', 'supportHandR'], focus: ['armR', 'arms', 'torso'],
    via: [{ legR: [1, 2, 3], neck: [-4, 0, 7], prop: [0.5, 0.1, 0.7] }],
  };
  const expected = {
    label: 'Reach', pos: [-0.2, 0, 0.1], fingersR: 'hook',
    bones: { hips: [12, -4, -7], armR: [0, -15, 75], 'armL.pos': [0.01, 0, 0], 'neck.pos': [-0.012, 0, 0] },
    contacts: ['hips', 'footPivotR', 'supportHandL'], focus: ['armL', 'arms', 'torso'],
    via: [{ legL: [1, 2, 3], neck: [-4, 0, -7], prop: [-0.5, 0.1, 0.7] }],
  };
  assert.deepEqual(mirrorPose(pose), expected);
  assert.deepEqual(mirrorPose(expected), pose);
  const copy = mirrorPose(pose);
  copy.via[0].legL[0] = 100;
  copy.bones.armR[1] = -38;
  assert.deepEqual(mirrorPose(pose), expected);
});

test('landmarks measure the pose after grounding and mirroring, with no mutable aliases', () => {
  const base = { leg: [0, 0, 3] };
  const solve = pose => solveMove(normalizeMove({ contacts: [], poses: [pose] })).frames[0];
  const reach = aimLimb(solve(base).fk, {
    end: 'handL', target: [0.24, 1.05, 0.36], rotation: [-90, 0, 0],
    marker: [0, -0.06, -0.025], bendToward: [0.34, 1.1, -0.05],
  });
  assert.ok(reach.ok);
  const left = { ...base, ...reach.angles };
  const frame = solve(left);
  const { points, lowestY, planted } = measure(frame);
  close(points.palmL, [0.24, 1.05, 0.36]);
  close(measure(solve(mirrorPose(left))).points.palmR, [-0.24, 1.05, 0.36]);
  assert.ok(Math.abs(lowestY.footR) < 1e-8);
  assert.ok(Math.abs(v3Dist(points.heelR, points.toeR) - 0.2) < 1e-8);
  points.hips[0] = 22;
  planted.push('handL');
  assert.equal(frame.fk.worldPos.hips[0], 0);
  assert.deepEqual(frame.planted, []);
});

test('an author gets an actionable error for ambiguous or non-finite target data', () => {
  const fk = fkOf({});
  const reach = changes => aimLimb(fk, {
    end: 'footR', target: [-0.09, 0.4, 0], bendToward: [0, 0.4, 0.3], ...changes,
  });
  assert.throws(() => reach({ end: 'kneeR' }), /footR/);
  assert.throws(() => reach({ target: [0, NaN, 0] }), /target/);
  assert.throws(() => reach({ bendToward: [] }), /bendToward/);
  assert.throws(() => reach({ along: -0.5 }), /along/);
  assert.throws(() => reach({ marker: [0, -0.08, 0] }), /marker/);
  assert.throws(() => reach({ rotation: [0, 0, 0], along: 0.12 }), /along/);
  const close = reach({ target: v3Add(fk.worldPos.legR, [0.005, 0, 0]) });
  assert.ok(!close.ok && close.distance < close.min);
});

test('a pole recovers both arms and both legs in a turned pose', () => {
  const pose = { hips: [-14, 23, 8], spine: [31, -42, 3], leg: [-75, 4, 13], knee: [61, 0, 0],
    arm: [-5, 53, 35], 'arm.pos': [0, 0.04, 0], elbow: [-113, 0, 0] };
  const fk = fkOf(pose);
  for (const side of ['L', 'R']) {
    for (const leg of [true, false]) {
      const end = (leg ? 'foot' : 'hand') + side, mid = (leg ? 'knee' : 'elbow') + side;
      const along = leg ? 0 : 0.055;
      const target = pointOn(fk, end, [0, -along, 0]);
      const bendToward = fk.worldPos[mid];
      const result = aimLimb(fk, { end, target, bendToward, along });
      assert.ok(result.ok);
      const actual = fkOf({ ...pose, ...result.angles });
      close(actual.worldPos[mid], bendToward);
      close(result.middle, bendToward);
      close(pointOn(actual, end, [0, -along, 0]), target);
    }
  }
});

test('an oriented point lands on target and an impossible reach reports the distance', () => {
  const pose = { leg: [0, 0, 3] }, fk = fkOf(pose);
  const marker = [0, -0.06, -0.025], rotation = [-90, 0, 0];
  const target = [0.24, 1.05, 0.36];
  const result = aimLimb(fk, { end: 'handL', rotation, marker, target, bendToward: [0.34, 1.1, -0.05] });
  assert.ok(result.ok);
  const raw = { ...pose, ...result.angles };
  const solved = solveMove(normalizeMove({ contacts: [], poses: [raw] }));
  const actual = solved.frames[0].fk;
  const offset = v3Add(target, [0, actual.worldPos.hips[1] - fk.worldPos.hips[1], 0]);
  close(pointOn(actual, 'handL', marker), offset);
  close(pointOn(actual, 'handL', marker), v3Add(actual.worldPos.handL, m3MulVec(m3FromEulerYZX(...rotation), marker)));
  const miss = aimLimb(fk, { end: 'handR', target: [-3, 0, 0], bendToward: [0, 0, 1] });
  assert.ok(!miss.ok && miss.distance > miss.max);
  assert.ok(Math.abs(miss.max - 0.54) < 1e-7);
  assert.throws(() => aimLimb(fk, { end: 'footR', target: [-0.09, 0.4, 0], bendToward: fk.worldPos.legR }), /bendToward/);
});

test('track a point, its drift and its distance from a moving point or segment', () => {
  const { frames } = solveMove(normalizeMove({
    loop: false, beat: 1, contacts: [], poses: [{}, { pos: [0.6, 0, 0.8] }, {}],
  }));
  const hand = trackPoint(frames, 'handL');
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b);
  near(hand.x.max.metres - hand.x.min.metres, 0.6);
  near(hand.distance.max.metres, 1);
  near(hand.distance.max.time, 1);
  near(hand.travel, 2);
  const local = trackPoint(frames, 'handL', 'elbowL');
  near(local.distance.min.metres, 0.25);
  near(local.distance.max.metres, 0.25);
  near(local.travel, 0);
  const mid = trackPoint(frames.slice(15, 44), 'hips', ['legL', 'legR']);
  near(mid.x.min.metres, 0);
  near(mid.distance.min.metres, 0.05);
  near(mid.distance.max.metres, 0.05);
  const endpoint = trackPoint(frames, 'footL', ['legL', 'kneeL']);
  near(endpoint.distance.min.metres, 0.4);
  const point = trackPoint(frames, 'handL', ['elbowL', 'elbowL']);
  near(point.distance.min.metres, local.distance.min.metres);
});

test('track individual fingertips when present and reject unavailable or inherited names', () => {
  const { frames } = solveMove(normalizeMove({
    poses: [{ fingersL: 'open' }, { fingersL: 'fist' }],
  }));
  const curl = trackPoint(frames, 'indexL', 'handL');
  assert.ok(curl.distance.max.metres > curl.distance.min.metres + 0.04);
  for (const key of ['indexR', 'wrong', 'toString', '__proto__']) {
    assert.throws(() => trackPoint(frames, key), /unavailable point/);
    assert.throws(() => trackPoint(frames, 'handL', ['handL', key]), /unavailable point/);
  }
  assert.throws(() => trackPoint([], 'toeL'), /at least one/);
  assert.throws(() => trackPoint(frames, 'toeL', []), /two points/);
});

test('complete JSON moves in the authoring guide pass the strict check as written', () => {
  const guide = readFileSync(new URL('../AUTHORING.md', import.meta.url), 'utf8');
  const blocks = Array.from(guide.matchAll(/```json\n([\s\S]*?)```/g), m => m[1]);
  const inline = Array.from(guide.matchAll(/`({[^`\n]*"poses"[^`\n]*})`/g), m => m[1]);
  const examples = [...blocks, ...inline];
  assert.ok(examples.length >= 5);
  for (const json of examples) {
    const move = normalizeMove(JSON.parse(json));
    assert.deepEqual(move.schemaErrors, [], json);
    const { errors, warnings } = checkSolvedMove(solveMove(move));
    assert.deepEqual([...errors, ...warnings], [], json);
  }
});
