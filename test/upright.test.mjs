import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsForView, createCamera, normalizeMove, solveMove } from 'posable';
import { measure, trackFeet, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, m3Transpose, v3Dist, v3Dot, v3Sub } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;

test('the reaching palm rests on the far side of the head, just above the ear', () => {
  const s = solve('neck-side-stretch-hand');
  assert.equal(s.armCorrection, undefined);
  const rest = key(s, 0);
  for (const [i, side, opposite, sign] of [[1, 'L', 'R', 1], [3, 'R', 'L', -1]]) {
    const { time, holdEnd } = s.poseTimes[i];
    assert.ok(Math.abs(holdEnd - time - 1.6) < 0.001);
    for (const f of s.frames) {
      if (f.time < time || f.time > holdEnd) continue;
      const { points } = measure(f);
      const hand = v3Sub(points['palm' + side], points.head);
      const [x, y, z] = m3MulVec(m3Transpose(f.fk.worldRot.neck), hand);
      assert.ok(points.head[0] * sign > 0.08 && x * sign < -0.11);
      assert.ok(y > 0.065 && y < 0.095 && Math.abs(z) < 0.015);
      assert.ok(v3Dist(points['arm' + opposite], rest['arm' + opposite]) < 0.001);
    }
  }
  for (const f of s.frames) {
    const { points } = measure(f);
    for (const side of ['L', 'R']) {
      assert.ok(v3Dist(points['palm' + side], points.head) > 0.138);
      assert.ok(v3Dist(points['foot' + side], rest['foot' + side]) < 0.001);
    }
  }
});

test('both directions of the neck half-circle pass in front with the shoulders still', () => {
  const s = solve('neck-half-circle');
  const start = key(s, 0);
  assert.ok(start.head[0] < -0.08 && key(s, 2).head[0] > 0.08);
  for (const i of [1, 3]) {
    const chin = key(s, i).head;
    assert.ok(chin[1] < start.head[1] - 0.018 && chin[2] > start.head[2] + 0.11);
  }
  for (const frame of s.frames) {
    const { points } = measure(frame);
    assert.ok(points.head[2] >= start.head[2] - 0.001);
    assert.ok(v3Dist(start.armL, points.armL) < 0.001 && v3Dist(start.armR, points.armR) < 0.001);
  }
});

