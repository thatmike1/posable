import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, playbackFrames, trackFeet } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist, v3Lerp } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = [[0, 'R', 'L', 1], [2, 'L', 'R', -1]];

function planted(s, side, from = 0, to = s.duration) {
  const start = measure(s.sampleAt(from)).points;
  for (const f of s.frames) {
    if (f.time < from || f.time > to) continue;
    const { points } = measure(f);
    for (const edge of ['heel' + side, 'toe' + side]) {
      assert.ok(Math.abs(points[edge][1]) < 0.001, s.move.id + ' ' + edge);
      assert.ok(v3Dist(points[edge], start[edge]) < 0.001, s.move.id + ' at ' + f.time);
    }
  }
}

test('tree poses shift the weight first and rest the heel on the ankle or the sole on the calf', () => {
  const low = ['easy-tree-pose', 'tree-pose-kickstand', 'yoga-tree-kickstand'];
  for (const id of [...low, 'tree-pose-calf', 'tree-pose-arms-up', 'tree-pose-hands-heart']) {
    const s = solve(id);
    for (const [i, base, raised, sign] of sides) {
      const { time, via } = s.poseTimes[i];
      planted(s, base, time, s.poseTimes[i + 2]?.time);
      const shift = measure(s.sampleAt(via[0].time)).points;
      assert.ok(shift.hips[0] * sign < -0.07);
      assert.ok(shift['heel' + raised][1] < 0.001);
      const pose = key(s, i + 1);
      const ankle = pose['foot' + base], knee = pose['knee' + base];
      assert.ok(Math.abs(pose.hips[0] - ankle[0]) < 0.02);
      assert.ok((pose['knee' + raised][0] - ankle[0]) * sign > 0.23);
      if (low.includes(id)) {
        assert.ok(v3Dist(pose['heel' + raised], ankle) < 0.065);
        assert.ok(Math.abs(pose['toe' + raised][1]) < 0.001);
      } else {
        for (const edge of ['heel' + raised, 'toe' + raised]) {
          const foot = pose[edge];
          const fraction = (foot[1] - ankle[1]) / (knee[1] - ankle[1]);
          assert.ok(fraction > 0.2 && fraction < 0.85);
          const gap = v3Dist(foot, v3Lerp(ankle, knee, fraction));
          assert.ok(gap > 0.045 && gap < 0.07, id + ' ' + gap);
        }
      }
      if (id === 'easy-tree-pose') {
        assert.ok(v3Dist(pose.palmL, pose.hips) < 0.18 && v3Dist(pose.palmR, pose.hips) < 0.18);
      } else if (id === 'tree-pose-arms-up' || id === 'yoga-tree-kickstand') {
        assert.ok(Math.min(pose.palmL[1], pose.palmR[1]) > pose.head[1] + 0.2);
      } else {
        assert.ok(v3Dist(pose.palmL, pose.palmR) < 0.002);
        assert.ok(pose.palmL[1] > pose.hips[1] + 0.30 && pose.palmL[1] < pose.neck[1]);
      }
    }
  }
});

test('the opposite palm meets the lifted knee after the weight shifts', () => {
  const s = solve('single-leg-cross-reach');
  for (const [i, base, raised] of sides) {
    planted(s, base, s.poseTimes[i].time, s.poseTimes[i + 2]?.time);
    const p = key(s, i + 1);
    const gap = v3Dist(p['palm' + base], p['knee' + raised]);
    assert.ok(gap > 0.05 && gap < 0.08 && p['palm' + base][1] > p['knee' + raised][1]);
    assert.ok(p['knee' + raised][2] > 0.35);
  }
  assert.equal(s.armCorrection, undefined);
});

test('open gate turns the raised thigh from front to side at a steady height on each leg', () => {
  const s = solve('knee-raise-open-gate');
  for (const [i, base, raised, sign] of [[0, 'R', 'L', 1], [3, 'L', 'R', -1]]) {
    planted(s, base, s.poseTimes[i].time, s.poseTimes[i + 3]?.time);
    const knee = 'knee' + raised;
    const front = key(s, i + 1)[knee], out = key(s, i + 2)[knee];
    assert.ok(front[2] > 0.35 && out[2] < 0.15 && (out[0] - front[0]) * sign > 0.35);
    for (const f of s.frames) {
      if (f.time < s.poseTimes[i + 1].time || f.time > s.poseTimes[i + 2].time) continue;
      assert.ok(Math.abs(f.fk.worldPos[knee][1] - front[1]) < 0.01);
    }
  }
});

