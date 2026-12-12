import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist, v3Lerp } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

test('knees and wrists under load stay on the mat while a limb reaches', () => {
  for (const id of ['custom/bird-dog', 'floor-lying/bird-dog', 'bird-dog-easy', 'fire-hydrant', 'donkey-kick']) {
    const s = solve(id);
    const start = key(s, 0);
    for (const frame of s.frames) {
      const { points, lowestY, declared } = measure(frame);
      assert.ok(v3Dist(points.hips, start.hips) < 0.002, id);
      assert.ok(declared.length >= 2, id);
      for (const bone of declared) {
        assert.ok(v3Dist(points[bone], start[bone]) < 0.002, id);
        assert.ok(Math.abs(lowestY[bone]) < 0.003, id);
      }
    }
  }
});

test('the page bird dog reaches with the arm first, the imported one lifts both limbs together', () => {
  const page = solve('bird-dog'), both = solve('floor-lying/bird-dog');
  assert.equal(page.poseTimes.length, 6);
  assert.equal(both.poseTimes.length, 4);
  for (const [i, j, arm, leg] of [[0, 0, 'L', 'R'], [3, 2, 'R', 'L']]) {
    const one = key(page, i + 1);
    assert.ok(one['hand' + arm][2] > 0.95);
    assert.ok(one['knee' + leg][1] < 0.06);
    const { time, holdEnd } = both.poseTimes[j + 1];
    assert.ok(Math.abs(holdEnd - time - 2) < 0.001);
    for (const reach of [key(page, i + 2), key(both, j + 1)]) {
      assert.ok(reach['hand' + arm][2] > 0.95);
      assert.ok(reach['foot' + leg][2] < -0.84);
      assert.ok(Math.abs(reach['foot' + leg][1] - reach.hips[1]) < 0.05);
    }
  }
});

test('the easy reach slides the shoe, the hydrant opens sideways and the kick lifts the heel', () => {
  const easy = solve('bird-dog-easy');
  for (const frame of easy.frames) assert.ok(Math.abs(measure(frame).lowestY.footR) < 0.002);
  assert.ok(key(easy, 3).footR[2] < key(easy, 2).footR[2] - 0.3);
  const out = key(solve('fire-hydrant'), 1);
  assert.ok(out.kneeL[0] - out.kneeR[0] > 0.5);
  assert.ok(Math.abs(out.footL[1] - out.kneeL[1]) < 0.001);
  const up = key(solve('donkey-kick'), 1);
  assert.ok(up.heelR[1] > up.kneeR[1] + 0.43);
  assert.ok(Math.abs(up.kneeR[1] - up.hips[1]) < 0.04);
});

test('arching, turning and reaching under the chest leave the support points in place', () => {
  for (const id of ['cat-cow', 'yoga-cat-cow', 'fours-tail-wag', 'thread-the-needle']) {
    const s = solve(id);
    const start = key(s, 0), other = key(s, 1);
    for (const frame of s.frames) {
      const { points, lowestY, declared } = measure(frame);
      for (const bone of ['kneeL', 'kneeR', 'handL', 'handR']) {
        if (bone.startsWith('hand') && !declared.includes(bone)) continue;
        assert.ok(v3Dist(points[bone], start[bone]) < 0.001, id + ' ' + bone);
        assert.ok(Math.abs(lowestY[bone]) < 0.002, id + ' ' + bone);
      }
    }
    if (id.includes('cat-cow')) {
      assert.ok(start.spine[1] > other.spine[1] + 0.08);
      assert.ok(start.head[1] < other.head[1] - 0.22);
    } else if (id === 'fours-tail-wag') {
      for (const bone of ['hips', 'head']) {
        assert.ok(start[bone][0] < -0.07);
        assert.ok(other[bone][0] > 0.07);
      }
    } else {
      for (const [i, side, sign] of [[1, 'R', 1], [3, 'L', -1]]) {
        const { points, lowestY } = measure(s.sampleAt(s.poseTimes[i].time));
        assert.ok(points['palm' + side][0] * sign > 0.46);
        assert.ok(Math.abs(lowestY['hand' + side]) < 0.002);
        assert.ok(points['arm' + side][1] < 0.16);
        assert.ok(points.head[1] > 0.132);
      }
    }
  }
});

test('rocking back keeps both shins in place and only the resting stretch lowers the head to the mat', () => {
  for (const id of ['child-pose', 'yoga-child-pose', 'fours-rock-back']) {
    const s = solve(id);
    const start = key(s, 0), end = key(s, 1);
    assert.ok(start.hips[2] - end.hips[2] > 0.32);
    if (id === 'fours-rock-back') {
      assert.ok(end.head[1] > 0.4);
      assert.ok(Math.abs(end.neck[1] - end.hips[1]) < 0.07);
    } else {
      assert.ok(end.head[1] >= 0.132 && end.head[1] < 0.14);
      assert.ok(Math.abs(end.hips[2] - end.footL[2]) < 0.07);
      assert.ok(end.handR[2] - end.armR[2] > 0.5);
    }
    for (const frame of s.frames) {
      const { points, lowestY } = measure(frame);
      for (const bone of ['kneeL', 'kneeR', 'footL', 'footR', 'handL', 'handR']) {
        assert.ok(v3Dist(points[bone], start[bone]) < 0.002, id + ' ' + bone);
        assert.ok(Math.abs(lowestY[bone]) < 0.002, id + ' ' + bone);
      }
    }
  }
});

