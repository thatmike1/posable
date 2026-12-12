import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove, createCamera, secondaryViewFor, boundsForView } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { boneLowestY, getWorldContactPoints, SIDES } from '../dist/esm/figure.js';
import { m3MulVec, v3Add, v3Dist, v3Lerp } from '../dist/esm/math.js';
import { byId, loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => s.sampleAt(s.poseTimes[i].time).fk;
const sole = (fk, side) => getWorldContactPoints(fk, ['foot' + side]).slice(0, 4).map(p => p.pos);
const palm = (fk, side) => v3Add(fk.worldPos['hand' + side],
  m3MulVec(fk.worldRot['hand' + side], [0, -0.055, 0]));

test('the behind-knee hug reaches opposite sides of the raised thigh with the head down', () => {
  const s = solve('single-knee-hug-behind-knee');
  for (const [i, side] of [[1, 'L'], [3, 'R']]) {
    const fk = key(s, i);
    const knee = fk.worldPos['knee' + side];
    const target = v3Lerp(knee, fk.worldPos['leg' + side], 0.29);
    assert.ok(palm(fk, 'L')[0] > target[0] && palm(fk, 'R')[0] < target[0]);
    for (const hand of SIDES) {
      const p = palm(fk, hand);
      assert.ok(v3Dist(target, p) < 0.11);
      assert.ok(p[1] < knee[1] && p[2] > target[2]);
    }
  }
  for (const [i, { fk }] of s.frames.entries()) {
    assert.ok(Math.abs(boneLowestY(fk, 'neck')) < 0.002);
    if (i) for (const side of SIDES) {
      assert.ok(v3Dist(palm(s.frames[i - 1].fk, side), palm(fk, side)) < 0.055);
    }
  }
});

test('resting hands and head stay down during supine leg work and breathing', () => {
  for (const id of [
    'heel-slides', 'straight-leg-raise', 'leg-lowers', 'supine-marching', 'toe-taps',
    'slow-bicycle-legs', 'lying-ankle-pumps', 'legs-up-pose', 'savasana-rest', 'pelvic-tilt-lying',
  ]) {
    const s = solve(id);
    for (const { fk } of s.frames) {
      assert.ok(Math.abs(boneLowestY(fk, 'neck')) < 0.01, id);
      for (const hand of ['handL', 'handR']) {
        assert.ok(Math.abs(boneLowestY(fk, hand)) < 0.003, id + ' ' + hand);
        assert.ok(v3Dist(fk.worldPos[hand], s.frames[0].fk.worldPos[hand]) < 0.001, id + ' ' + hand);
      }
    }
  }
});

test('both heels slide along the mat, toes tap it, and ankle pumps roll over the heel', () => {
  const slides = solve('heel-slides');
  const taps = solve('toe-taps');
  const pumps = solve('lying-ankle-pumps');
  for (const side of SIDES) {
    const target = side === 'L' ? 1 : 3;
    const start = sole(key(slides, 0), side);
    const reach = sole(key(slides, target), side);
    for (let i = 0; i < 2; i++) {
      assert.ok(reach[i][2] - start[i][2] > 0.2);
      for (const { fk } of [...slides.frames, ...pumps.frames]) {
        assert.ok(Math.abs(sole(fk, side)[i][1]) < 0.005);
      }
      const foot = sole(key(taps, target), side);
      assert.ok(foot[i][1] > 0.06);
      assert.ok(Math.abs(foot[i + 2][1]) < 0.002);
    }
  }
});

test('the straight leg rises to bent-knee height and the pelvic tilt keeps both soles flat', () => {
  const raise = key(solve('straight-leg-raise'), 1);
  assert.ok(Math.abs(raise.worldPos.footR[1] - raise.worldPos.kneeL[1]) < 0.015);
  const tilt = solve('pelvic-tilt-lying');
  const rise = key(tilt, 1).worldPos.hips[1] - key(tilt, 0).worldPos.hips[1];
  assert.ok(rise > 0.02 && rise < 0.05);
  assert.equal(tilt.duration, 3);
  const arch = tilt.sampleAt(tilt.poseTimes[1].via.at(-1).time);
  assert.ok(arch.fk.worldPos.spine[1] > key(tilt, 0).worldPos.spine[1] + 0.015);
  for (const { fk } of tilt.frames) {
    for (const side of SIDES) assert.ok(sole(fk, side).every(p => Math.abs(p[1]) < 0.002));
  }
});

test('knees roll together and bridges rise into a line without carrying the shoulders along', () => {
  for (const id of [
    'knee-rolls', 'supine-knee-twist', 'supine-twist', 'knee-sways',
    'custom/glute-bridge', 'floor-lying/glute-bridge', 'bridge-pose-hold',
  ]) {
    const s = solve(id);
    const start = key(s, 0).worldPos;
    for (const { fk } of s.frames) {
      for (const side of SIDES) {
        assert.ok(v3Dist(fk.worldPos['arm' + side], start['arm' + side]) < 0.006, id);
        assert.ok(v3Dist(fk.worldPos['hand' + side], start['hand' + side]) < 0.001, id);
        assert.ok(v3Dist(fk.worldPos['foot' + side], start['foot' + side]) < 0.001, id);
        assert.ok(sole(fk, side).every(p => Math.abs(p[1]) < 0.002), id);
      }
    }
    if (id.endsWith('glute-bridge') || id === 'bridge-pose-hold') {
      const top = key(s, 1).worldPos;
      assert.ok(top.hips[1] - start.hips[1] > 0.18);
      const middle = b => v3Lerp(top[b + 'L'], top[b + 'R'], 0.5);
      const line = v3Lerp(middle('arm'), middle('knee'), 0.52 / (0.52 + 0.42));
      assert.ok(v3Dist(line, middle('leg')) < 0.005);
    } else {
      const x = s.frames.map(({ fk }) => (fk.worldPos.kneeL[0] + fk.worldPos.kneeR[0]) / 2);
      const swing = id === 'knee-sways' ? 0.08 : 0.16;
      assert.ok(Math.max(...x) > swing && Math.min(...x) < -swing, id);
    }
  }
});

test('the overhead view shows both knees tipping opposite to the head turn', () => {
  const s = solve('supine-knee-twist');
  assert.equal(s.move.view, 'overhead');
  assert.equal(secondaryViewFor('overhead'), 'floor');
  assert.equal(secondaryViewFor('floor'), 'overhead');
  const camera = createCamera({ view: s.move.view, width: 240, height: 180, bounds: s.overallBounds });
  for (const index of [1, 3]) {
    const fk = key(s, index);
    const knees = camera.project(v3Lerp(fk.worldPos.kneeL, fk.worldPos.kneeR, 0.5));
    const turn = fk.worldRot.neck[2];
    assert.ok(Math.abs(knees.x - 120) > 15);
    assert.ok(Math.abs(turn) > 0.5);
    assert.ok((knees.x - 120) * turn < 0);
  }
});

test('both reclined figure fours keep the ankle across the thigh while the hands draw it in', () => {
  for (const [id, base, raised] of [['figure-four-stretch', 'R', 'L'], ['reclined-pigeon', 'L', 'R']]) {
    const s = solve(id);
    assert.equal(Math.sign(s.move.camera.azimDeg), raised === 'L' ? 1 : -1);
    const target = key(s, 2);
    const grip = v3Lerp(target.worldPos['knee' + base], target.worldPos['leg' + base], 0.26);
    for (const hand of SIDES) assert.ok(v3Dist(palm(target, hand), grip) < 0.11);
    for (const [i, { time, fk }] of s.frames.entries()) {
      assert.ok(Math.abs(boneLowestY(fk, 'neck')) < 0.002);
      if (i) for (const hand of SIDES) {
        assert.ok(v3Dist(palm(s.frames[i - 1].fk, hand), palm(fk, hand)) < 0.07);
      }
      if (time < s.poseTimes[1].time || time > s.poseTimes[2].holdEnd) continue;
      const w = fk.worldPos;
      const distance = v3Dist(w['foot' + raised], v3Lerp(w['leg' + base], w['knee' + base], 0.94));
      assert.ok(Math.abs(distance - 0.111) < 0.003);
    }
  }
});

test('the butterfly keeps both heels down and brings the soles together', () => {
  const s = solve('reclined-butterfly');
  const open = key(s, 1);
  assert.ok(open.worldPos.kneeL[0] - open.worldPos.kneeR[0] > 0.75);
  for (const side of SIDES) {
    for (const pt of sole(open, side)) assert.ok(Math.abs(pt[0]) < 0.002);
    for (const { fk } of s.frames) {
      const heel = sole(fk, side).slice(0, 2);
      assert.ok(Math.abs(Math.min(...heel.map(pt => pt[1]))) < 0.002);
    }
  }
});

test('braced hands bend the elbows before pushing seated hips off the floor', () => {
  const seat = { leg: [-94, 0, 0], hand: [-90, 0, 0] };
  const poses = [-0.045, -0.06].map(y => ({ ...seat, 'arm.pos': [0, y, 0] }));
  const contacts = ['hips', 'handL', 'handR'];
  const s = solveMove(normalizeMove({ contacts, poses }));
  for (const { fk } of s.frames) {
    for (const b of contacts) assert.ok(Math.abs(boneLowestY(fk, b)) < 0.001);
  }
  const lowFoot = solveMove(normalizeMove({ contacts, poses: [{ ...poses[0], leg: [-80, 0, 0] }] }));
  assert.ok(boneLowestY(lowFoot.frames[0].fk, 'hips') > 0.1);
  assert.ok(boneLowestY(lowFoot.frames[0].fk, 'footR') > -0.001);
});

test('cross-legged moves rest on the mat with one ankle in front of the other', () => {
  const crossed = moves.filter(m => m.id.startsWith('floor-cross-legged-') ||
    ['easy-seat-breath-arms', 'seated-side-bend-cross', 'seated-twist-easy'].includes(m.id));
  assert.equal(crossed.length, 10);
  for (const move of crossed) {
    const s = solve(move.id);
    for (const { fk, declaredContacts } of s.frames) {
      assert.ok(declaredContacts.includes('hips'), move.id);
      assert.ok(Math.abs(boneLowestY(fk, 'hips')) < 0.001, move.id);
      const { footL, footR, kneeL, kneeR } = fk.worldPos;
      assert.ok(footL[0] < 0 && footR[0] > 0 && footR[2] - footL[2] > 0.14);
      assert.ok(kneeL[0] - kneeR[0] > 0.59);
      for (const foot of ['footL', 'footR']) {
        assert.ok(Math.abs(boneLowestY(fk, foot)) < 0.002, move.id);
        assert.ok(v3Dist(fk.worldPos[foot], s.frames[0].fk.worldPos[foot]) < 0.001, move.id);
      }
    }
  }
});

test('the hands rest on the knees during cat cow and torso circles, then trade places during a twist', () => {
  for (const id of ['floor-cross-legged-cat-cow', 'floor-cross-legged-torso-circles']) {
    for (const { fk } of solve(id).frames) {
      for (const side of SIDES) {
        const d = v3Dist(palm(fk, side), fk.worldPos['knee' + side]);
        assert.ok(d > 0.085 && d < 0.115);
      }
    }
  }
  for (const id of ['floor-cross-legged-twist', 'seated-twist-easy']) {
    const s = solve(id);
    for (const [i, side, across] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      const fk = key(s, i);
      assert.ok(v3Dist(palm(fk, across), fk.worldPos['knee' + side]) < 0.1);
      assert.ok(palm(fk, side)[2] < -0.15 && Math.abs(boneLowestY(fk, 'hand' + side)) < 0.002);
    }
  }
});

test('walking forward moves the hands one by one while the other palm bears weight', () => {
  const s = solve('floor-cross-legged-forward-walk');
  const times = s.poseTimes[0].via.map(p => p.time);
  const [start, left, step, right] = times.slice(1).map(time => s.sampleAt(time).fk);
  const finish = key(s, 1);
  assert.ok(boneLowestY(left, 'handL') > 0.05 && boneLowestY(right, 'handR') > 0.05);
  assert.ok(v3Dist(start.worldPos.handR, step.worldPos.handR) < 0.001);
  assert.ok(v3Dist(step.worldPos.handL, finish.worldPos.handL) < 0.001);
  for (const hand of ['handL', 'handR']) {
    assert.ok(finish.worldPos[hand][2] > start.worldPos[hand][2] + 0.08);
    assert.ok(Math.abs(boneLowestY(finish, hand)) < 0.002);
  }
});

test('seated butterflies keep both soles together and still as the knees open', () => {
  for (const id of ['floor-butterfly-stretch', 'floor-butterfly-knee-flaps', 'floor-butterfly-forward-lean',
    'butterfly-seated-lean', 'floor-butterfly-twist']) {
    const s = solve(id);
    for (const { fk } of s.frames) {
      assert.ok(Math.abs(boneLowestY(fk, 'hips')) < 0.001);
      const left = sole(fk, 'L'), right = sole(fk, 'R');
      for (let i = 0; i < 4; i++) assert.ok(v3Dist(left[i], right[i ^ 1]) < 0.001);
      for (const side of SIDES) {
        const ankle = fk.worldPos['foot' + side];
        assert.ok(v3Dist(ankle, s.frames[0].fk.worldPos['foot' + side]) < 0.001);
        assert.ok(Math.abs(boneLowestY(fk, 'foot' + side)) < 0.002);
        if (!id.endsWith('twist')) assert.ok(v3Dist(palm(fk, side), ankle) < 0.117);
      }
    }
    if (id.endsWith('stretch') || id.endsWith('flaps')) {
      assert.ok(key(s, 0).worldPos.kneeL[1] - key(s, 1).worldPos.kneeL[1] > 0.07);
    }
  }
});

test('the ankle close-up fits the whole arc and leaves the knees steady', () => {
  for (const id of ['floor-ankle-circles', 'floor-ankle-pumps', 'floor-alternate-toe-point-flex']) {
    const s = solve(id);
    assert.equal(s.move.view, 'feet');
    const bounds = boundsForView(s, 'feet');
    assert.equal(boundsForView(s, 'feet'), bounds);
    assert.notEqual(boundsForView(s, 'hands'), bounds);
    const origin = s.frames[0].fk.worldPos;
    for (const [width, height] of [[180, 160], [320, 240], [240, 460], [640, 280]]) {
      const cam = createCamera({ view: 'feet', angles: s.move.camera, bounds, width, height });
      const path = [];
      for (const { fk } of s.frames) {
        for (const side of SIDES) {
          const foot = 'foot' + side, knee = 'knee' + side;
          assert.ok(v3Dist(fk.worldPos[knee], origin[knee]) < 0.001);
          if (id.endsWith('circles')) assert.ok(v3Dist(fk.worldPos[foot], origin[foot]) < 0.001);
          else assert.ok(Math.abs(boneLowestY(fk, foot)) < 0.002);
          for (const p of sole(fk, side)) {
            const { x, y } = cam.project(p);
            assert.ok(x > 0 && x < width && y > 0 && y < height);
          }
        }
        path.push(cam.project(sole(fk, 'L')[2]));
      }
      const distance = Math.max(...path.map(p => Math.hypot(p.x - path[0].x, p.y - path[0].y)));
      assert.ok(distance > 0.1 * Math.min(width, height), id);
    }
  }
});

test('both heels stay down when rolling the legs until the toes meet', () => {
  const s = solve('floor-leg-roll-in-out');
  for (const { fk } of s.frames) {
    for (const foot of ['footL', 'footR']) assert.ok(Math.abs(boneLowestY(fk, foot)) < 0.002);
  }
  const ends = [0, 1].map(i => {
    const fk = key(s, i);
    return v3Dist(sole(fk, 'L')[3], sole(fk, 'R')[2]);
  });
  assert.ok(ends[0] > 0.2 && ends[1] < 0.003);
});

test('happy baby keeps both soles up and a palm on each outer edge throughout the rock', () => {
  const s = solve('yoga-happy-baby');
  const [start, grip, left, right] = s.poseTimes;
  assert.ok(Math.abs(left.time - grip.holdEnd - 1.2) < 0.001);
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    const foot = 'foot' + side;
    assert.ok(Math.abs(boneLowestY(s.sampleAt(start.time).fk, foot)) < 0.001);
    assert.ok(key(s, 2).worldPos[foot][0] - key(s, 3).worldPos[foot][0] > 0.2);
    for (const { time, fk } of s.frames) {
      assert.ok(Math.abs(boneLowestY(fk, 'hips')) < 0.005);
      assert.ok(Math.abs(boneLowestY(fk, 'neck')) < 0.002);
      if (time < grip.time || time > right.via[0].time) continue;
      const rot = fk.worldRot[foot];
      assert.ok(m3MulVec(rot, [0, -1, 0])[1] > 0.98);
      const edge = v3Add(fk.worldPos[foot], m3MulVec(rot, [sign * 0.042, -0.03, 0.115]));
      assert.ok(v3Dist(palm(fk, side), edge) < 0.036);
      assert.ok(fk.worldPos['knee' + side][0] * sign > 0.25);
    }
  }
});