test('the three clock taps reach the floor and lift clear between directions', () => {
  const s = solve('clock-reach-foot');
  planted(s, 'R');
  assert.ok(key(s, 1).toeL[2] > 0.4 && key(s, 2).toeL[0] > 0.35 && key(s, 3).toeL[2] < -0.35);
  for (const i of [1, 2, 3]) {
    const p = key(s, i), { via } = s.poseTimes[i];
    assert.ok(Math.abs(p.toeL[1]) < 0.002 && p.heelL[1] > 0.08);
    assert.ok(measure(s.sampleAt(via[0].time)).lowestY.footL > 0.06);
  }
  const start = key(s, 0);
  for (const f of s.frames) {
    for (const b of ['kneeR', 'hips', 'neck']) assert.ok(v3Dist(f.fk.worldPos[b], start[b]) < 0.001);
  }
});

test('single-leg holds keep the heel and toe planted while the active limb moves', () => {
  for (const id of ['balance-single-leg-stand', 'balance-foot-behind-hold',
    'balance-knee-raise-hold', 'balance-slow-march', 'balance-airplane-mild']) {
    const s = solve(id);
    for (const [i, base, raised] of sides) {
      planted(s, base, s.poseTimes[i].time, s.poseTimes[i + 2]?.time);
      const p = key(s, i + 1);
      const hold = s.poseTimes[i + 1];
      assert.ok(Math.abs(p.hips[0] - p['foot' + base][0]) < 0.025);
      assert.ok(measure(s.sampleAt(hold.time)).lowestY['foot' + raised] > 0.04);
      if (id === 'balance-knee-raise-hold') {
        assert.ok(Math.abs(p['leg' + raised][1] - p['knee' + raised][1]) < 0.01);
        assert.ok(Math.abs(hold.holdEnd - hold.time - 3) < 0.001);
      }
      if (id === 'balance-foot-behind-hold') {
        assert.ok(v3Dist(p.kneeL, p.kneeR) < 0.13 && p['foot' + raised][2] < -0.25);
      }
      if (id === 'balance-airplane-mild') {
        assert.ok(p.head[2] - p.hips[2] > 0.24 && p['foot' + raised][2] < -0.5);
      }
    }
  }
  for (const id of ['clock-reach-arm', 'single-leg-arms-overhead', 'single-leg-head-turns']) {
    const s = solve(id);
    planted(s, 'R');
    const start = key(s, 0);
    for (const f of s.frames) {
      assert.ok(v3Dist(start.footL, f.fk.worldPos.footL) < 0.001);
      assert.ok(measure(f).lowestY.footL > 0.04);
    }
  }
});

test('tandem movements put one heel at the other toe without sliding the back foot', () => {
  for (const [id, length] of [['heel-to-toe-stand', 2], ['heel-to-toe-walk-in-place', 3]]) {
    const s = solve(id);
    for (const [i, back, ahead] of [[0, 'R', 'L'], [length, 'L', 'R']]) {
      const start = s.poseTimes[i].time, to = s.poseTimes[i + length]?.time ?? s.duration;
      planted(s, back, start, to);
      const j = i + length - 1;
      const p = key(s, j);
      assert.ok(v3Dist(p['heel' + ahead], p['toe' + back]) < 0.003);
      planted(s, ahead, s.poseTimes[j].time, s.poseTimes[j].holdEnd);
      const steps = s.frames.filter(f => f.time >= start && f.time < to);
      assert.ok(steps.some(f => measure(f).lowestY['foot' + ahead] > 0.06));
    }
  }
  const s = solve('tandem-arm-swings');
  planted(s, 'L');
  planted(s, 'R');
  assert.ok(v3Dist(key(s, 0).heelL, key(s, 0).toeR) < 0.003);
  for (const side of ['L', 'R']) assert.ok(v3Dist(key(s, 0)['hand' + side], key(s, 1)['hand' + side]) > 0.6);
});

