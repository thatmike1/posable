import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { HEAD_RADIUS } from '../dist/esm/body.js';
import { boneLowestY, SIDES } from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => s.sampleAt(s.poseTimes[i].time).fk;

test('all prone lifts keep the pelvis on the mat and the head clear', () => {
  const ids = ['prone-superman', 'prone-opposite-lift', 'prone-swimmers', 'prone-y-raise',
    'prone-w-squeeze', 'sphinx', 'gentle-cobra', 'prone-leg-lift', 'prone-heel-to-seat',
    'baby-cobra', 'locust-gentle'];
  for (const id of ids) {
    const s = solve(id);
    for (const frame of s.frames) {
      const { points, lowestY } = measure(frame);
      assert.ok(Math.abs(lowestY.hips) < 0.002, id);
      assert.ok(v3Dist(points.hips, s.frames[0].fk.worldPos.hips) < 0.002, id);
      assert.ok(points.head[1] > HEAD_RADIUS, id);
    }
  }
});

test('baby cobra leaves the legs down and locust holds both feet just clear', () => {
  const baby = solve('baby-cobra'), locust = solve('locust-gentle');
  const torsoLift = s => key(s, 1).worldPos.neck[1] - key(s, 0).worldPos.neck[1];
  assert.ok(torsoLift(baby) > 0.08 && torsoLift(baby) < torsoLift(solve('gentle-cobra')));
  assert.ok(torsoLift(locust) > 0.045 && torsoLift(locust) < 0.06);
  assert.ok(Math.abs(locust.poseTimes[1].holdEnd - locust.poseTimes[1].time - 2) < 1e-6);
  for (const side of SIDES) {
    const foot = 'foot' + side, hand = 'hand' + side;
    for (const { fk } of baby.frames) assert.ok(Math.abs(boneLowestY(fk, foot)) < 0.001);
    const up = boneLowestY(key(locust, 1), foot);
    assert.ok(up > 0.04 && up < 0.06);
    for (const s of [baby, locust]) {
      for (const { fk } of s.frames) assert.ok(Math.abs(boneLowestY(fk, hand)) < 0.001);
    }
  }
});

test('sphinx rests on forearms and cobra presses from the palms', () => {
  for (const id of ['sphinx', 'gentle-cobra']) {
    const s = solve(id);
    const start = key(s, 0), up = key(s, 1);
    assert.ok(up.worldPos.neck[1] - start.worldPos.neck[1] > 0.15);
    for (const side of SIDES) {
      const arm = 'arm' + side, hand = 'hand' + side, elbow = 'elbow' + side;
      for (const { fk } of s.frames) {
        assert.ok(v3Dist(fk.worldPos[hand], start.worldPos[hand]) < 0.001);
        assert.ok(Math.abs(boneLowestY(fk, hand)) < 0.001);
        if (id === 'sphinx') assert.ok(Math.abs(boneLowestY(fk, elbow)) < 0.003);
        else assert.ok(fk.worldPos[elbow][1] > 0.15);
      }
      if (id === 'sphinx') {
        assert.ok(Math.abs(up.worldPos[elbow][0] - up.worldPos[arm][0]) < 0.065);
        assert.ok(Math.abs(up.worldPos[elbow][2] - up.worldPos[arm][2]) < 0.04);
      }
    }
  }
});

test('the leg lift, heel curl and diagonal reach leave different joints still', () => {
  const lift = solve('prone-leg-lift'), curl = solve('prone-heel-to-seat');
  const diagonal = solve('prone-opposite-lift');
  for (const [i, active, rest] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
    const legUp = key(lift, i), heelUp = key(curl, i), reach = key(diagonal, i);
    const knee = 'knee' + active, foot = 'foot' + active;
    assert.ok(legUp.worldPos[knee][1] - key(lift, 0).worldPos[knee][1] > 0.07);
    assert.ok(v3Dist(heelUp.worldPos[knee], key(curl, 0).worldPos[knee]) < 0.001);
    assert.ok(heelUp.worldPos[foot][2] - key(curl, 0).worldPos[foot][2] > 0.5);
    for (const fk of [heelUp, legUp]) {
      assert.ok(Math.abs(boneLowestY(fk, 'foot' + rest)) < 0.002);
      for (const side of SIDES) assert.ok(Math.abs(boneLowestY(fk, 'hand' + side)) < 0.002);
    }
    assert.ok(boneLowestY(reach, 'hand' + active) > 0.14);
    assert.ok(boneLowestY(reach, 'foot' + rest) > 0.16);
    assert.ok(boneLowestY(reach, 'hand' + rest) < 0.002);
    assert.ok(boneLowestY(reach, foot) < 0.002);
  }
});

test('the W draws both shoulders back while the Y keeps thumbs up', () => {
  const w = solve('prone-w-squeeze'), y = solve('prone-y-raise');
  for (const side of SIDES) {
    const arm = 'arm' + side, hand = 'hand' + side, elbow = 'elbow' + side;
    const a = key(w, 0), b = key(w, 1);
    assert.ok(b.worldPos[elbow][1] - a.worldPos[elbow][1] > 0.07);
    assert.ok(b.worldPos[hand][1] - a.worldPos[hand][1] > 0.08);
    assert.ok(Math.abs(a.worldPos[arm][0]) - Math.abs(b.worldPos[arm][0]) > 0.025);
    for (const { fk } of y.frames) {
      assert.ok(fk.worldRot[hand][3] * (side === 'L' ? 1 : -1) > 0.88);
    }
  }
});
