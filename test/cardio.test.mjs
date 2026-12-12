import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

// for each down, up, down sequence measure both edges of the supporting shoe.
function alternating(s, inspect) {
  for (const [i, leg, support] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
    const first = s.poseTimes[i - 1].time, last = s.poseTimes[i + 1]?.time ?? s.duration;
    const turn = s.frames.filter(f => f.time >= first && f.time <= last);
    for (const point of ['heel' + support, 'toe' + support]) {
      const shoe = trackPoint(turn, point);
      assert.ok(Math.abs(shoe.y.max.metres) < 0.001 && shoe.distance.max.metres < 0.001, s.move.id);
    }
    const p = key(s, i);
    if (!s.move.seated) {
      const foot = p['foot' + support];
      assert.ok(Math.abs(p.balance[0] - foot[0]) < 0.04, s.move.id);
      assert.ok(p.balance[2] > foot[2] - 0.05 && p.balance[2] < foot[2] + 0.145, s.move.id);
    }
    inspect(leg, support, p, i, turn);
  }
}

test('the side crunch brings the same elbow down, the cross crunch and bicycle bring the opposite one', () => {
  for (const [id, reach] of [
    ['chair-knee-drive-twist', 0.21], ['standing-bicycle-crunch', 0.21],
    ['standing-cross-crunch', 0.115], ['standing-side-crunch', 0.14],
  ]) {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined, id);
    for (const palm of ['palmL', 'palmR']) {
      const d = trackPoint(s.frames, palm, 'head').distance;
      assert.ok(d.min.metres > 0.14 && d.max.metres < 0.17, id);
    }
    alternating(s, (leg, support, p) => {
      const knee = p['knee' + leg], side = id === 'standing-side-crunch';
      const near = p['elbow' + (side ? leg : support)];
      const far = p['elbow' + (side ? support : leg)];
      assert.ok(v3Dist(knee, near) < reach && v3Dist(knee, far) > 0.6, id);
      assert.ok(near[1] > knee[1] && knee[1] > p.hips[1] + 0.07, id);
      if (side) assert.ok(Math.abs(knee[0] - p.hips[0]) > 0.4);
    });
  }
});

const marches = ['march-in-place', 'knee-lift-march', 'high-knee-march', 'twist-march', 'standing-climber', 'power-walk-arms-up'];

test('each march passes through two flat feet and stays over its supporting shoe at the peak', () => {
  for (const id of marches) {
    const s = solve(id);
    assert.equal(s.poseTimes.length, 2);
    let touch = 0;
    for (const f of s.frames) {
      const { points: p } = measure(f);
      const heights = ['L', 'R'].map(side => Math.max(Math.abs(p['heel' + side][1]), Math.abs(p['toe' + side][1])));
      assert.ok(Math.min(...heights) < 0.001, id);
      if (Math.max(...heights) < 0.001) touch++;
    }
    assert.ok(touch >= 2, id);
    for (const [i, lift, land] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
      // the climber opens with the right knee up.
      const p = key(s, id === 'standing-climber' ? 1 - i : i), foot = p['foot' + land];
      assert.ok(Math.abs(p.balance[0] - foot[0]) < 0.035, id);
      assert.ok(p['heel' + lift][1] > 0.07 && Math.abs(p['heel' + land][1]) < 0.001, id);
    }
  }
});

test('the first three marches raise the knee progressively higher and pump the opposite arm', () => {
  let last = -Infinity;
  for (const id of marches.slice(0, 3)) {
    const s = solve(id), p = key(s, 0), other = key(s, 1);
    assert.ok(p.palmR[2] > p.palmL[2] + 0.44 && other.palmL[2] > other.palmR[2] + 0.44);
    const height = p.kneeL[1] - p.hips[1];
    assert.ok(height > last + 0.08 && height < 0.04);
    last = height;
  }
  assert.ok(last > -0.02);
});

test('the twist turns toward the knee, the climber reaches across sides and the power walk presses both fists', () => {
  const turn = solve('twist-march'), climb = solve('standing-climber'), press = solve('power-walk-arms-up');
  for (const [i, side, opposite, sign] of [[0, 'L', 'R', 1], [1, 'R', 'L', -1]]) {
    const twist = key(turn, i), ladder = key(climb, 1 - i);
    for (const palm of [twist.palmL, twist.palmR]) {
      assert.ok((palm[0] - twist.hips[0]) * sign > 0.09 && palm[2] > twist.hips[2] + 0.25);
    }
    assert.ok(ladder['palm' + opposite][1] > ladder.head[1] + 0.3);
    assert.ok(ladder['palm' + side][1] < ladder.head[1] - 0.2 && ladder['knee' + side][1] > ladder.hips[1] - 0.13);
    const rest = key(press, 0), high = key(press, 1);
    assert.ok(v3Dist(rest['palm' + side], rest['arm' + side]) < 0.175);
    assert.ok(high['palm' + side][1] > high.head[1] + 0.35);
  }
});

test('the standing knee raise pauses at hip height with hands on the waist', () => {
  const s = solve('standing-knee-raise');
  alternating(s, (leg, support, p, i) => {
    assert.ok(Math.abs(p['knee' + leg][1] - p.hips[1]) < 0.02);
    assert.ok(s.poseTimes[i].holdEnd - s.poseTimes[i].time > 0.5);
  });
  for (const palm of ['palmL', 'palmR']) {
    const d = trackPoint(s.frames, palm, 'hips');
    assert.ok(d.distance.min.metres > 0.15 && d.distance.max.metres < 0.19);
    assert.ok(d.z.max.metres < 0.04);
  }
});

test('each seated marching arm swings past the opposite knee as it rises', () => {
  const s = solve('chair-march');
  alternating(s, (leg, support, p) => {
    assert.ok(p['knee' + leg][1] > p.hips[1] + 0.12);
    assert.ok(p['palm' + support][2] > p['knee' + leg][2] + 0.12);
    assert.ok(p['palm' + leg][2] < p.hips[2] - 0.09);
  });
});

test('the standing and seated pull-downs bring both palms from overhead to just above the raised knee', () => {
  for (const id of ['chair-knee-lift-arms-up', 'knee-lift-pull-down']) {
    const s = solve(id);
    alternating(s, (leg, support, p, i) => {
      const knee = p['knee' + leg], start = key(s, i - 1);
      for (const palm of ['palmL', 'palmR']) {
        assert.ok(start[palm][1] > start.head[1] + 0.28);
        assert.ok(p[palm][1] > knee[1] + 0.09 && p[palm][1] < knee[1] + 0.135);
        assert.ok(v3Dist(p[palm], knee) < 0.18);
      }
    });
  }
});

test('waypoints keep the active side highlighted through a knee lift', () => {
  for (const id of ['standing-knee-raise', 'knee-lift-pull-down', 'chair-knee-lift-arms-up', 'cross-knee-tap']) {
    const s = solve(id);
    for (const [i, lift, other] of [[0, 'L', 'R'], [2, 'R', 'L']]) {
      const first = s.poseTimes[i].time, last = s.poseTimes[i + 1].time;
      for (const frame of s.frames.filter(f => f.time >= first && f.time <= last)) {
        const w = frame.focusWeights;
        if (id !== 'standing-knee-raise') assert.ok(w['hand' + other] > 0.99, id);
        if (id !== 'cross-knee-tap') assert.ok(w['knee' + lift] > 0.99, id);
        assert.ok(!w['knee' + other], id);
      }
    }
  }
  for (const frame of solve('twist-march').frames) {
    assert.ok(frame.focusWeights.spine > 0.99);
  }
});