function distanceFromLine([, y, z], [, ay, az], [, by, bz]) {
  const dy = by - ay, dz = bz - az;
  return Math.abs((y - ay) * dz - (z - az) * dy) / Math.hypot(dy, dz);
}

test('the kneeling planks lengthen into a line on the forearms or on the palms', () => {
  for (const id of ['knee-plank', 'plank-on-knees']) {
    const s = solve(id);
    const start = key(s, 0), end = key(s, 1);
    const low = id === 'knee-plank';
    assert.ok(distanceFromLine(end.hips, end.kneeL, end.head) < 0.003);
    assert.ok(end.hips[1] < start.hips[1] - 0.15);
    assert.ok(Math.abs(end.armL[2] - (low ? end.elbowL[2] : end.handL[2])) < 0.002);
    for (const frame of s.frames) {
      const { points, lowestY } = measure(frame);
      for (const side of ['L', 'R']) {
        for (const joint of low ? ['hand', 'elbow', 'knee'] : ['hand', 'knee']) {
          const bone = joint + side;
          assert.ok(Math.abs(lowestY[bone]) < 0.002, id + ' ' + bone);
          assert.ok(v3Dist(points[bone], start[bone]) < 0.002, id + ' ' + bone);
        }
        if (!low) assert.ok(lowestY['elbow' + side] > 0.1);
      }
    }
  }
});

test('the toes take over from the shins without dragging the hips back or buckling the knees', () => {
  const move = normalizeMove(byId(moves, 'plank-full'));
  for (const fps of [15, 30, 60]) {
    const s = solveMove(move, { fps });
    const first = measure(s.frames[0]);
    const hold = measure(s.sampleAt(2.4));
    for (const side of ['L', 'R']) {
      const knee = 'knee' + side, { points } = hold;
      assert.ok(first.lowestY[knee] < 0.001 && hold.lowestY[knee] > 0.18);
      assert.ok(Math.abs(points['arm' + side][2] - points['hand' + side][2]) < 0.001);
      for (const bone of [knee, 'hips', 'spine', 'neck']) {
        assert.ok(distanceFromLine(points[bone], points['foot' + side], points.head) < 0.012, bone);
      }
    }
    for (const frame of s.frames) {
      const { points, lowestY } = measure(frame);
      for (const bone of ['handL', 'handR', 'footL', 'footR']) {
        assert.ok(v3Dist(points[bone], first.points[bone]) < 0.001);
        assert.ok(Math.abs(lowestY[bone]) < 0.002);
      }
    }
  }
});

test('downward dog pivots around the toes, starting on knees or in plank', () => {
  for (const id of ['table-to-downward-dog', 'plank-to-down-dog-flow']) {
    const s = solve(id);
    const start = key(s, 0), dog = key(s, 1);
    assert.ok(id.startsWith('table') ? start.kneeL[1] < 0.06 : start.kneeL[1] > 0.27);
    assert.ok(dog.hips[1] > start.hips[1] + 0.22);
    assert.ok(dog.hips[2] < start.hips[2] - 0.17);
    assert.ok(dog.head[1] < start.head[1] - 0.36);
    assert.ok(dog.heelL[1] < start.heelL[1] - 0.12);
    for (const frame of s.frames) {
      const { points, lowestY } = measure(frame);
      for (const side of ['L', 'R']) {
        assert.ok(Math.abs(lowestY['hand' + side]) < 0.002);
        assert.ok(Math.abs(points['toe' + side][1]) < 0.001);
        for (const bone of ['hand' + side, 'toe' + side]) {
          assert.ok(v3Dist(points[bone], start[bone]) < 0.001);
        }
      }
    }
  }
});

test('the palms stay in place through cobra, the folded rest and the full sun salutation', () => {
  for (const id of ['cobra-to-child-flow', 'sun-salutation-floor']) {
    const s = solve(id);
    const first = key(s, 0), full = id === 'sun-salutation-floor';
    const cobra = key(s, full ? 2 : 0), rest = key(s, full ? 3 : 1);
    assert.ok(cobra.head[1] > 0.42 && cobra.hips[1] < 0.071);
    assert.ok(rest.head[1] < 0.14);
    assert.ok(cobra.hips[2] - rest.hips[2] > 0.8);
    if (full) {
      assert.equal(s.poseTimes.length, 5);
      assert.ok(first.kneeL[1] > 0.25 && key(s, 1).kneeL[1] < 0.06);
      const down = s.poseTimes[1].via.at(-1);
      const { points } = measure(s.sampleAt(down.time));
      assert.ok(points.head[1] < 0.16 && points.hips[1] < 0.075);
      assert.ok(key(s, 4).hips[1] > 0.72);
    }
    for (const frame of s.frames) {
      const { points, lowestY, declared } = measure(frame);
      assert.ok(points.head[1] >= 0.132);
      for (const side of ['L', 'R']) {
        const hand = 'hand' + side, knee = 'knee' + side;
        assert.ok(v3Dist(points[hand], first[hand]) < 0.001);
        assert.ok(Math.abs(lowestY[hand]) < 0.002);
        if (declared.includes(knee)) assert.ok(Math.abs(lowestY[knee]) < 0.003);
        if (declared.includes('footPivot' + side)) {
          assert.ok(v3Dist(points['toe' + side], first['toe' + side]) < 0.001);
        }
      }
    }
  }
});