test('the side step holds the new footprint until the other foot has returned to the floor', () => {
  const s = solve('side-step-and-hold');
  for (const [i, base, raised, sign] of [[0, 'L', 'R', 1], [4, 'R', 'L', -1]]) {
    const [start, land, hold, back] = s.poseTimes.slice(i, i + 4);
    planted(s, raised, start.time, land.time);
    planted(s, base, land.time, back.time);
    planted(s, raised, back.time, s.poseTimes[i + 4]?.time);
    const p = key(s, i + 2);
    assert.ok(p.hips[0] * sign > 0.34);
    assert.ok(Math.abs(hold.holdEnd - hold.time - 2) < 0.001);
    assert.ok(measure(s.sampleAt(hold.time)).lowestY['foot' + raised] > 0.09);
    assert.ok(v3Dist(p['foot' + base], key(s, i)['foot' + base]) > 0.25);
  }
  for (const f of s.frames) {
    const { lowestY } = measure(f);
    assert.ok(Math.min(lowestY.footL, lowestY.footR) < 0.001);
  }
  const rock = solve('balance-weight-shift-side');
  planted(rock, 'L');
  planted(rock, 'R');
  assert.ok(key(rock, 1).hips[0] - key(rock, 3).hips[0] > 0.24);
});

test('supported swings and balances keep one palm on the chair throughout the transfer', () => {
  for (const id of ['balance-leg-swing-front-back', 'balance-leg-swing-side', 'single-leg-mini-hinge',
    'balance-side-leg-raise-hold', 'balance-back-leg-raise-hold']) {
    const s = solve(id);
    assert.equal(s.move.support, 'chair-back');
    const start = key(s, 0), reach = key(s, 1);
    for (const f of s.frames) {
      const { points, lowestY } = measure(f);
      assert.ok(v3Dist(points.palmR, start.palmR) < 0.001 && Math.abs(points.palmR[1] - 1.05) < 0.001);
      if (id.includes('swing')) {
        for (const b of ['neck', 'hips', 'kneeR']) assert.ok(v3Dist(points[b], start[b]) < 0.001);
        assert.ok(lowestY.footL > 0.015);
        // check the crossing foot against the standing shoe and the near chair post.
        for (const p of [points.toeL, points.footL, points.heelL]) {
          assert.ok(Math.hypot(p[0] + 0.24, p[2] - 0.41) > 0.08);
          for (const q of [points.toeR, points.footR, points.heelR]) assert.ok(v3Dist(p, q) > 0.075);
        }
      }
    }
    if (s.poseTimes.length === 4) {
      for (const [i, base, raised] of sides) {
        planted(s, base, s.poseTimes[i].time, s.poseTimes[i + 2]?.time);
        const { time, holdEnd } = s.poseTimes[i + 1];
        assert.ok(Math.abs(holdEnd - time - 3) < 0.001);
        assert.ok(measure(s.sampleAt(time)).lowestY['foot' + raised] > 0.05);
      }
    } else {
      planted(s, 'R');
      if (id.endsWith('hinge')) {
        assert.ok(reach.hips[2] < -0.06 && reach.neck[2] > 0.13);
      } else if (id.endsWith('side')) {
        assert.ok(start.footL[0] > 0.35 && reach.footL[0] < reach.footR[0] && reach.footL[2] > 0.2);
      } else {
        assert.ok(start.footL[2] > 0.35 && reach.footL[2] < -0.35);
      }
    }
  }
});

test('wide stances bend in the direction of the toes and load the leading leg', () => {
  for (const id of ['wide-mini-squat', 'goddess-pose-gentle', 'inner-thigh-stretch']) {
    const s = solve(id);
    planted(s, 'L');
    planted(s, 'R');
    const start = key(s, 0);
    assert.ok(start.footL[0] - start.footR[0] > 0.60);
    for (const [i, other, side, sign] of sides) {
      const shifting = id === 'inner-thigh-stretch';
      const p = key(s, shifting ? i + 1 : 1);
      const heel = p['heel' + side], toe = p['toe' + side], knee = p['knee' + side];
      const dx = toe[0] - heel[0], dz = toe[2] - heel[2];
      const lateral = ((knee[0] - heel[0]) * dz - (knee[2] - heel[2]) * dx) / Math.hypot(dx, dz);
      assert.ok(Math.abs(lateral) < 0.006);
      assert.ok(p.hips[1] < start.hips[1] - 0.07);
      if (shifting) {
        assert.ok(p.hips[0] * sign > 0.15);
        assert.ok(v3Dist(p['leg' + other], p['foot' + other]) > 0.81);
      }
      if (id === 'goddess-pose-gentle') {
        assert.ok(p['hand' + side][1] > p['elbow' + side][1] + 0.23);
      }
    }
  }
});