// measure the whole path, including its direction and its return through the loop seam.
function oneTurn(s, joint, reference, radius, direction) {
  const path = s.frames.map(({ fk }) => v3Sub(fk.worldPos[joint], fk.worldPos[reference]));
  const middle = axis => {
    const values = path.map(p => p[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const y = middle(1), z = middle(2);
  let turn = 0;
  for (let i = 1; i < path.length; i++) {
    const [, a, b] = path[i - 1], [, c, d] = path[i];
    assert.ok(Math.abs(Math.hypot(c - y, d - z) - radius) < 0.003, s.move.id);
    const step = Math.atan2((a - y) * (d - z) - (b - z) * (c - y), (a - y) * (c - y) + (b - z) * (d - z));
    assert.ok(direction * step > 0, s.move.id);
    turn += step;
  }
  assert.ok(Math.abs(turn - direction * Math.PI * 2) < 0.001, s.move.id);
}

test('standing, chair and marching arm circles go around at shoulder height, also in a small player', () => {
  for (const id of ['arm-circles-small', 'chair-arm-circles', 'march-arm-circles']) {
    const s = solve(id);
    for (const side of ['L', 'R']) oneTurn(s, 'hand' + side, 'arm' + side, 0.112, 1);
    const { view, camera: angles } = s.move;
    const camera = createCamera({ view, angles, width: 276, height: 210, bounds: boundsForView(s, view) });
    const points = s.frames.map(f => camera.project(f.fk.worldPos.handL));
    const span = axis => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));
    assert.ok(span('x') > 12 && span('y') > 22, id);
    for (const f of s.frames) {
      const { declared, lowestY } = measure(f);
      assert.ok(declared.length >= 1);
      for (const foot of declared) assert.ok(Math.abs(lowestY[foot]) < 0.001, id);
    }
    if (id === 'march-arm-circles') {
      assert.ok(key(s, 0).heelL[1] > 0.1 && key(s, 0).hips[0] < -0.04);
      assert.ok(key(s, 2).heelR[1] > 0.1 && key(s, 2).hips[0] > 0.04);
    }
  }
});

test('shoulders roll in the named direction while the head stays still', () => {
  for (const id of ['shoulder-rolls-back', 'shoulder-rolls-forward', 'chair-shoulder-rolls']) {
    const s = solve(id);
    const direction = id.endsWith('forward') ? 1 : -1;
    for (const side of ['L', 'R']) oneTurn(s, 'arm' + side, 'hips', 0.047, direction);
    const start = key(s, 0);
    assert.ok(key(s, 2).armL[2] * direction > 0.045);
    assert.ok(start.armL[1] > key(s, 4).armL[1] + 0.09);
    for (const frame of s.frames) assert.ok(v3Dist(start.head, measure(frame).points.head) < 0.001, id);
  }
});

function plantedFeet(s) {
  const start = key(s, 0);
  for (const f of s.frames) {
    const { points, lowestY } = measure(f);
    for (const side of ['L', 'R']) {
      assert.ok(Math.abs(lowestY['foot' + side]) < 0.001);
      for (const name of ['heel' + side, 'toe' + side]) {
        assert.ok(v3Dist(points[name], start[name]) < 0.001);
        assert.ok(Math.abs(points[name][1]) < 0.001);
      }
    }
  }
}

test('one hand stays on the hip as the other passes above and beyond the head', () => {
  const s = solve('standing-side-stretch');
  plantedFeet(s);
  assert.equal(s.armCorrection, undefined);
  for (const [i, arm, other, sign] of [[0, 'L', 'R', 1], [3, 'R', 'L', -1]]) {
    const start = s.poseTimes[i].time;
    const end = s.poseTimes[i + 3]?.time ?? s.duration;
    for (const f of s.frames) {
      if (f.time < start || f.time > end) continue;
      const { points } = measure(f);
      const hand = v3Sub(points['palm' + other], points.hips);
      assert.ok(v3Dist(hand, [-0.168 * sign, 0.041, 0.018]) < 0.005);
    }
    const p = key(s, i + 2);
    assert.ok(p.hips[0] * sign > 0.05 && p.head[0] * sign < -0.15);
    const reach = v3Sub(p['palm' + arm], p.head);
    assert.ok(reach[0] * sign < -0.06 && reach[1] > 0.3);
  }
});

test('back extension keeps the gaze level and both palms on the lower back', () => {
  const s = solve('standing-back-extension');
  plantedFeet(s);
  assert.equal(s.armCorrection, undefined);
  const start = key(s, 0), lean = key(s, 1);
  assert.ok(lean.head[2] < start.head[2] - 0.09 && lean.hips[2] > start.hips[2] + 0.025);
  assert.ok(Math.abs(s.poseTimes[1].holdEnd - s.poseTimes[1].time - 2) < 0.001);
  for (const f of s.frames) {
    const { points } = measure(f);
    const gaze = m3MulVec(f.fk.worldRot.neck, [0, 0, 1]);
    assert.ok(gaze[2] > 0.999);
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const hand = v3Sub(points['palm' + side], points.hips);
      assert.ok(v3Dist(hand, [sign * 0.074, 0.12, -0.109]) < 0.004);
    }
  }
});

test('the roll-down starts and finishes with a nod, arms hanging as the hips move back', () => {
  const s = solve('standing-roll-down');
  plantedFeet(s);
  assert.equal(s.armCorrection, undefined);
  const start = key(s, 0), fold = key(s, 2);
  assert.ok(fold.hips[2] < start.hips[2] - 0.13);
  assert.ok(fold.head[1] < fold.hips[1] - 0.14);
  assert.ok(fold.palmL[1] > 0.18 && fold.palmL[1] < 0.30);
  for (const i of [0, 3]) {
    const { points } = measure(s.sampleAt(s.poseTimes[i].via[0].time));
    assert.ok(points.head[2] > points.neck[2] + 0.1);
    assert.ok(Math.abs(points.neck[2] - points.hips[2]) < 0.04);
  }
  for (const f of s.frames) {
    const { points } = measure(f);
    for (const side of ['L', 'R']) {
      const shoulder = points['arm' + side], wrist = points['hand' + side];
      assert.ok(shoulder[1] - wrist[1] > 0.53);
      assert.ok(Math.abs(shoulder[2] - wrist[2]) < 0.01);
    }
  }
});

