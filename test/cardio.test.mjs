import test from 'node:test';
import assert from 'node:assert/strict';
import { handGeometry, normalizeMove, solveMove } from 'posable';
import { measure, playbackFrames, trackFeet, trackPoint } from 'posable/author';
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

test('marching feet pick up before moving, including between frames', () => {
  for (const id of [...marches, 'march-arm-circles']) {
    const move = normalizeMove(byId(moves, id));
    for (const fps of [15, 30, 120]) {
      const s = solveMove(move, { fps });
      const feet = trackFeet(fps === 30 ? playbackFrames(s, { substeps: 4 }) : s.frames);
      assert.equal(feet.offFloor, 0, id);
      assert.ok(feet.maxGap.metres < 0.04, id);
      for (const foot of [feet.footL, feet.footR]) {
        assert.ok(foot.maxLift.metres > 0.08 && foot.contacts.length, id);
        assert.ok(foot.maxSlide.travel < 0.01, id + ' scuffs a shoe at ' + fps + ' Hz');
      }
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

function stepping(id, gap = 0.07) {
  const s = solve(id), gait = trackFeet(s.frames);
  assert.equal(gait.offFloor, 0, id);
  assert.ok(gait.maxGap.metres < gap, id);
  for (const foot of [gait.footL, gait.footR]) {
    assert.ok(foot.maxLift.metres > 0.055, id);
    assert.ok(foot.maxSlide.travel < 0.02, id);
  }
  return s;
}

test('the taps set just the toes down, with arms reaching overhead, staying at the waist or opening sideways', () => {
  const reach = stepping('reverse-toe-tap-reach'), back = stepping('back-toe-taps'), side = stepping('side-step-taps');
  for (const [i, foot, sign] of [[0, 'L', 1], [2, 'R', -1]]) {
    const over = key(reach, i), waist = key(back, i + 1), out = key(side, i);
    for (const p of [over, waist, out]) {
      const toe = p['toe' + foot];
      assert.ok(Math.abs(toe[1]) < 0.001 && p['heel' + foot][1] > 0.09);
      if (p === out) assert.ok(toe[0] * sign > 0.43);
      else assert.ok(toe[2] < -0.3);
    }
    for (const hand of ['palmL', 'palmR']) {
      assert.ok(over[hand][1] > over.head[1] + 0.32);
      assert.ok(v3Dist(waist[hand], waist.hips) < 0.18);
    }
    assert.ok(out.palmL[0] - out.palmR[0] > 1.45);
  }
});

test('the jack lands flat, the raise keeps the leg off the ground and the half jack only bends the knees', () => {
  const jack = stepping('step-jack'), raise = stepping('side-leg-raise-arms'), half = solve('half-jack-arms');
  for (const [i, side] of [[1, 'L'], [3, 'R']]) {
    const step = key(jack, i), lift = key(raise, i);
    assert.ok(step.footL[0] - step.footR[0] > 0.55);
    for (const edge of ['heel', 'toe']) {
      assert.ok(Math.abs(step[edge + side][1]) < 0.001);
      assert.ok(lift[edge + side][1] > 0.15);
      assert.ok(trackPoint(half.frames, edge + side).distance.max.metres < 0.001);
    }
    assert.ok(lift.palmL[0] - lift.palmR[0] > 1.55);
    for (const p of [step, key(half, 1)]) assert.ok(p['palm' + side][1] > p.head[1] + 0.34);
  }
  assert.ok(key(half, 0).hips[1] > key(half, 1).hips[1] + 0.015);
});

test('heel kicks pass through a flat stance without scuffing the toes', () => {
  for (const id of ['heel-kicks', 'butt-kick-walk']) {
    const s = stepping(id, 0.045);
    for (const [i, lift, land] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
      const p = key(s, i), heel = p['heel' + lift];
      assert.ok(heel[1] > 0.75 && heel[2] < p.hips[2] - 0.3);
      assert.ok(Math.abs(p['heel' + land][1]) < 0.001);
      assert.ok(Math.abs(p.balance[0] - p['foot' + land][0]) < 0.025);
      if (id === 'heel-kicks') assert.ok(v3Dist(p['palm' + lift], p.hips) < 0.18);
      else assert.ok(p['palm' + lift][2] > p['palm' + land][2] + 0.48);
    }
    const half = measure(s.sampleAt(s.poseTimes[1].time / 2)).points;
    for (const point of ['heelL', 'heelR', 'toeL', 'toeR']) assert.ok(Math.abs(half[point][1]) < 0.001);
  }
});

test('each sideways hamstring curl rows both elbows back as the trailing heel rises', () => {
  const s = stepping('hamstring-curl-arm-pull');
  for (const [i, lift, land] of [[1, 'R', 'L'], [3, 'L', 'R']]) {
    const open = key(s, i - 1), pull = key(s, i);
    assert.ok(open.footL[0] - open.footR[0] > 0.45);
    assert.ok(Math.abs(open.hips[0] - pull.hips[0]) > 0.2);
    assert.ok(pull['heel' + lift][1] > 0.8 && Math.abs(pull['toe' + land][1]) < 0.001);
    for (const side of ['L', 'R']) {
      assert.ok(open['palm' + side][2] > open.hips[2] + 0.6);
      assert.ok(pull['elbow' + side][2] < pull.hips[2] - 0.12);
    }
  }
});

test('heel digs touch down on the beat as the opposite hand reaches forward', () => {
  for (const id of ['dance-heel-tap', 'heel-dig-punch']) {
    const s = stepping(id, 0.035);
    const dance = id === 'dance-heel-tap';
    assert.ok(Math.abs(s.duration - (dance ? 2.4 : 1)) < 0.001);
    for (const [i, foot, reach] of [[0, 'L', 'R'], [dance ? 2 : 1, 'R', 'L']]) {
      const p = key(s, i), frame = s.sampleAt(s.poseTimes[i].time);
      assert.ok(Math.abs(p['heel' + foot][1]) < 0.001);
      assert.ok(p['toe' + foot][1] > 0.09 && p['toe' + foot][2] > 0.4);
      assert.ok(Math.abs(p['heel' + reach][1]) < 0.001 && Math.abs(p['toe' + reach][1]) < 0.001);
      assert.ok(p['palm' + reach][2] - p['arm' + reach][2] > 0.54);
      const { digits } = handGeometry(frame.fk, reach, frame.fingers[reach]);
      const tip = name => digits.find(d => d.name === name).joints.at(-1);
      const extension = tip('index')[2] - tip('middle')[2];
      assert.ok(dance ? extension > 0.08 : Math.abs(extension) < 0.015);
    }
    for (const t of [s.duration / 4, s.duration * 3 / 4]) {
      const { points: p } = measure(s.sampleAt(t));
      for (const corner of ['heelL', 'heelR', 'toeL', 'toeR']) assert.ok(Math.abs(p[corner][1]) < 0.001);
    }
  }
});

test('both low kicks clear the ground and keep a bend at full extension', () => {
  for (const id of ['dance-small-front-kick', 'low-front-kick']) {
    const s = stepping(id, 0.02);
    const dance = id === 'dance-small-front-kick';
    for (const [i, foot, other] of [[0, 'L', 'R'], [2, 'R', 'L']]) {
      const p = key(s, dance ? i : i + 1);
      const toe = p['toe' + foot], base = p['foot' + other];
      assert.ok(toe[1] > 0.15 && toe[1] < 0.3 && toe[2] - base[2] > 0.56);
      assert.ok(v3Dist(p['leg' + foot], p['foot' + foot]) < 0.817);
      assert.ok(Math.abs(p.balance[0] - base[0]) < 0.025);
      if (dance) assert.ok(p['palm' + other][2] - p['palm' + foot][2] > 0.4);
      else {
        for (const palm of [p.palmL, p.palmR]) {
          assert.ok(Math.abs(palm[1] - p.head[1]) < 0.16 && palm[2] > p.head[2] + 0.12);
        }
      }
    }
  }
});

test('the shuffle rocks on planted toes while fast feet lift one shoe at a time', () => {
  const shuffle = solve('boxer-shuffle'), quick = stepping('fast-feet-small');
  assert.ok(Math.abs(shuffle.duration - 0.7) < 0.001 && Math.abs(quick.duration - 0.5) < 0.001);
  for (const [i, side, other, sign] of [[0, 'L', 'R', 1], [1, 'R', 'L', -1]]) {
    const p = key(shuffle, i);
    assert.ok(trackPoint(shuffle.frames, 'toe' + side).distance.max.metres < 0.001);
    assert.ok(p['heel' + other][1] > 0.1 && Math.abs(p['heel' + side][1]) < 0.001);
    assert.ok(p.hips[0] * sign > 0.075);
    const q = key(quick, i);
    assert.ok(q['toe' + side][1] > 0.055 && Math.abs(q['toe' + other][1]) < 0.001);
    assert.ok(q['palm' + other][2] > q['palm' + side][2] + 0.26);
    assert.ok(trackPoint(quick.frames, 'heel' + side).y.min.metres > 0.04);
  }
});

test('the cross turns on the back toe and the upward arm swing returns through a dip', () => {
  const cross = solve('jab-cross-step'), up = solve('standing-uppercuts');
  for (const edge of ['heelL', 'toeL', 'toeR', 'heelR']) {
    assert.ok(trackPoint(up.frames, edge).distance.max.metres < 0.001);
    if (edge !== 'heelR') assert.ok(trackPoint(cross.frames, edge).distance.max.metres < 0.001);
  }
  const front = key(cross, 0), rear = key(cross, 1);
  assert.ok(front.heelL[2] - front.heelR[2] > 0.28);
  assert.ok(rear.heelR[1] > 0.1 && front.heelR[0] - rear.heelR[0] > 0.06);
  for (const [i, arm, other] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
    const p = key(cross, i), q = key(up, i);
    const dip = measure(up.sampleAt(up.poseTimes[i].time + up.duration / 4)).points;
    assert.ok(p['palm' + arm][2] > p['palm' + other][2] + 0.46);
    assert.ok(p['arm' + arm][2] > p['arm' + other][2] + 0.17);
    assert.ok(q['palm' + arm][1] > q.head[1] + 0.03);
    assert.ok(dip['palm' + other][1] < dip.head[1] - 0.34);
    assert.ok(dip.hips[1] < q.hips[1] - 0.025);
  }
});

test('standing knee lifts leave the floor before folding across the body', () => {
  for (const id of ['standing-knee-raise', 'knee-lift-pull-down', 'cross-knee-tap', 'standing-cross-crunch',
    'standing-bicycle-crunch', 'standing-side-crunch', 'standing-knee-hug', 'knee-to-chest-hip-stretch']) {
    const s = solve(id);
    const feet = trackFeet(playbackFrames(s));
    assert.equal(feet.offFloor, 0, id);
    assert.ok(feet.maxGap.metres < 0.03, id);
    for (const foot of [feet.footL, feet.footR]) {
      assert.ok(foot.maxSlide.travel < 0.01, id);
    }
    const p = key(s, 1);
    assert.ok(p.footL[1] > 0.4 && Math.abs(p.toeR[1]) < 0.001, id);
  }
});