test('each forward toe tap touches down with the heel raised and lifts clear on return', () => {
  const s = solve('forward-toe-taps');
  for (const [i, base, raised] of sides) {
    planted(s, base, s.poseTimes[i].time, s.poseTimes[i + 2]?.time);
    const p = key(s, i + 1);
    const toe = p['toe' + raised];
    assert.ok(toe[2] > 0.4 && Math.abs(toe[1]) < 0.001 && p['heel' + raised][1] > 0.1);
    for (const via of [s.poseTimes[i].via[1], s.poseTimes[i + 1].via[0]]) {
      assert.ok(measure(s.sampleAt(via.time)).lowestY['foot' + raised] > 0.04);
    }
  }
});

test('both standing balances transfer weight before the free foot moves', () => {
  for (const id of ['single-leg-balance', 'standing-bird-dog']) {
    const s = solve(id);
    const feet = trackFeet(s.frames);
    assert.equal(feet.offFloor, 0);
    assert.ok(feet.maxGap.metres < 0.01);
    for (const foot of [feet.footL, feet.footR]) {
      assert.equal(foot.contacts.length, 2);
      assert.ok(foot.maxSlide.travel < 0.01);
    }
    const balance = id === 'single-leg-balance';
    if (balance) {
      // the chair is nearby for this exercise. the arms open freely beside it.
      assert.equal(s.move.support, 'chair-back');
      for (const f of s.frames) {
        const { points: p, declared } = measure(f);
        assert.ok(!declared.some(c => c.startsWith('supportHand')));
        assert.ok(p.palmL[2] < 0.1 && p.palmR[2] < 0.1);
      }
    }
    for (const i of [1, 3]) {
      const [base, active] = (i === 1) === balance ? ['R', 'L'] : ['L', 'R'];
      planted(s, base, s.poseTimes[i - 1].time, s.poseTimes[i + 1]?.time);
      const p = key(s, i), foot = p['foot' + base];
      assert.ok(Math.hypot(p.balance[0] - foot[0], p.balance[2] - foot[2]) < 0.035);
      assert.ok(p['toe' + active][1] > 0.09);
      if (balance) {
        assert.ok(p.palmL[0] - p.palmR[0] > 1.5);
        assert.ok(p['toe' + active][1] < 0.12);
      } else {
        const { time, holdEnd } = s.poseTimes[i];
        assert.ok(Math.abs(holdEnd - time - 1) < 0.001);
        assert.ok(p['foot' + active][2] < foot[2] - 0.55);
        const reach = p['palm' + base];
        assert.ok(reach[1] > p.head[1] + 0.06 && reach[2] > p.head[2] + 0.45);
      }
    }
  }
});

test('the opening and closing hip gates turn in opposite directions and switch legs', () => {
  for (const id of ['hip-gate-open', 'hip-gate-close']) {
    const s = solve(id);
    assert.equal(s.armCorrection, undefined);
    for (const [i, base, raised, sign] of [[0, 'R', 'L', 1], [3, 'L', 'R', -1]]) {
      planted(s, base, s.poseTimes[i].time, s.poseTimes[i + 3]?.time);
      const shift = measure(s.sampleAt(s.poseTimes[i].via[0].time)).points;
      assert.ok(shift.hips[0] * sign < -0.07 && Math.abs(shift['heel' + raised][1]) < 0.001);
      const knee = 'knee' + raised, hip = 'leg' + raised;
      const front = key(s, i + (id === 'hip-gate-open' ? 1 : 2));
      const out = key(s, i + (id === 'hip-gate-open' ? 2 : 1));
      assert.ok(front[knee][2] - front[hip][2] > 0.41);
      assert.ok((out[knee][0] - out[hip][0]) * sign > 0.38);
      for (const f of s.frames) {
        if (f.time < s.poseTimes[i + 1].time || f.time > s.poseTimes[i + 2].holdEnd) continue;
        const p = f.fk.worldPos;
        assert.ok(Math.abs(p[knee][1] - p[hip][1]) < 0.02);
      }
    }
  }
});