test('the squat stays still as forearms turn forward to vertical and the elbows extend', () => {
  const s = solve('squat-w-to-y');
  plantedFeet(s);
  const start = key(s, 0), high = key(s, 2);
  assert.ok(start.hips[2] < start.heelL[2] - 0.06);
  for (const side of ['L', 'R']) {
    const elbow = 'elbow' + side, hand = 'hand' + side;
    assert.ok(start[hand][2] > start[elbow][2] + 0.249);
    assert.ok(Math.abs(start[elbow][1] - start['arm' + side][1]) < 0.001);
    for (const i of [1, 3]) {
      const p = key(s, i);
      assert.ok(v3Dist(start[elbow], p[elbow]) < 0.001);
      assert.ok(p[hand][1] > p[elbow][1] + 0.249);
    }
    assert.ok(high[hand][1] > high.head[1] + 0.2 && Math.abs(high[hand][0]) > 0.44);
    for (const f of s.frames) {
      const { points } = measure(f);
      assert.ok(v3Dist(points.hips, start.hips) < 0.001);
      const knee = 'knee' + side;
      assert.ok(v3Dist(points[knee], start[knee]) < 0.001);
      if (f.time <= s.poseTimes[1].time || f.time >= s.poseTimes[3].time) {
        assert.ok(v3Dist(points[elbow], start[elbow]) < 0.001);
      }
    }
  }
});

test('a short hop pushes off the toes and settles over the same footprints', () => {
  const s = solve('small-hops');
  assert.equal(s.duration, 1.5);
  const start = key(s, 0), top = key(s, 2);
  const apex = s.poseTimes[2].time;
  for (const f of s.frames) {
    const p = measure(f).points;
    const dt = Math.abs(f.time - apex);
    for (const side of ['L', 'R']) {
      const toe = 'toe' + side, heel = 'heel' + side;
      const [x, y, z] = v3Sub(p[toe], start[toe]);
      assert.ok(Math.hypot(x, z) < 0.001);
      if (dt > 0.133) assert.ok(Math.abs(y) < 0.001);
      if (dt > 0.13 && dt < 0.14) assert.ok(p[heel][1] > 0.05);
      if (dt > 0.3) assert.ok(Math.abs(p[heel][1]) < 0.001);
      assert.ok(top[toe][1] > 0.07 && top[toe][1] < 0.08);
    }
    // compare pelvis height to the free-flight arc, in metres.
    if (dt < 0.134) assert.ok(Math.abs(top.hips[1] - p.hips[1] - 4.905 * dt ** 2) < 0.004);
  }
  for (const i of [1, 3]) assert.ok(key(s, i).hips[1] < start.hips[1] - 0.06);
});

test('squats sit back over two feet and the knees track towards the toes', () => {
  for (const id of ['mini-squat', 'sit-back-squat', 'mini-squat-hold', 'chair-pose-gentle']) {
    const s = solve(id), rest = key(s, 0), low = key(s, 1);
    const depth = id === 'sit-back-squat' ? 0.27 : 0.1;
    assert.ok(rest.hips[1] - low.hips[1] > depth && rest.hips[2] - low.hips[2] > 0.11, id);
    if (id === 'chair-pose-gentle') {
      assert.ok(v3Dist(rest.footL, rest.footR) < 0.15 && low.handL[1] > low.head[1] + 0.2);
    } else {
      assert.ok(Math.abs(v3Dist(rest.footL, rest.footR) - v3Dist(rest.armL, rest.armR)) < 0.03);
      assert.ok(Math.abs(low.armL[1] - low.handL[1]) < 0.015);
    }
    for (const side of ['L', 'R']) {
      const knee = 'knee' + side, toe = 'toe' + side, heel = 'heel' + side;
      assert.ok(Math.abs(low[knee][0] - low[toe][0]) < 0.015, id);
      for (const f of s.frames) {
        const { points: p } = measure(f);
        for (const edge of [toe, heel]) assert.ok(v3Dist(rest[edge], p[edge]) < 0.001 && Math.abs(p[edge][1]) < 0.001);
        assert.ok(p[knee][2] < p[toe][2], id);
        assert.ok(p[heel][2] < p.balance[2] && p.balance[2] < p[toe][2], id);
      }
    }
  }
});

