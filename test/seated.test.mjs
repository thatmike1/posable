import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { boneLowestY, getWorldContactPoints, SIDES } from '../dist/esm/figure.js';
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
