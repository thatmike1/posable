import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist, v3Dot, v3Norm, v3Scale, v3Sub } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = [[1, 'L', 'R', 1], [3, 'R', 'L', -1]];
const warriors = ['warrior-2', 'reverse-warrior-gentle', 'extended-side-angle-gentle'];

function relative(point, from, to) {
  const axis = v3Norm(v3Sub(to, from));
  const reach = v3Sub(point, from), along = v3Dot(reach, axis);
  return { along, gap: v3Dist(reach, v3Scale(axis, along)) };
}

test('wide yoga turns lift one forefoot at a time around two fixed heels', () => {
  for (const id of [...warriors, 'triangle-pose']) {
    const s = solve(id);
    const start = key(s, 0);
    for (const f of s.frames) {
      const { points: p } = measure(f);
      assert.ok(v3Dist(start.heelL, p.heelL) < 0.001 && v3Dist(start.heelR, p.heelR) < 0.001);
      assert.ok(Math.min(p.toeL[1], p.toeR[1]) < 0.001);
    }
    for (const [i, front, back, sign] of sides) {
      const p = key(s, i), toe = p['toe' + front];
      assert.ok(s.frames.some(f => measure(f).points['toe' + front][1] > 0.04));
      assert.ok((toe[0] - p['heel' + front][0]) * sign > 0.19);
      assert.ok(Math.abs(toe[1]) < 0.001);
      assert.ok(v3Dist(p['leg' + back], p['foot' + back]) > 0.81);
      if (warriors.includes(id)) {
        const shin = v3Sub(p['knee' + front], p['foot' + front]);
        assert.ok(Math.hypot(shin[0], shin[2]) < 0.001);
        assert.ok(p.hips[0] * sign > 0.11);
      } else {
        assert.ok(v3Dist(p['leg' + front], p['foot' + front]) > 0.81);
      }
    }
  }
});

test('the reverse warrior slides a palm down the back leg while reaching overhead', () => {
  const s = solve('reverse-warrior-gentle');
  for (const [i, front, back] of sides) {
    const { via } = s.poseTimes[i - 1];
    const slide = s.frames.filter(f => f.time >= via[0].time && f.time <= s.poseTimes[i].time)
      .map(f => {
        const p = measure(f).points;
        const { along, gap } = relative(p['palm' + back], p['leg' + back], p['knee' + back]);
        assert.ok(gap > 0.085 && gap < 0.105);
        return along;
      });
    assert.ok(slide.at(-1) - slide[0] > 0.14);
    const p = key(s, i);
    assert.ok(p['hand' + front][1] > p.head[1] + 0.35);
  }
});

test('side angle rests a forearm on the thigh and triangle reaches the shin', () => {
  const angle = solve('extended-side-angle-gentle');
  const triangle = solve('triangle-pose');
  for (const [i, front, back] of sides) {
    const p = key(angle, i);
    const arm = relative(p['elbow' + front], p['leg' + front], p['knee' + front]);
    assert.ok(arm.gap < 0.12 && arm.along > 0.2 && arm.along < 0.35);
    const up = v3Norm(v3Sub(p['hand' + back], p['arm' + back]));
    assert.ok(v3Dot(up, v3Norm(v3Sub(p.hips, p['foot' + back]))) > 0.99);
    const q = key(triangle, i);
    const shin = relative(q['palm' + front], q['knee' + front], q['foot' + front]);
    assert.ok(shin.along > 0.15 && shin.along < 0.2 && shin.gap < 0.075);
    assert.ok(q['hand' + back][1] - q['arm' + back][1] > 0.539);
  }
});
