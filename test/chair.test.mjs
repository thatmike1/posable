import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove, checkSolvedMove, contactOrigin } from 'posable';
import { bodyVolumes } from '../dist/esm/body.js';
import { boneLowestY, getWorldContactPoints } from '../dist/esm/figure.js';
import { v3Add, v3Dist, m3MulVec } from '../dist/esm/math.js';
import { loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();
const head = (fk) => bodyVolumes(fk)[0].c;
const palm = (fk, hand) => v3Add(fk.worldPos[hand], m3MulVec(fk.worldRot[hand], [0, -0.055, 0]));
const at = (s, i) => s.sampleAt(s.poseTimes[i].time).fk;

function seated(id, fps) {
  const s = solveMove(normalizeMove(moves.find((m) => m.id === id)), { fps });
  const result = checkSolvedMove(s);
  assert.deepEqual([...result.errors, ...result.warnings], []);
  for (const { fk } of s.frames) {
    assert.ok(Math.abs(boneLowestY(fk, 'hips') - 0.45) < 0.001, id);
    for (const foot of ['footL', 'footR']) {
      assert.ok(v3Dist(fk.worldPos[foot], s.frames[0].fk.worldPos[foot]) < 0.001, id);
      for (const p of getWorldContactPoints(fk, [foot]).slice(0, 4)) assert.ok(Math.abs(p.pos[1]) < 0.001, id);
    }
  }
  return s;
}

test('the seated twist reaches the opposite knee and the top of the backrest on each side', () => {
  for (const fps of [15, 30, 60]) {
    const s = seated('seated-spinal-twist', fps);
    for (const [i, side, across] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      // the 1.3 second entrance falls halfway between samples at 15 Hz
      const start = contactOrigin(at(s, i), 'supportHand' + side);
      assert.ok(Math.abs(start[1] - 0.942) < 0.002);
      const fk = s.sampleAt(s.poseTimes[i].time + 0.1).fk;
      const [x, y, z] = contactOrigin(fk, 'supportHand' + side);
      assert.ok(Math.abs(y - 0.942) < 0.001 && Math.abs(z + 0.315) <= 0.021 && Math.abs(x) < 0.245);
      assert.ok(v3Dist(fk.worldPos['knee' + side], palm(fk, 'hand' + across)) < 0.105);
    }
  }
});

test('the extension keeps both hands behind the head as the upper back meets the chair', () => {
  const s = seated('chair-back-extension');
  for (const { fk } of s.frames) {
    for (const hand of ['handL', 'handR']) {
      const p = palm(fk, hand);
      assert.ok(p[2] < head(fk)[2] && Math.abs(v3Dist(p, head(fk)) - 0.172) < 0.001);
    }
  }
  const back = Math.min(...getWorldContactPoints(at(s, 1), ['spine']).map((p) => p.pos[2]));
  assert.ok(Math.abs(back + 0.294) < 0.002);
});

test('a chin nod tips the head forward without shrugging or moving the hands', () => {
  const s = seated('chair-neck-nod');
  const start = head(at(s, 0)), down = head(at(s, 1));
  assert.ok(down[1] < start[1] - 0.05 && down[2] > start[2] + 0.12);
  assert.ok(v3Dist(start, head(at(s, 2))) < 0.001);
  for (const { fk } of s.frames) {
    for (const b of ['armL', 'armR', 'handL', 'handR']) {
      assert.ok(v3Dist(fk.worldPos[b], s.frames[0].fk.worldPos[b]) < 0.001);
    }
  }
});
