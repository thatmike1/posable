import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsForView, checkSolvedMove, normalizeMove, solveMove } from 'posable';
import { measure, mirrorPose, pointOn, trackPoint } from 'posable/author';
import { v3Dist } from '../dist/esm/math.js';

const solve = (move, fps) => solveMove(normalizeMove(move), { fps });
const check = raw => checkSolvedMove(solve(raw));
const close = (u, v) => assert.ok(v3Dist(u, v) < 1e-8, u + ' != ' + v);
const poses = [{ arm: [0, 0, 16], elbow: [-16, 0, 0] }, { arm: [-4, 0, 16], elbow: [-122, 0, 0], hold: 0.12 }];

test('weights follow the solved wrists even between samples, during a hold and at the seam', () => {
  const s = solve({ equipment: 'dumbbells', poses }, 7);
  const plain = solve({ poses }, 7);
  for (const t of [-0.03, 0, 0.23, 1.221, 1.31, 2.101, s.duration, s.duration * 1.82]) {
    const f = s.sampleAt(t);
    const { points } = measure(f);
    assert.deepEqual(f.fk.worldPos, plain.sampleAt(t).fk.worldPos);
    assert.ok(!plain.sampleAt(t).props);
    for (const [i, side] of ['L', 'R'].entries()) {
      const weight = f.props[i], hand = 'hand' + side;
      assert.equal(weight.heldBy, hand);
      assert.equal(weight.kind, 'dumbbell');
      close(weight.center, pointOn(f.fk, hand, [0, -0.076, -0.027]));
      close(weight.center, points['prop' + side]);
      assert.deepEqual(weight.rotation, f.fk.worldRot[hand]);
      assert.ok(f.fingers[side][0] > 60);
    }
  }
  assert.ok(trackPoint(s.frames, 'propL').distance.max.metres > 0.47);
  assert.throws(() => trackPoint(plain.frames, 'propL'), /unavailable/);
});

test('one-handed weights mirror with the pose, preserving explicit finger choices', () => {
  const left = { ...poses[0], prop: 'handL', fingersL: 'hook' };
  const make = p => solve({ equipment: 'dumbbell', poses: [p] }).sampleAt(0.33);
  const a = make(left), b = make(mirrorPose(left));
  assert.deepEqual(a.fingers.L, [0, 96, 65]);
  assert.equal(a.fingers.R, undefined);
  const [x, y, z] = a.props[0].center;
  close([-x, y, z], b.props[0].center);
  assert.equal(b.props[0].heldBy, 'handR');
  assert.equal(make({}).props[0].heldBy, 'handR');
});

test('the band joins both fists through the entire pull and warns if drawn through the torso', () => {
  const move = { equipment: 'band', poses: [
    { arm: [-90, 0, 0] }, { arm: [-90, 0, 66] },
  ] };
  const s = solve(move);
  for (const f of [...s.frames, s.sampleAt(0.345)]) {
    const [band] = f.props;
    const { prop, propL, propR } = measure(f).points;
    close(band.center, prop);
    close(band.ends[0], propL);
    close(band.ends[1], propR);
    for (const [i, hand] of ['handL', 'handR'].entries()) {
      close(band.ends[i], pointOn(f.fk, hand, [0, -0.076, -0.027]));
    }
  }
  assert.ok(trackPoint(s.frames, 'propL', 'propR').distance.max.metres > 1.3);
  assert.ok(check({ equipment: 'band', poses: [{ arm: [0, 0, 11] }] }).warnings.some(w => w.code === 'equipment-collision'));
});

test('a two-hand ball exposes a bad grip and the checker catches equipment crossing the set', () => {
  const ball = p => check({ equipment: 'ball', poses: [p] });
  assert.ok(ball({ arm: [0, 0, 60] }).warnings.some(w => w.code === 'grip-miss'));
  assert.ok(ball({ prop: [0, 1.64, 0] }).warnings.some(w => w.code === 'equipment-collision' && w.message.includes('head')));
  const floor = ball({ prop: [0.8, 0.02, 0.6] }).errors.find(e => e.code === 'equipment-penetration');
  assert.equal(floor.distanceCm, 8.5);
  assert.ok(floor.message.includes('floor'));
  const wall = check({ equipment: 'ball', support: 'wall', poses: [{ prop: [0, 1.42, 0.5] }] });
  assert.ok(wall.errors.some(e => e.code === 'equipment-penetration' && e.message.includes('wall')));
});

test('a held object releases on the authored beat and lands at the same spot at every rate', () => {
  for (const fps of [5, 15, 30, 60]) {
    const s = solve({ equipment: 'mouse', loop: false, poses: [
      { prop: 'handL', armL: [-90, 0, 0], hold: 0.19, transition: 0.53 },
      { prop: [0.6, 0.02, 1.4], hold: 0.35, propRot: [0, 80, 0] },
      { prop: [0.6, 0.02, 1.4], propRot: [0, 80, 0] },
    ] }, fps);
    const at = t => s.sampleAt(t).props[0];
    const a = at(0.19), b = at(0.72);
    assert.equal(a.heldBy, 'handL');
    assert.equal(b.heldBy, undefined);
    close(at(0.07).center, a.center);
    close(b.center, [0.6, 0.02, 1.4]);
    close(at(0.87).center, b.center);
    close(at(s.duration).center, b.center);
    for (const dt of [0.01, 0.14, 0.237, 0.509]) {
      const p = at(0.19 + dt);
      const expected = a.center.map((v, j) => v + (b.center[j] - v) * dt / 0.53);
      expected[1] += 0.5 * 9.81 * dt * (0.53 - dt);
      close(p.center, expected);
    }
    assert.ok(boundsForView(s, 'full').max[2] > 1.46);
    assert.ok(s.overallBounds.max[2] > 1.46);
  }
});

test('equipment validation identifies bad positions, rotations and conflicting contacts', () => {
  for (const [equipment, pose, error] of [
    ['unavailable', {}, 'move.equipment'],
    ['ball', { prop: [0, -1] }, 'pose[0].prop'],
    ['ball', { prop: 'handr' }, 'pose[0].prop'],
    ['dumbbell', { prop: 'hands' }, 'only for a ball'],
    ['mouse', { propRot: [1, 2, NaN] }, 'pose[0].propRot'],
    ['mouse', { propRot: [0, 0, 0] }, 'world coordinates'],
    ['band', { prop: 'handR' }, 'both hands'],
    ['band', { contacts: ['handL'] }, 'cannot be planted'],
    ['ball', { via: [{ prop: 'footR' }] }, 'pose[0].via[0].prop'],
  ]) {
    const result = check({ equipment, poses: [pose] });
    assert.ok(result.errors.some(e => e.code === 'schema' && e.message.includes(error)), error);
  }
  const old = solve({ poses: [{ prop: 'handR' }, { prop: [0, 0, 0] }] });
  assert.ok(old.frames.every(f => !f.props));
});

test('a sparse bake still samples a toss above head height for the camera', () => {
  const s = solve({ equipment: 'ball', loop: false, poses: [
    { prop: 'handL', armL: [-90, 0, 0], transition: 1.15 }, { prop: [0.4, 1.3, 0.8] },
  ] }, 1);
  assert.equal(s.frames.length, 3);
  assert.ok(s.frames[1].props[0].center[1] > 2.85);
  assert.ok(boundsForView(s, 'full').max[1] > 3);
});
