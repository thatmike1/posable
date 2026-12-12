import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, playbackFrames, trackFeet } from 'posable/author';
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

function steady(s, from, to, markers) {
  const first = measure(s.sampleAt(from)).points;
  for (const f of s.frames) {
    if (f.time < from || f.time > to) continue;
    const { points } = measure(f);
    for (const name of markers) {
      assert.ok(Math.abs(points[name][1]) < 0.001 && v3Dist(first[name], points[name]) < 0.001,
        s.move.id + ' ' + name + ' at ' + f.time);
    }
  }
}

test('the front shoe lands before the forward bend and the rear toe stays down', () => {
  for (const id of ['warrior-1-gentle', 'lunge-hip-flexor-stretch', 'lunge-stretch-reach']) {
    const s = solve(id);
    for (const [i, front, back, sign] of sides) {
      const start = s.poseTimes[i - 1], hold = s.poseTimes[i];
      const p = key(s, i), foot = p['foot' + front];
      const shin = v3Sub(p['knee' + front], foot);
      assert.ok(Math.hypot(shin[0], shin[2]) < 0.001 && foot[2] > 0.75);
      steady(s, start.via?.at(-1).time ?? start.time, hold.holdEnd, ['heel' + front, 'toe' + front, 'toe' + back]);
      if (id === 'warrior-1-gentle') {
        steady(s, start.time, s.poseTimes[i + 1]?.time ?? s.duration, ['toe' + back, 'heel' + back]);
        assert.ok(measure(s.sampleAt(start.via[1].time)).lowestY['foot' + front] > 0.07);
        assert.ok(Math.min(p.palmL[1], p.palmR[1]) > p.head[1] + 0.3);
      } else {
        const a = key(s, i - 1);
        assert.ok(p.hips[2] > a.hips[2] + 0.13);
        assert.ok(p['heel' + back][1] > 0.07);
        if (id === 'lunge-stretch-reach') {
          const up = p['palm' + back];
          assert.ok(up[1] > p.head[1] + 0.3 && (up[0] - p.hips[0]) * sign > 0.08);
        } else {
          assert.ok(v3Dist(p.palmL, p.hips) < 0.18 && v3Dist(p.palmR, p.hips) < 0.18);
        }
      }
    }
  }
});

test('the reach and the lifted leg in warrior three make one line over the planted shoe', () => {
  const s = solve('warrior-3-gentle');
  for (const [i, base, raised] of sides) {
    steady(s, s.poseTimes[i - 1].time, s.poseTimes[i + 1]?.time ?? s.duration, ['toe' + base, 'heel' + base]);
    const p = key(s, i);
    const line = v3Norm(v3Sub(p.hips, p['foot' + raised]));
    assert.ok(p['toe' + raised][1] > 0.30 && p['heel' + raised][2] < -0.9);
    assert.ok(Math.abs(p.hips[0] - p['foot' + base][0]) < 0.02);
    for (const side of ['L', 'R']) {
      const arm = v3Norm(v3Sub(p['hand' + side], p['arm' + side]));
      assert.ok(v3Dot(line, arm) > 0.98);
    }
  }
});

test('the reverse lunge pushes off the back toe into a high knee and swings the opposite arm', () => {
  const s = solve('reverse-lunge-knee-drive');
  for (const [i, front, back] of sides) {
    const lunge = key(s, i - 1), drive = key(s, i);
    steady(s, s.poseTimes[i - 1].time, s.poseTimes[i].via[1].time, ['toe' + front, 'heel' + front]);
    assert.ok(Math.abs(lunge['toe' + back][1]) < 0.001 && lunge['heel' + back][1] > 0.1);
    const shin = v3Sub(lunge['knee' + front], lunge['foot' + front]);
    assert.ok(Math.hypot(shin[0], shin[2]) < 0.001);
    assert.ok(Math.abs(drive['knee' + back][1] - drive['leg' + back][1]) < 0.015);
    assert.ok(lunge['hand' + back][2] > lunge['hand' + front][2] + 0.4);
    assert.ok(drive['hand' + front][2] > drive['hand' + back][2] + 0.4);
  }
});

test('both heels lower in turn during the wall stretch while the palms stay planted', () => {
  const s = solve('wall-calf-stretch'), start = key(s, 0);
  for (const f of s.frames) {
    const { points: p, lowestY } = measure(f);
    for (const palm of ['palmL', 'palmR']) {
      assert.ok(Math.abs(p[palm][2] - 0.54) < 0.001 && v3Dist(start[palm], p[palm]) < 0.001);
    }
    assert.ok(Math.abs(Math.min(lowestY.footL, lowestY.footR)) < 0.001);
  }
  for (const [i, back, front] of sides) {
    const a = key(s, i - 1), b = key(s, i), heel = 'heel' + back;
    const t = s.poseTimes[i];
    steady(s, s.poseTimes[i - 1].time, t.holdEnd, ['toe' + front, 'heel' + front, 'toe' + back]);
    steady(s, t.time, t.holdEnd, [heel]);
    assert.ok(a[heel][1] > 0.09 && b.head[2] > a.head[2] + 0.08);
    assert.ok(v3Dist(b['leg' + back], b['foot' + back]) > 0.818);
  }
});

test('the lunge change of side rolls through the leading heel before transferring weight', () => {
  for (const id of ['lunge-hip-flexor-stretch', 'lunge-stretch-reach']) {
    const s = solve(id);
    const frames = playbackFrames(s);
    for (let j = 1; j < frames.length; j++) {
      const now = frames[j], last = frames[j - 1];
      for (const hand of ['handL', 'handR']) {
        const travel = v3Dist(now.fk.worldPos[hand], last.fk.worldPos[hand]);
        assert.ok(travel < 2.5 * (now.time - last.time), id + ' drops an arm too fast');
      }
    }
    const { footL, footR, maxGap, offFloor } = trackFeet(frames);
    assert.equal(offFloor, 0, id);
    assert.ok(maxGap.metres < 0.07, id + ' steps past the supporting foot');
    for (const foot of [footL, footR]) assert.ok(foot.maxSlide.travel < 0.01, id);
    for (const [i, front] of sides) {
      const t = s.poseTimes[i];
      assert.ok(t.via.some(v => {
        const { points: p } = measure(s.sampleAt(v.time));
        const heel = p['heel' + front];
        return heel[2] > 0.7 && Math.abs(heel[1]) < 0.001 && p['toe' + front][1] > 0.05;
      }), id + ' ' + front + ' heel');
    }
  }
});