test('pedalling in downward dog alternates heels without walking the hands or toes', () => {
  const s = solve('downward-dog-pedal');
  const start = key(s, 0), other = key(s, 1);
  for (const frame of s.frames) {
    const { points } = measure(frame);
    for (const b of ['handL', 'handR', 'toeL', 'toeR']) assert.ok(v3Dist(points[b], start[b]) < 0.001);
    assert.ok(v3Dist(points.hips, start.hips) < 0.004);
  }
  for (const [k, up, down] of [[start, 'L', 'R'], [other, 'R', 'L']]) {
    assert.ok(k['heel' + down][1] < 0.005);
    assert.ok(k['heel' + up][1] > 0.12);
    assert.ok(k['knee' + up][2] > k['knee' + down][2] + 0.18);
  }
});

test('kneeling reaches shift over the supporting shin before planting the other foot', () => {
  for (const id of ['low-lunge-kneeling', 'gate-pose-kneeling']) {
    const s = solve(id);
    for (const [i, base, step, sign] of [[0, 'R', 'L', 1], [2, 'L', 'R', -1]]) {
      const start = key(s, i), reach = key(s, i + 1);
      const { time, via } = s.poseTimes[i];
      const end = s.poseTimes[i + 2]?.time ?? s.duration;
      const shift = measure(s.sampleAt(via[1].time));
      assert.ok(shift.points.hips[0] * sign < -0.07);
      assert.ok(shift.lowestY['foot' + step] > 0.02);
      for (const frame of s.frames) {
        if (frame.time < time || frame.time > end) continue;
        const { points, lowestY, declared } = measure(frame);
        for (const b of ['knee' + base, 'foot' + base]) {
          assert.ok(v3Dist(points[b], start[b]) < 0.002, id);
        }
        const foot = 'foot' + step;
        if (declared.includes(foot)) {
          assert.ok(Math.abs(lowestY[foot]) < 0.002);
          assert.ok(v3Dist(points[foot], reach[foot]) < 0.002);
        }
      }
      const knee = reach['knee' + step], ankle = reach['foot' + step];
      assert.ok(reach['hand' + base][1] > 1.4);
      if (id === 'low-lunge-kneeling') {
        assert.ok(reach.hips[2] - start.hips[2] > 0.18);
        assert.ok(Math.abs(knee[2] - ankle[2]) < 0.01);
        assert.ok(reach['hand' + step][1] > 1.4);
      } else {
        assert.ok(reach.head[0] * sign > 0.25 && ankle[0] * sign > 0.8);
        assert.ok(v3Dist(reach['palm' + step], v3Lerp(knee, ankle, 0.3)) < 0.095);
      }
    }
  }
});

test('a rolling shin turns around the declared knee joint', () => {
  const base = { leg: [-38, 0, 0], knee: [148, 0, 0], arm: [-140, 0, 4] };
  for (const [knee, tilt] of [['kneeL', -68], ['kneeR', 68]]) {
    const s = solveMove(normalizeMove({
      loop: false, contacts: [knee],
      poses: [
        { ...base, foot: [-25, 0, 0] },
        { ...base, hips: [0, 0, tilt], foot: [-4, 0, 0] },
      ],
    }));
    const first = key(s, 0);
    assert.ok(Math.abs(key(s, 1).hips[0] - first.hips[0]) > 0.35);
    for (const f of s.frames) {
      const { points, lowestY } = measure(f);
      assert.ok(Math.abs(lowestY[knee]) < 0.001);
      assert.ok(Math.hypot(points[knee][0] - first[knee][0], points[knee][2] - first[knee][2]) < 0.001);
    }
  }
});

test('the shins turn from toes to instep in the salutation without dragging knees or palms', () => {
  const m = normalizeMove(byId(moves, 'sun-salutation-floor'));
  for (const fps of [15, 30, 60]) {
    const s = solveMove(m, { fps });
    const first = key(s, 0), kneeling = key(s, 1);
    for (const f of s.frames) {
      const { points, declared } = measure(f);
      if (!declared.includes('kneeL')) continue;
      for (const side of ['L', 'R']) {
        const joint = 'knee' + side, palm = 'palm' + side;
        assert.ok(v3Dist(points[palm], first[palm]) < 0.001);
        assert.ok(Math.abs(points[joint][2] - kneeling[joint][2]) < 0.002);
      }
    }
  }
});
