import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, pointOn, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = ['L', 'R'];

function stableBase(s) {
  assert.ok(trackPoint(s.frames, 'hips').distance.max.metres < 0.001);
  for (const foot of ['heelL', 'heelR', 'toeL', 'toeR']) {
    const p = trackPoint(s.frames, foot);
    assert.ok(p.distance.max.metres < 0.001 && Math.abs(p.y.max.metres) < 0.001, s.move.id);
  }
}

test('the shoulder blades squeeze for three seconds as the forearms stay level', () => {
  for (const id of ['scapular-squeeze', 'chair-scapular-squeeze']) {
    const s = solve(id);
    stableBase(s);
    const start = key(s, 0), end = key(s, 1);
    assert.equal(s.poseTimes[1].holdEnd - s.poseTimes[1].time, 3);
    assert.ok(v3Dist(start.armL, start.armR) - v3Dist(end.armL, end.armR) > 0.05);
    for (const side of sides) {
      const elbow = 'elbow' + side, hand = 'hand' + side;
      assert.ok(start[elbow][2] - end[elbow][2] > 0.2);
      for (const { fk: { worldPos: p } } of s.frames) {
        assert.ok(Math.abs(p[hand][1] - p[elbow][1]) < 0.02);
        assert.ok(Math.abs(p[elbow][0]) < 0.26);
      }
    }
  }
});

test('both W squeezes begin level at the shoulders, pull down and back, and hold one second', () => {
  for (const id of ['w-squeeze', 'chair-w-squeeze']) {
    const s = solve(id);
    stableBase(s);
    assert.equal(s.poseTimes[1].holdEnd - s.poseTimes[1].time, 1);
    const start = key(s, 0), end = key(s, 1);
    for (const side of sides) {
      const elbow = 'elbow' + side, hand = 'hand' + side;
      assert.ok(Math.abs(start[elbow][1] - start['arm' + side][1]) < 0.002);
      assert.ok(start[hand][1] - start[elbow][1] > 0.249);
      assert.ok(start[elbow][2] - end[elbow][2] > 0.12 && start[elbow][1] - end[elbow][1] > 0.22);
      assert.ok(end[hand][1] - end[elbow][1] > 0.20);
    }
  }
});

test('the hands meet behind the back before the chest opens and clear the seat', () => {
  for (const id of ['chest-opener-clasp', 'chair-chest-opener']) {
    const s = solve(id);
    stableBase(s);
    const start = key(s, 0), end = key(s, 1);
    const join = s.poseTimes[0].via[0].time;
    const release = s.poseTimes[1].via[0].time;
    const clasp = measure(s.sampleAt(join)).points;
    assert.ok(v3Dist(start.palmL, start.palmR) > 0.35);
    assert.ok(clasp.palmL[2] - end.palmL[2] > 0.12 && clasp.palmL[1] - end.palmL[1] > 0.02);
    for (const frame of s.frames) {
      const { points: p, lowestY } = measure(frame);
      if (frame.time >= join && frame.time <= release) {
        assert.ok(v3Dist(p.palmL, p.palmR) < 0.005);
      }
      if (s.move.seated) {
        assert.equal(s.move.support, 'stool');
        assert.ok(Math.min(lowestY.handL, lowestY.handR) > 0.45);
      }
    }
  }
});

test('the self-hug grips the opposite shoulders before rounding and tucking the chin', () => {
  for (const id of ['self-hug', 'chair-upper-back-stretch']) {
    const s = solve(id);
    stableBase(s);
    assert.equal(s.armCorrection, undefined);
    const start = key(s, 0), end = key(s, 1);
    assert.ok(end.head[1] < start.head[1] - 0.05 && end.head[2] > start.head[2] + 0.18);
    const hugged = s.frames.filter(f => f.time >= s.poseTimes[0].via[0].time && f.time <= s.poseTimes[1].via[0].time);
    assert.ok(hugged.length > 100);
    for (const f of hugged) {
      const { points: p } = measure(f);
      assert.ok(v3Dist(p.palmL, p.armR) < 0.082 && v3Dist(p.palmR, p.armL) < 0.082);
      assert.ok(p.elbowR[1] - p.elbowL[1] > 0.17);
    }
  }
});

