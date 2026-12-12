import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackFeet, trackGap, trackPoint } from 'posable/author';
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

test('the grapevine steps across behind, steps wide, then brings the feet together in both directions', () => {
  const s = travel('grapevine');
  assert.equal(s.poseTimes.length, 8);
  assert.ok(trackFeet(s.frames).maxGap.metres < 0.085);
  for (const [i, lead, cross, sign] of [[0, 'L', 'R', 1], [4, 'R', 'L', -1]]) {
    const start = key(s, i), out = key(s, i + 1), behind = key(s, i + 2);
    const wide = key(s, i + 3), finish = key(s, (i + 4) % 8);
    const front = 'foot' + lead, back = 'foot' + cross;
    const focus = s.sampleAt(s.poseTimes[i + 2].time).focusWeights;
    assert.ok(focus[back] > 0.99 && !focus[front]);
    assert.ok(out.palmL[0] - out.palmR[0] > behind.palmL[0] - behind.palmR[0] + 0.5);
    assert.ok((finish.hips[0] - start.hips[0]) * sign > 0.75);
    assert.ok((out[front][0] - start[front][0]) * sign > 0.2 && v3Dist(start[back], out[back]) < 0.001);
    assert.ok((behind[back][0] - behind[front][0]) * sign > 0.12);
    assert.ok(behind[back][2] < behind[front][2] - 0.25);
    assert.ok((wide[front][0] - wide[back][0]) * sign > 0.4 && v3Dist(wide[back], behind[back]) < 0.001);
    assert.ok(v3Dist(finish[front], finish[back]) < 0.21);
  }
  assert.ok(trackGap(s.frames, ['kneeL', 'footL'], ['kneeR', 'footR']).distance.min.metres > 0.11);
});

test('the low shuffle takes three steps each way and never crosses the feet', () => {
  const s = travel('lateral-shuffle-low'), feet = trackFeet(s.frames);
  assert.ok(feet.maxGap.metres < 0.08);
  assert.ok(trackPoint(s.frames, 'hips').y.max.metres < 0.89);
  assert.ok(trackPoint(s.frames, 'footL', 'footR').x.min.metres > 0.22);
  for (const side of ['footL', 'footR']) {
    const landings = feet[side].contacts.map(({ start }) => measure(s.sampleAt(start)).points[side][0]);
    assert.equal(landings.length, 7);
    for (let i = 1; i < landings.length; i++) {
      const direction = i < 4 ? 1 : -1;
      assert.ok(direction * (landings[i] - landings[i - 1]) > 0.18);
    }
  }
});