test('forward folds keep the heels down and take the hands to the shins, toes or floor', () => {
  for (const id of ['floor-soft-knee-forward-fold', 'yoga-seated-fold-soft', 'floor-long-sit-forward-fold',
    'floor-straddle-reach-to-foot', 'floor-straddle-twist', 'floor-straddle-forward-lean', 'wide-leg-seated-fold']) {
    const s = solve(id);
    for (const { fk } of s.frames) {
      for (const b of ['hips', 'footL', 'footR']) {
        assert.ok(Math.abs(boneLowestY(fk, b)) < 0.002, id);
        assert.ok(v3Dist(fk.worldPos[b], s.frames[0].fk.worldPos[b]) < 0.001, id);
      }
    }
    const finish = key(s, 1);
    for (const side of SIDES) {
      const knee = finish.worldPos['knee' + side], ankle = finish.worldPos['foot' + side];
      if (id.includes('soft')) {
        const d = v3Dist(palm(finish, side), v3Lerp(knee, ankle, 0.65));
        assert.ok(d > 0.09 && d < 0.12);
      } else if (id === 'floor-straddle-forward-lean' || id === 'wide-leg-seated-fold') {
        assert.ok(palm(finish, side)[2] - palm(s.frames[0].fk, side)[2] > 0.15);
        assert.ok(Math.abs(boneLowestY(finish, 'hand' + side)) < 0.002);
      } else if (id === 'floor-straddle-reach-to-foot' || id === 'floor-long-sit-forward-fold') {
        const across = id === 'floor-straddle-reach-to-foot';
        const fk = across && side === 'R' ? key(s, 3) : finish;
        const toe = v3Add(fk.worldPos['foot' + side], m3MulVec(fk.worldRot['foot' + side], [0, -0.045, 0.111]));
        assert.ok(v3Dist(palm(fk, across ? (side === 'R' ? 'L' : 'R') : side), toe) < 0.09);
      }
    }
  }
});

