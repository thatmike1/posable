import test from 'node:test';
import assert from 'node:assert/strict';
import { HAND_SHAPES, normalizeMove, solveMove } from 'posable';
import { measure, pointOn } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = (id, fps = 30) => solveMove(normalizeMove(byId(moves, 'funny-' + id)), { fps });
const points = frame => measure(frame).points;
const at = (s, i) => s.sampleAt(s.poseTimes[i].time);

test('the bow sweeps an arm out and brings the palm to the belly with the other arm behind', () => {
  const s = solve('grand-bow');
  const open = points(at(s, 1));
  assert.ok(open.palmR[0] < -0.75 && open.palmR[1] > open.armR[1]);
  assert.equal(s.move.loop, false);
  assert.equal(s.armCorrection, undefined);
  for (const f of s.frames.filter(f => f.time >= s.poseTimes[2].time)) {
    const p = points(f);
    assert.ok(v3Dist(p.palmR, pointOn(f.fk, 'spine', [0, 0.073, 0.11])) < 0.01);
    assert.ok(p.palmL[2] < p.hips[2] - 0.11 && p.head[2] > p.hips[2] + 0.55);
  }
});

test('the closed fist drives down as the opposite knee lifts over a single planted foot', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('it-compiles-fist-pump', fps);
    const start = points(at(s, 0)), up = points(at(s, 1)), down = points(at(s, 2));
    assert.ok(Math.abs(start.palmR[1] - start.armR[1]) < 0.1);
    assert.ok(up.palmR[1] > up.head[1] + 0.35 && down.palmR[1] < down.armR[1] - 0.15);
    assert.ok(down.toeL[1] > 0.32 && down.kneeL[1] > down.hips[1] - 0.08);
    for (const f of s.frames) {
      const p = points(f);
      assert.deepEqual(f.fingers.R, HAND_SHAPES.fist);
      for (const edge of ['heelR', 'toeR']) assert.ok(v3Dist(start[edge], p[edge]) < 0.001);
      if (f.declaredContacts.includes('footL')) assert.ok(Math.abs(p.toeL[1]) < 0.001);
    }
  }
});

test('both hands stop level over an imaginary keyboard as the head shakes from side to side', () => {
  const s = solve('keyboard-smash');
  const start = points(at(s, 0));
  assert.ok(at(s, 0).fk.worldRot.neck[2] > 0.35 && at(s, 2).fk.worldRot.neck[2] < -0.35);
  for (const i of [1, 3]) {
    const low = points(at(s, i));
    for (const side of ['L', 'R']) {
      const p = low['palm' + side];
      assert.ok(p[1] > 0.70 && p[1] < 0.76 && Math.abs(p[0]) < 0.15);
      assert.ok(start['palm' + side][1] > p[1] + 0.45);
      assert.ok(low['middle' + side][2] > p[2] + 0.1);
    }
  }
  for (const frame of s.frames) assert.ok(v3Dist(points(frame).hips, start.hips) < 0.001);
});

test('the hands lag behind the shoulders during the loose shake', () => {
  const s = solve('wet-dog-shake', 60);
  const reach = (p, bone) => p[bone + 'L'][2] - p[bone + 'R'][2];
  for (const [i, sign] of [[0, -1], [1, 1]]) {
    const f = points(at(s, i));
    const neutral = points(s.sampleAt(s.poseTimes[i].via[0].time));
    assert.ok(sign * reach(f, 'palm') > 0.6 && sign * reach(f, 'arm') > 0.1);
    assert.ok(Math.abs(reach(neutral, 'arm')) < 0.01);
    assert.ok(sign * reach(neutral, 'hand') > 0.12);
  }
});

test('the moonwalk slides one flat foot back past the weighted toe and swaps without drifting', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('moonwalk', fps);
    for (let step = 0; step < 4; step++) {
      const standing = step % 2 ? 'R' : 'L', moving = step % 2 ? 'L' : 'R';
      const first = points(at(s, step)), last = points(at(s, step + 1));
      const { time, via } = s.poseTimes[step];
      const end = s.poseTimes[step + 1].time;
      assert.ok(first['heel' + standing][1] > 0.15 && last['heel' + moving][1] > 0.15);
      assert.ok(last['toe' + moving][0] < first['toe' + moving][0] - 0.39);
      let previous = first['toe' + moving][0];
      for (const f of s.frames.filter(f => f.time >= time - 1e-6 && f.time <= end + 1e-6)) {
        const p = points(f);
        const toe = p['toe' + moving];
        assert.ok(v3Dist(first['toe' + standing], p['toe' + standing]) < 0.001);
        assert.ok(toe[0] <= previous + 0.001 && Math.abs(toe[1]) < 0.001);
        if (f.time <= via[1].time + 1e-6) assert.ok(Math.abs(p['heel' + moving][1]) < 0.001);
        else assert.ok(v3Dist(last['toe' + moving], toe) < 0.001);
        previous = toe[0];
      }
    }
    const finish = points(at(s, 5));
    assert.ok(finish.heelR[1] > 0.12 && finish.heelL[1] > 0.12 && finish.palmL[1] > finish.head[1]);
  }
});
