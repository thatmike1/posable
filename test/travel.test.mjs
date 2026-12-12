import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackFeet, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

function travel(id, maxSlide = 0.02) {
  const move = byId(moves, id);
  const s = solveMove(normalizeMove(move)), gait = trackFeet(s.frames);
  assert.equal(gait.offFloor, 0, id);
  for (const foot of [gait.footL, gait.footR]) {
    assert.ok(foot.maxLift.metres > 0.05, id);
    assert.ok(foot.maxSlide.travel < maxSlide, id);
  }
  if (move.bpm) assert.ok(Math.abs(s.duration - s.poseTimes.length * 60 / move.bpm) < 0.01, id);
  return s;
}

test('the palms meet at chest height on the same beat that the trailing toes touch down', () => {
  for (const id of ['step-touch-clap', 'dance-step-touch-clap']) {
    const s = travel(id);
    assert.equal(s.armCorrection, undefined);
    for (const [i, foot, sign] of [[1, 'R', 1], [3, 'L', -1]]) {
      const open = key(s, i - 1), clap = key(s, i);
      assert.ok(open.palmL[0] - open.palmR[0] > 1.2);
      assert.ok(open.footL[0] - open.footR[0] > 0.45);
      assert.ok(v3Dist(clap.palmL, clap.palmR) < 0.004);
      assert.ok(clap.palmL[1] > clap.hips[1] + 0.35 && clap.palmL[1] < clap.head[1] - 0.2);
      assert.ok(clap.hips[0] * sign > 0.16 && clap.footL[0] - clap.footR[0] < 0.21);
      assert.ok(Math.abs(clap['toe' + foot][1]) < 0.001 && clap['heel' + foot][1] > 0.05);
    }
  }
});

test('the two-step swings the arms while the wide side step opens them together', () => {
  const two = travel('dance-two-step'), side = travel('side-step-arm-swing');
  for (const s of [two, side]) {
    const x = trackPoint(s.frames, 'hips').x;
    assert.ok(x.min.metres < -0.17 && x.max.metres > 0.17);
  }
  for (const [i, sign] of [[1, 1], [3, -1]]) {
    const swing = key(two, i), out = key(side, i), closed = key(side, i - 1);
    assert.ok((swing.palmR[2] - swing.palmL[2]) * sign > 0.24);
    assert.ok(swing.footL[0] - swing.footR[0] < 0.21);
    assert.ok(out.palmL[0] - out.palmR[0] > 1.55 && out.footL[0] - out.footR[0] > 0.53);
    assert.ok(closed.palmL[0] - closed.palmR[0] < 0.64 && closed.footL[0] - closed.footR[0] < 0.21);
  }
});