test('the split squat dips between a flat front shoe and a planted back toe', () => {
  const s = solve('shallow-split-squat'), rest = key(s, 0), low = key(s, 1);
  assert.ok(rest.hips[1] - low.hips[1] > 0.06);
  for (const edge of ['toeL', 'heelL', 'toeR']) {
    const mark = trackPoint(s.frames, edge);
    assert.ok(mark.distance.max.metres < 0.001 && Math.abs(rest[edge][1]) < 0.001);
  }
  assert.ok(trackPoint(s.frames, 'heelR').y.min.metres > 0.08);
  assert.ok(trackPoint(s.frames, 'kneeL', 'toeL').z.max.metres < 0);
});

test('the prayer twist keeps both knees still as the joined palms swing across', () => {
  const { frames } = solve('chair-pose-prayer-twist');
  assert.ok(trackPoint(frames, 'palmL', 'palmR').distance.max.metres < 0.001);
  assert.ok(trackPoint(frames, 'palmL').x.min.metres < -0.13);
  assert.ok(trackPoint(frames, 'palmL').x.max.metres > 0.13);
  for (const point of ['kneeL', 'kneeR', 'hips', 'heelL', 'heelR']) {
    assert.ok(trackPoint(frames, point).distance.max.metres < 0.001);
  }
});

test('standing pelvic tilt tips the waist under still shoulders with both hands on the hips', () => {
  const s = solve('standing-pelvic-tilt');
  const start = key(s, 0), end = key(s, 1);
  assert.ok(start.spine[2] > start.hips[2] + 0.025 && end.spine[2] < end.hips[2] - 0.02);
  assert.ok(trackPoint(s.frames, 'head').distance.max.metres < 0.012);
  for (const side of ['L', 'R']) {
    assert.ok(trackPoint(s.frames, 'toe' + side).distance.max.metres < 0.001);
    assert.ok(trackPoint(s.frames, 'heel' + side).distance.max.metres < 0.001);
    for (const frame of s.frames) {
      const { points: p } = measure(frame);
      const hand = v3Sub(p['palm' + side], p.hips);
      const local = m3MulVec(m3Transpose(frame.fk.worldRot.hips), hand);
      assert.ok(v3Dist(local, [side === 'L' ? 0.166 : -0.166, 0.036, 0.012]) < 0.006);
      assert.ok(p.footL[0] - p.footR[0] > 0.29);
    }
  }
});

test('the side stretch steps behind before the hips push out and the arm reaches across', () => {
  const s = solve('cross-leg-side-stretch');
  for (const [i, side, opposite, sign] of [[1, 'L', 'R', 1], [3, 'R', 'L', -1]]) {
    const start = key(s, i - 1), end = key(s, i);
    const step = s.poseTimes[i - 1].via.find(p => p.label?.endsWith('leg behind'));
    const landed = measure(s.sampleAt(step.time)).points;
    const back = 'foot' + side, front = 'foot' + opposite;
    assert.ok(sign * (start[back][0] - start[front][0]) > 0.16);
    assert.ok(sign * (landed[front][0] - landed[back][0]) > 0.09);
    assert.ok(landed[front][2] - landed[back][2] > 0.22);
    assert.ok(sign * (end.hips[0] - landed.hips[0]) > 0.07);
    assert.ok(sign * (end.hips[0] - end['palm' + side][0]) > 0.22);
    assert.ok(end['palm' + side][1] > end.head[1] + 0.2);
    for (const f of s.frames) {
      if (f.time < s.poseTimes[i - 1].time || f.time > s.poseTimes[i].holdEnd) continue;
      const p = f.fk.worldPos;
      assert.ok(v3Dist(start[front], p[front]) < 0.008);
      if (f.time >= step.time) assert.ok(v3Dist(landed[back], p[back]) < 0.008);
    }
  }
});