test('the shin grip follows each leg through the rock without lifting the head', () => {
  const s = solve('happy-baby');
  const [, grip, , right] = s.poseTimes;
  const rock = s.frames.filter(f => f.time >= grip.time && f.time <= right.via[0].time);
  for (const { fk } of s.frames) {
    assert.ok(Math.abs(boneLowestY(fk, 'hips')) < 0.005);
    assert.ok(Math.abs(boneLowestY(fk, 'neck')) < 0.002);
  }
  for (const side of SIDES) {
    const knee = 'knee' + side, ankle = 'foot' + side, palm = 'palm' + side;
    const axis = trackPoint(rock, palm, [knee, ankle]);
    assert.ok(axis.distance.min.metres > 0.06 && axis.distance.max.metres < 0.07);
    assert.ok(trackPoint(rock, palm, knee).distance.min.metres > 0.21);
    assert.ok(trackPoint(rock, palm, ankle).distance.min.metres > 0.17);
    const turn = trackPoint(rock, ankle).x;
    assert.ok(turn.max.metres - turn.min.metres > 0.19);
  }
});

test('both hands wrap behind the raised thigh in the lying hamstring stretch', () => {
  const s = solve('lying-hamstring-stretch');
  for (const i of [0, 2]) for (const side of SIDES) {
    assert.ok(Math.abs(boneLowestY(key(s, i), 'hand' + side)) < 0.001);
  }
  assert.equal(s.armCorrection, undefined);
  for (const [i, up, down] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
    const { time, holdEnd } = s.poseTimes[i];
    const held = s.frames.filter(f => f.time >= time && f.time <= holdEnd);
    assert.ok(holdEnd - time > 1.99);
    for (const f of held) {
      const { points: p, lowestY } = measure(f);
      const thigh = v3Lerp(p['knee' + up], p['leg' + up], 0.33);
      assert.ok(p.palmL[0] > thigh[0] && p.palmR[0] < thigh[0]);
      for (const hand of [p.palmL, p.palmR]) {
        assert.ok(v3Dist(hand, thigh) < 0.08 && hand[2] > thigh[2] + 0.04);
      }
      assert.ok(p['foot' + up][1] > 0.85 && Math.abs(lowestY['foot' + down]) < 0.001);
    }
  }
  for (const { fk } of s.frames) {
    assert.ok(Math.abs(boneLowestY(fk, 'hips')) < 0.001 && Math.abs(boneLowestY(fk, 'neck')) < 0.001);
  }
});