test('both shoes lift cleanly before turning in all three gate sequences', () => {
  for (const id of ['hip-gate-open', 'hip-gate-close', 'knee-raise-open-gate']) {
    const feet = trackFeet(solve(id).frames);
    assert.equal(feet.offFloor, 0);
    for (const foot of [feet.footL, feet.footR]) {
      assert.ok(foot.maxSlide.travel < 0.008, id);
      assert.ok(foot.maxLift.metres > 0.24);
    }
  }
});

test('lifting into a balance does not sweep the sole across the floor', () => {
  for (const id of ['balance-single-leg-stand', 'balance-foot-behind-hold', 'balance-knee-raise-hold', 'balance-slow-march',
    'single-leg-cross-reach', 'balance-airplane-mild', 'balance-back-leg-raise-hold',
    'balance-side-leg-raise-hold', 'warrior-3-gentle']) {
    const s = solve(id);
    const feet = trackFeet(playbackFrames(s));
    assert.equal(feet.offFloor, 0, id);
    assert.ok(feet.maxGap.metres < 0.03, id);
    for (const foot of [feet.footL, feet.footR]) {
      assert.ok(foot.maxSlide.travel < 0.01, id);
    }
    const start = s.poseTimes[0].holdEnd, duration = s.poseTimes[1].time - start;
    const active = id === 'warrior-3-gentle' ? 'footR' : 'footL';
    const ankle = Array.from({ length: 33 }, (_, i) =>
      s.sampleAt(start + duration * i / 32).fk.worldPos[active]);
    const steps = ankle.slice(1).map((a, i) => v3Dist(a, ankle[i]));
    const average = steps.reduce((sum, d) => sum + d, 0) / steps.length;
    assert.ok(Math.max(...steps) < 2.75 * average, id + ' rushes into the hold');
  }
});

test('the side step takes the weight on landing and the clock taps lift between contacts', () => {
  for (const id of ['side-step-and-hold', 'clock-reach-foot']) {
    const { footL, footR, maxGap, offFloor } = trackFeet(playbackFrames(solve(id)));
    assert.equal(offFloor, 0, id);
    assert.ok(maxGap.metres < 0.03, id + ' moves past the supporting foot');
    assert.ok(footL.maxSlide.travel < 0.01 && footR.maxSlide.travel < 0.01, id + ' drags a shoe');
    if (id === 'clock-reach-foot') {
      assert.equal(footR.contacts.length, 1);
      assert.equal(footL.contacts.length, 3);
      for (const { start, end } of footL.contacts) assert.ok(end - start >= 0.5 && end - start < 0.7);
    }
  }
});

test('the moving shoe clears the floor on a step, a tap and a lunge', () => {
  for (const id of ['forward-toe-taps', 'cross-leg-side-stretch', 'warrior-1-gentle', 'reverse-lunge-knee-drive']) {
    const s = solve(id);
    const frames = playbackFrames(s);
    const { footL, footR, offFloor, maxGap } = trackFeet(frames);
    assert.equal(offFloor, 0, id);
    assert.ok(maxGap.metres < 0.1, id + ' steps beyond the planted foot');
    for (const foot of [footL, footR]) {
      assert.ok(foot.maxSlide.travel < 0.01, id + ' drags a shoe');
      assert.ok(foot.maxLift.metres > 0.073, id + ' skips a step');
    }
    if (id === 'reverse-lunge-knee-drive') {
      for (let i = 1; i < frames.length; i++) {
        const a = frames[i - 1], b = frames[i];
        const d = v3Dist(measure(a).points.head, measure(b).points.head);
        assert.ok(d < 0.9 * (b.time - a.time), 'head lurches into the lunge');
      }
    }
  }
});