test('each cross-body stretch supports a straight arm just above the elbow', () => {
  for (const id of ['cross-body-stretch', 'chair-cross-body-stretch']) {
    const s = solve(id);
    stableBase(s);
    assert.equal(s.armCorrection, undefined);
    for (const [i, side, other] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      const [arm, elbow, hand, palm] = ['arm' + side, 'elbow' + side, 'hand' + side, 'palm' + other];
      const p = key(s, i);
      assert.ok(v3Dist(p[arm], p[hand]) > 0.539);
      assert.ok(p[arm][0] * p[hand][0] < 0 && Math.abs(p[hand][1] - p[arm][1]) < 0.02);
      assert.ok(v3Dist(p[elbow], p[palm]) < 0.085 && v3Dist(p[arm], p[palm]) < 0.25);
      const grip = trackPoint([s.sampleAt(s.poseTimes[i].time)], palm, [arm, elbow]);
      assert.ok(grip.distance.min.metres > 0.05 && grip.distance.max.metres < 0.06);
    }
  }
});

const folded = ['standing-trunk-twist', 'chair-twist', 'hip-hinge-arms-crossed', 'chair-hip-hinge', 'chair-lean-back-hold'];

test('folded arms stay across the chest throughout the turn or hinge', () => {
  for (const id of folded) {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined, id);
    for (const [hand, other] of [['L', 'R'], ['R', 'L']]) {
      const grip = trackPoint(s.frames, 'palm' + hand, ['arm' + other, 'elbow' + other]);
      assert.ok(grip.distance.min.metres >= 0.06 && grip.distance.max.metres < 0.10, id);
      for (const part of ['toe', 'heel']) {
        assert.ok(trackPoint(s.frames, part + hand).distance.max.metres < 0.001, id);
      }
    }
    const p = key(s, 0);
    assert.ok(p.elbowR[1] > p.elbowL[1] + 0.11 && p.elbowR[1] < p.armR[1] - 0.09);
  }
});

test('twists keep the pelvis facing forward while hinges move the hips and head', () => {
  for (const id of folded.slice(0, 2)) {
    const s = solve(id);
    stableBase(s);
    for (const [i, sign] of [[1, 1], [3, -1]]) {
      const p = key(s, i);
      assert.ok(Math.abs(p.legL[2] - p.legR[2]) < 0.001);
      assert.ok(sign * (p.armR[2] - p.armL[2]) > 0.24);
    }
  }
  for (const id of folded.slice(2)) {
    const s = solve(id);
    const start = key(s, 0), end = key(s, 1);
    if (id === 'chair-lean-back-hold') {
      assert.equal(s.poseTimes[1].holdEnd - s.poseTimes[1].time, 3);
      assert.ok(end.head[2] < start.head[2] - 0.19);
    } else {
      assert.ok(end.head[2] > start.head[2] + 0.33);
      if (!s.move.seated) assert.ok(end.hips[2] < start.hips[2] - 0.14);
    }
  }
});

test('open-close swings alternate which arm crosses on top', () => {
  const s = solve('open-close-swings');
  stableBase(s);
  for (const [i, sign] of [[1, 1], [3, -1]]) {
    const open = key(s, i - 1), across = key(s, i);
    assert.ok(open.palmL[0] - open.palmR[0] > 1.5);
    assert.ok(across.palmR[0] - across.palmL[0] > 0.35);
    assert.ok(sign * (across.palmL[1] - across.palmR[1]) > 0.18);
  }
});

test('the wood chop keeps the hands together from above each shoulder to the opposite knee', () => {
  const s = solve('diagonal-wood-chop');
  assert.ok(trackPoint(s.frames, 'palmL', 'palmR').distance.max.metres < 0.001);
  for (const [i, side, sign] of [[0, 'R', 1], [2, 'L', -1]]) {
    const top = key(s, i), bottom = key(s, i + 1);
    assert.ok(top.palmL[1] > top.head[1] + 0.12 && top.palmL[0] * sign > 0.25);
    assert.ok(v3Dist(bottom.palmL, bottom['knee' + side]) < 0.15);
    assert.ok(top.hips[1] - bottom.hips[1] > 0.19);
    assert.ok(trackPoint(s.frames, 'heel' + side).distance.max.metres < 0.001);
  }
});