test('the bridge hold rolls back down in stages while the head stays on the mat', () => {
  const s = solve('bridge-pose-hold'), top = s.poseTimes[1];
  assert.ok(Math.abs(top.holdEnd - top.time - 3) < 0.001);
  const height = s.frames.filter(f => f.time >= top.holdEnd).map(f => f.fk.worldPos.hips[1]);
  assert.ok(height.every((y, i) => !i || y <= height[i - 1] + 0.0001));
  assert.ok(Math.abs(s.sampleAt(top.holdEnd + 1).fk.localRot.spine[5]) > 0.25);
  for (const { fk } of s.frames) assert.ok(Math.abs(boneLowestY(fk, 'neck')) < 0.001);
});

test('both hands and elbows follow the mat through the snow angel', () => {
  const s = solve('lying-snow-angel');
  for (const side of SIDES) {
    for (const { fk } of s.frames) {
      for (const name of ['hand', 'elbow', 'foot']) {
        assert.ok(Math.abs(boneLowestY(fk, name + side)) < 0.001);
      }
    }
    const palm = trackPoint(s.frames, 'palm' + side);
    assert.ok(palm.z.max.metres - palm.z.min.metres > 1.1);
    assert.ok(Math.max(palm.x.max.metres, -palm.x.min.metres) > 0.79);
  }
});

