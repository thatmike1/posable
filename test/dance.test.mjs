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
