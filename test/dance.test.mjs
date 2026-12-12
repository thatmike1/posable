import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, pointOn } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, m3Transpose, v3Dist, v3Sub } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));

function relativeToChest(fk, point, from) {
  return m3MulVec(m3Transpose(fk.worldRot.spine), v3Sub(point, from));
}

test('the wave travels from the fingertips across both shoulders and back in four beats', () => {
  const s = solve('dance-arm-wave');
  assert.ok(Math.abs(s.duration - 4 * 60 / byId(moves, s.move.id).bpm) < 0.01);
  const crest = [
    fk => pointOn(fk, 'handL', [0, -0.116, 0])[1],
    ...['handL', 'elbowL', 'armL', 'armR', 'elbowR', 'handR'].map(bone => fk => fk.worldPos[bone][1]),
    fk => pointOn(fk, 'handR', [0, -0.116, 0])[1],
  ];
  for (const direction of [0, 1]) {
    const half = s.frames.filter(f => f.time >= direction * s.duration / 2 && f.time <= (direction + 1) * s.duration / 2);
    let last = -Infinity;
    for (const height of direction ? crest.slice().reverse() : crest) {
      const highest = half.reduce((a, b) => height(a.fk) > height(b.fk) ? a : b);
      assert.ok(height(highest.fk) - Math.min(...half.map(f => height(f.fk))) > 0.06);
      assert.ok(highest.time > last + 0.08);
      last = highest.time;
    }
  }
});

test('the twist turns the hips and shoulders in opposite directions over two stationary feet', () => {
  const s = solve('dance-twist-gentle'), start = measure(s.frames[0]).points;
  for (const f of s.frames) {
    const p = measure(f).points;
    for (const edge of ['toeL', 'toeR', 'heelL', 'heelR']) assert.ok(v3Dist(p[edge], start[edge]) < 0.001);
  }
  for (const [i, sign] of [[0, 1], [1, -1]]) {
    const { worldRot } = s.sampleAt(s.poseTimes[i].time).fk;
    assert.ok(worldRot.hips[2] * sign > 0.25 && worldRot.spine[2] * sign < -0.25);
  }
});

test('one swimming arm reaches forward while the other recovers at the side', () => {
  for (const id of ['dance-the-swim', 'funny-air-swim']) {
    const s = solve(id);
    for (const [i, reach, recover, sign] of [[0, 'L', 'R', 1], [1, 'R', 'L', -1]]) {
      const start = s.sampleAt(i * s.duration / 2), mid = s.sampleAt((i + 0.5) * s.duration / 2);
      const a = measure(start).points, b = measure(mid).points;
      assert.ok(a['palm' + reach][1] > a.head[1] + 0.1);
      assert.ok(start.fk.worldRot.neck[2] * sign < -0.65);
      const pulling = relativeToChest(mid.fk, b['palm' + reach], b['arm' + reach]);
      const returning = relativeToChest(mid.fk, b['palm' + recover], b['arm' + recover]);
      assert.ok(pulling[2] > 0.55 && returning[0] * sign < -0.3);
    }
  }
});

function fixedShoes(solved) {
  const start = measure(solved.frames[0]).points;
  for (const frame of solved.frames) {
    const p = measure(frame).points;
    for (const key of ['heelL', 'heelR', 'toeL', 'toeR']) assert.ok(v3Dist(start[key], p[key]) < 0.001);
  }
}

test('the disco point goes from an overhead diagonal across to the other hip, switching after eight', () => {
  for (const [id, reps] of [['dance-disco-point', 16], ['funny-disco-point', 1]]) {
    const s = solve(id);
    fixedShoes(s);
    assert.equal(s.poseTimes.length, 2 * reps);
    assert.ok(Math.abs(s.duration - 2 * reps * 60 / byId(moves, id).bpm) < 0.01);
    for (const [i, pose] of s.poseTimes.entries()) {
      const p = measure(s.sampleAt(pose.time)).points;
      const [active, rest, sign] = i < 16 ? ['R', 'L', -1] : ['L', 'R', 1];
      const tip = p['index' + active];
      const [x, y] = v3Sub(tip, p['hand' + active]);
      const direction = i % 2 ? -1 : 1;
      assert.ok(direction * x * sign > 0.08 && direction * y > 0.12);
      assert.ok(v3Dist(tip, p['middle' + active]) > 0.1);
      assert.ok(i % 2 ? tip[1] < p.hips[1] - 0.08 : tip[1] > p.head[1] + 0.24);
      assert.ok(p.hips[0] * direction * sign > 0.05);
      assert.ok(v3Dist(v3Sub(p['palm' + rest], p.hips), [-sign * 0.17, 0.04, 0.01]) < 0.04);
    }
  }
});

test('both floss dances send straight arms against the hips and pass on both sides of the waist', () => {
  for (const id of ['dance-floss-gentle', 'funny-floss']) {
    const s = solve(id);
    fixedShoes(s);
    const behind = new Set();
    for (const { time } of s.poseTimes) {
      const p = measure(s.sampleAt(time)).points;
      if (Math.abs(p.hips[0]) < 0.01) continue;
      const sway = Math.sign(p.hips[0]);
      for (const side of ['L', 'R']) {
        const [x, , z] = v3Sub(p['palm' + side], p.hips);
        assert.ok(x * sway < -0.05 && Math.abs(z) > 0.25);
        assert.ok(v3Dist(p['arm' + side], p['hand' + side]) > 0.53);
        if (z < 0) behind.add(side);
      }
    }
    assert.equal(behind.size, 2);
  }
});