test('each overhead reach moves just one arm and dead bug adds the opposite leg', () => {
  for (const id of ['dead-bug', 'lying-arm-reach']) {
    const s = solve(id);
    for (const [i, active, still] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      const base = key(s, i - 1).worldPos;
      const end = key(s, i);
      assert.ok(end.worldPos['hand' + active][2] < -1);
      const half = s.frames.filter(f => f.time >= s.poseTimes[i - 1].time && f.time < (s.poseTimes[i + 1]?.time ?? s.duration));
      for (const { fk } of half) {
        for (const b of ['hand' + still, 'knee' + active, 'foot' + active]) {
          assert.ok(v3Dist(fk.worldPos[b], base[b]) < 0.001);
        }
        for (const b of ['neck', 'hips']) assert.ok(Math.abs(boneLowestY(fk, b)) < 0.001);
      }
      if (id === 'dead-bug') {
        const foot = end.worldPos['foot' + still];
        assert.ok(foot[2] > 0.85 && foot[1] > 0.14 && foot[1] < 0.2);
        assert.ok(end.worldPos['foot' + active][1] > 0.5);
      } else {
        assert.ok(Math.abs(boneLowestY(end, 'hand' + active)) < 0.001);
        for (const { fk } of half) assert.ok(v3Dist(fk.worldPos['foot' + still], base['foot' + still]) < 0.001);
      }
    }
  }
});