test('both overhead bends keep a distinct hand shape as the torso leans each way', () => {
  for (const id of ['standing-crescent-side-bend', 'overhead-side-stretch-clasped']) {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined);
    for (const foot of ['heelL', 'heelR', 'toeL', 'toeR']) {
      assert.ok(trackPoint(s.frames, foot).distance.max.metres < 0.001);
    }
    const clasp = id === 'overhead-side-stretch-clasped';
    const palms = trackPoint(s.frames, 'palmL', 'palmR').distance;
    const wrists = trackPoint(s.frames, 'handL', 'handR').distance;
    assert.ok(palms.max.metres < (clasp ? 0.058 : 0.002));
    assert.ok(Math.abs(wrists.min.metres - (clasp ? 0.158 : 0.051)) < 0.005);
    assert.ok(wrists.max.metres - wrists.min.metres < 0.001);
    for (const side of sides) {
      const above = trackPoint(s.frames, 'palm' + side, 'head').y;
      assert.ok(above.min.metres > 0.27);
    }
    assert.ok(key(s, 1).palmL[0] < -0.32 && key(s, 3).palmR[0] > 0.32);
  }
});

test('the seated reach joins both hands before raising them for a five-second hold', () => {
  const s = solve('chair-reach-up-stretch');
  stableBase(s);
  assert.equal(s.armCorrection, undefined);
  const [start, top] = s.poseTimes;
  assert.ok(Math.abs(top.holdEnd - top.time - 5) < 0.001);
  assert.ok(key(s, 1).palmL[1] > key(s, 1).head[1] + 0.3);
  const joined = s.frames.filter(f => f.time >= start.via[1].time && f.time <= top.via[2].time);
  const gap = trackPoint(joined, 'palmL', 'palmR').distance;
  assert.ok(gap.max.metres < 0.058 && gap.min.metres > 0.044);
  assert.ok(v3Dist(key(s, 0).palmL, key(s, 0).palmR) > 0.6);
});

test('the C curve reaches forward with the hands together while tucking the chin', () => {
  const s = solve('standing-c-curve'), start = key(s, 0), end = key(s, 1);
  assert.equal(s.armCorrection, undefined);
  assert.ok(end.head[1] < start.head[1] - 0.11 && end.head[2] > start.head[2] + 0.2);
  assert.ok(end.palmL[2] > start.palmL[2] + 0.13);
  const wrists = trackPoint(s.frames, 'handL', 'handR').distance;
  assert.ok(wrists.min.metres > 0.15 && wrists.max.metres < 0.16);
  assert.ok(trackPoint(s.frames, 'palmL', 'palmR').distance.max.metres < 0.05);
});

test('side bends and hip shifts move different joints while the hands stay on the waist', () => {
  const bend = solve('hands-on-hips-side-bend');
  const stretch = solve('hip-shift-side-stretch');
  const shift = solve('hip-side-shift');
  for (const s of [bend, stretch, shift]) {
    assert.equal(s.armCorrection, undefined);
    for (const side of sides) {
      for (const point of ['heel', 'toe']) {
        assert.ok(trackPoint(s.frames, point + side).distance.max.metres < 0.001);
      }
      const marker = [side === 'L' ? 0.168 : -0.168, 0.041, 0.018];
      for (const f of s.frames) {
        const waist = pointOn(f.fk, 'hips', marker);
        assert.ok(v3Dist(measure(f).points['palm' + side], waist) < 0.003);
      }
    }
  }
  stableBase(bend);
  assert.ok(key(bend, 1).head[0] < -0.21 && key(bend, 3).head[0] > 0.21);
  for (const [i, sign] of [[1, 1], [3, -1]]) {
    const { hips, head } = key(stretch, i);
    assert.ok(hips[0] * sign > 0.12 && head[0] * sign < -0.06);
  }
  assert.ok(trackPoint(shift.frames, 'hips').distance.max.metres > 0.14);
  for (const point of ['head', 'armL', 'armR']) {
    assert.ok(trackPoint(shift.frames, point).distance.max.metres < 0.004);
  }
});

test('the standing bend slides one hand down the thigh while reaching over the head', () => {
  const s = solve('standing-side-bend-reach');
  assert.equal(s.armCorrection, undefined);
  for (const [i, high, low, sign] of [[0, 'L', 'R', -1], [2, 'R', 'L', 1]]) {
    const start = s.poseTimes[i].time, stop = s.poseTimes[i + 2]?.time ?? s.duration;
    const frames = s.frames.filter(f => f.time >= start && f.time <= stop);
    const gap = trackPoint(frames, 'palm' + low, ['leg' + low, 'knee' + low]).distance;
    assert.ok(gap.min.metres > 0.08 && gap.max.metres < 0.10);
    const p = key(s, i + 1);
    assert.ok(key(s, i)['palm' + low][1] - p['palm' + low][1] > 0.12);
    assert.ok(p['palm' + high][1] > p.head[1] + 0.32);
    assert.ok((p['palm' + high][0] - p.head[0]) * sign > 0.08);
  }
});