test('both hands wrap the raised shin while the planted foot stays down through each knee hug', () => {
  for (const [id, seconds] of [['standing-knee-hug', 3], ['knee-to-chest-hip-stretch', 2], ['chair-knee-hug', 1.5]]) {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined, id);
    if (s.move.seated) assert.ok(trackPoint(s.frames, 'hips').distance.max.metres < 0.001);
    for (let i = 1; i < s.poseTimes.length; i += 2) {
      const [lift, support] = i === 1 ? ['L', 'R'] : ['R', 'L'];
      const { time, holdEnd } = s.poseTimes[i];
      const first = s.poseTimes[i - 1].time, last = s.poseTimes[i + 1]?.time ?? s.duration;
      const cycle = s.frames.filter(f => f.time >= first && f.time <= last);
      for (const shoe of ['heel', 'toe']) {
        assert.ok(trackPoint(cycle, shoe + support).distance.max.metres < 0.001, id);
      }
      assert.ok(Math.abs(holdEnd - time - seconds) < 0.001, id);
      const hold = cycle.filter(f => f.time >= time && f.time <= holdEnd);
      const shin = ['knee' + lift, 'foot' + lift];
      for (const palm of ['palmL', 'palmR']) {
        const grip = trackPoint(hold, palm, shin);
        assert.ok(grip.distance.min.metres > 0.065 && grip.distance.max.metres < 0.09, id);
        assert.ok(grip.z.min.metres > 0.035, id);
      }
      const p = key(s, i), knee = p[shin[0]];
      assert.ok(knee[1] > p.hips[1] + 0.19 && p['foot' + lift][1] > 0.3);
      if (!s.move.seated) {
        const foot = p['foot' + support];
        assert.ok(Math.abs(foot[0] - p.balance[0]) < 0.025 && Math.abs(foot[2] - p.balance[2]) < 0.055);
      }
    }
  }
});

for (const [id, onShin] of [['pyramid-pose-soft', true], ['standing-hamstring-stretch', false]]) {
  test(id + ' folds onto the front ' + (onShin ? 'shin' : 'thigh') + ' on both sides', () => {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined);
    const steps = trackFeet(s.frames);
    assert.equal(steps.offFloor, 0);
    for (const [i, side, rear] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      const knee = 'knee' + side, ankle = 'foot' + side;
      assert.ok(steps[ankle].maxSlide.travel < 0.02);
      const p = key(s, i);
      assert.ok(p.neck[2] > p.hips[2] + 0.39);
      assert.ok(p['heel' + side][2] > p['heel' + rear][2] + 0.3);
      for (const point of ['heelL', 'heelR', 'toe' + rear]) assert.ok(Math.abs(p[point][1]) < 0.001);
      assert.ok(onShin ? Math.abs(p['toe' + side][1]) < 0.001 : p['toe' + side][1] > 0.095);
      const segment = [knee, onShin ? ankle : 'leg' + side];
      const axis = v3Sub(p[segment[1]], p[knee]);
      const { time, holdEnd } = s.poseTimes[i];
      assert.ok(holdEnd - time > 1.99);
      const hold = s.frames.filter(f => f.time >= time && f.time <= holdEnd);
      for (const palm of ['palmL', 'palmR']) {
        const { min, max } = trackPoint(hold, palm, segment).distance;
        assert.ok(min.metres > 0.066 && max.metres < 0.09);
        const along = v3Dot(v3Sub(p[palm], p[knee]), axis) / v3Dot(axis, axis);
        assert.ok(along > 0.1 && along < 0.5);
      }
    }
  });
}

test('standing hip circles go around the waist with both shoes still and both hands in place', () => {
  const s = solve('standing-hip-circles');
  assert.equal(s.armCorrection, undefined);
  for (const side of ['L', 'R']) {
    for (const point of ['heel', 'toe']) {
      assert.ok(trackPoint(s.frames, point + side).distance.max.metres < 0.001);
    }
  }
  const start = key(s, 0);
  assert.ok(start.footL[0] - start.footR[0] > 0.31);
  assert.ok(start.hips[0] > 0.1 && key(s, 1).hips[2] > 0.1);
  assert.ok(key(s, 2).hips[0] < -0.1 && key(s, 3).hips[2] < -0.1);
  for (const f of s.frames) {
    const { points: p } = measure(f);
    const radius = Math.hypot(p.hips[0], p.hips[2]);
    assert.ok(radius > 0.1 && radius < 0.11);
    assert.ok(v3Dist(start.head, p.head) < 0.05);
    for (const [hand, sign] of [['palmL', 1], ['palmR', -1]]) {
      assert.ok(v3Dist(v3Sub(p[hand], p.hips), [sign * 0.168, 0.038, 0.018]) < 0.002);
    }
  }
});