test('the long stretch passes overhead and points the toes with the heels down', () => {
  const s = solve('lying-full-stretch');
  for (const side of SIDES) {
    const toe = trackPoint(s.frames, 'toe' + side);
    assert.ok(toe.z.max.metres - toe.z.min.metres > 0.07);
    assert.ok(trackPoint(s.frames, 'heel' + side).y.max.metres < 0.001);
    const palm = trackPoint(s.frames, 'palm' + side);
    assert.ok(palm.y.max.metres > 0.66 && palm.z.min.metres < -1.08);
  }
});

test('the curl starts with a chin tuck and reaches towards both knees', () => {
  const s = solve('gentle-curl-up');
  assert.equal(s.armCorrection, undefined);
  const start = key(s, 0), end = key(s, 1);
  const chin = s.sampleAt(s.poseTimes[0].via[0].time).fk;
  assert.ok(Math.abs(chin.localRot.neck[5]) > 0.3 && Math.abs(chin.localRot.spine[5]) < 0.06);
  for (const side of SIDES) {
    const rise = end.worldPos['arm' + side][1] - start.worldPos['arm' + side][1];
    assert.ok(rise > 0.09 && rise < 0.12);
    const tip = v3Add(end.worldPos['hand' + side], m3MulVec(end.worldRot['hand' + side], [0, -0.14, 0]));
    assert.ok(v3Dist(tip, end.worldPos['knee' + side]) < 0.1);
    assert.ok(trackPoint(s.frames, 'foot' + side).distance.max.metres < 0.001);
  }
});
