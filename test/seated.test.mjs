import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { boneLowestY, lowestContactY, getWorldContactPoints, SIDES } from '../dist/esm/figure.js';
import { m3MulVec, v3Add, v3Dist, v3Lerp } from '../dist/esm/math.js';
import { bodyVolumes, volumeDistance } from '../dist/esm/body.js';
import { byId, loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => s.sampleAt(s.poseTimes[i].time).fk;
const sole = (fk, side) => getWorldContactPoints(fk, ['foot' + side]).slice(0, 4).map(p => p.pos);
const palm = (fk, side) => v3Add(fk.worldPos['hand' + side],
  m3MulVec(fk.worldRot['hand' + side], [0, -0.055, 0]));

test('changing legs clears the opposite thigh and shin, including on the way back', () => {
  for (const id of ['floor-head-to-knee-easy', 'head-to-knee-soft', 'floor-flexed-foot-hamstring', 'floor-bent-knee-spinal-twist']) {
    const s = solve(id);
    for (const { fk } of s.frames) {
      assert.ok(Math.abs(boneLowestY(fk, 'hips')) < 0.002, id);
      assert.ok(Math.min(...SIDES.map(side => boneLowestY(fk, 'foot' + side))) < 0.002, id);
      for (const side of SIDES) {
        const opposite = side === 'R' ? 'L' : 'R';
        const leg = bodyVolumes(fk).filter(v => v.id === 'shin' + opposite || v.id === 'thigh' + opposite);
        const shoe = 'foot' + side;
        for (const z of [-0.023, 0.05, 0.13]) {
          const p = v3Add(fk.worldPos[shoe], m3MulVec(fk.worldRot[shoe], [0, -0.04, z]));
          for (const v of leg) assert.ok(volumeDistance(p, v).dist > 0.04, id);
        }
      }
    }
    for (const [i, straight, bent] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      const fk = key(s, i), w = fk.worldPos;
      for (const side of SIDES) assert.ok(Math.abs(boneLowestY(fk, 'foot' + side)) < 0.002);
      if (id.includes('twist')) {
        const across = w['foot' + bent][0] - w['knee' + straight][0];
        assert.ok(across * (bent === 'R' ? 1 : -1) > 0.12);
        assert.ok(v3Dist(w['elbow' + straight], w['knee' + bent]) < 0.13);
        assert.ok(Math.abs(boneLowestY(fk, 'hand' + bent)) < 0.002);
      } else if (id.includes('hamstring')) {
        for (const point of sole(fk, bent)) assert.ok(Math.abs(point[1]) < 0.002);
        assert.ok(sole(fk, straight)[2][1] > 0.14);
      } else {
        const reach = id.includes('easy') ? 0.667 : 0.49;
        const shin = v3Lerp(w['knee' + straight], w['foot' + straight], reach);
        for (const hand of SIDES) assert.ok(v3Dist(palm(fk, hand), shin) < 0.13);
      }
    }
  }
});

test('leaning on the hands pins both palms and lets the legs move independently', () => {
  for (const id of ['floor-lean-back-leg-lift', 'floor-lean-back-marching', 'floor-lean-back-scissors',
    'floor-lean-back-open-close-scissors', 'floor-heel-slides', 'floor-knee-windshield-wipers',
    'floor-seated-figure-four', 'floor-seated-chest-opener']) {
    const s = solve(id);
    for (const { fk } of s.frames) {
      for (const bone of ['handL', 'handR', 'hips']) {
        assert.ok(v3Dist(fk.worldPos[bone], s.frames[0].fk.worldPos[bone]) < 0.002, id);
        assert.ok(Math.abs(boneLowestY(fk, bone)) < 0.002, id);
      }
      for (const side of SIDES) {
        const height = boneLowestY(fk, 'foot' + side);
        if (id.endsWith('scissors')) assert.ok(height > 0.04);
        if (id.endsWith('slides') || id.endsWith('wipers')) assert.ok(Math.abs(height) < 0.002);
      }
    }
    const a = key(s, 0).worldPos, b = key(s, 1).worldPos;
    if (id.endsWith('leg-lift')) assert.ok(Math.abs(b.footL[1] - b.kneeR[1]) < 0.002);
    if (id.endsWith('marching')) assert.ok(a.footL[1] - b.footL[1] > 0.2);
    if (id.endsWith('slides')) assert.ok(a.footL[2] - b.footL[2] > 0.4);
    if (id.endsWith('wipers')) {
      for (const side of SIDES) {
        const corner = s.frames.map(({ fk }) => sole(fk, side));
        for (let i = 0; i < 4; i++) {
          const down = corner.map(c => c[i]).filter(p => Math.abs(p[1]) < 0.0001);
          assert.ok(down.length > 0 && down.every(p => v3Dist(p, down[0]) < 0.001));
        }
      }
      assert.ok(a.kneeL[0] - b.kneeL[0] > 0.2 && a.kneeR[0] - b.kneeR[0] > 0.2);
    }
    if (id.endsWith('figure-four')) {
      const d = v3Dist(b.footR, b.kneeL);
      assert.ok(d > 0.1 && d < 0.12 && b.footR[1] > b.kneeL[1]);
      assert.ok(b.armL[2] - a.armL[2] > 0.08);
    }
    if (id.endsWith('open-close-scissors')) {
      assert.ok(a.footL[0] - a.footR[0] > 0.8);
      assert.ok(b.footL[0] < b.footR[0] && b.footL[1] - b.footR[1] > 0.2);
    }
    if (id.endsWith('chest-opener')) {
      assert.ok(b.armL[1] > a.armL[1] && v3Dist(b.armL, b.armR) - v3Dist(a.armL, a.armR) > 0.04);
    }
  }
});

test('the roll transfers weight from the hips to the upper back without landing on the head', () => {
  for (const id of ['floor-knees-to-chest-rock-back', 'floor-hug-knees-side-sway']) {
    const s = solve(id);
    for (const { fk } of s.frames) {
      const head = bodyVolumes(fk).find(v => v.id === 'head');
      assert.ok(head.c[1] - head.r > 0.05);
      assert.ok(Math.abs(lowestContactY(fk)) < 0.002);
      for (const side of SIDES) {
        const { worldPos: w } = fk;
        const shin = v3Lerp(w['knee' + side], w['foot' + side], 0.28);
        const d = v3Dist(palm(fk, side), shin);
        assert.ok(d > 0.09 && d < 0.11);
      }
    }
    if (id.endsWith('back')) {
      assert.ok(boneLowestY(key(s, 0), 'spine') > 0.4);
      assert.ok(boneLowestY(key(s, 2), 'spine') < 0.002);
      assert.ok(boneLowestY(key(s, 2), 'hips') > 0.08);
    } else {
      assert.ok(key(s, 1).worldPos.neck[0] - key(s, 0).worldPos.neck[0] > 0.25);
    }
  }
});

test('the seated single hug gathers one shin with both hands while the heel slides in', () => {
  const s = solve('floor-knee-hug-to-chest');
  for (const { fk } of s.frames) {
    for (const bone of ['hips', 'footL', 'footR']) assert.ok(Math.abs(boneLowestY(fk, bone)) < 0.002);
  }
  for (const [i, side] of [[1, 'L'], [3, 'R']]) {
    const fk = key(s, i), w = fk.worldPos;
    const shin = v3Lerp(w['knee' + side], w['foot' + side], 0.21);
    for (const hand of SIDES) assert.ok(v3Dist(palm(fk, hand), shin) < 0.11);
  }
});

test('boat variants keep the shins level or the hands under the thighs as cued', () => {
  for (const id of ['floor-easy-boat-hold', 'yoga-easy-boat', 'floor-boat-one-leg-reach', 'floor-gentle-v-sit']) {
    const s = solve(id), hold = key(s, 1).worldPos;
    for (const side of SIDES) {
      const knee = 'knee' + side, ankle = 'foot' + side;
      if (id.includes('easy-boat')) {
        assert.ok(Math.abs(hold[knee][1] - hold[ankle][1]) < 0.002);
        assert.ok(hold[ankle][1] > 0.35);
        assert.ok(hold['hand' + side][2] - hold['arm' + side][2] > 0.52);
      } else {
        for (const { fk } of s.frames) {
          const t = id.endsWith('reach') ? 0.695 : 0.778;
          const thigh = v3Lerp(fk.worldPos['leg' + side], fk.worldPos[knee], t);
          const d = v3Dist(palm(fk, side), thigh);
          assert.ok(d > 0.1 && d < 0.12);
        }
      }
    }
    if (id.endsWith('reach')) {
      assert.ok(hold.footL[1] - hold.footR[1] > 0.2);
      assert.ok(hold.footR[1] > 0.3);
    }
  }
});
