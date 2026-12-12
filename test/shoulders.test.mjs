import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = ['L', 'R'];

function steady(s) {
  assert.equal(s.armCorrection, undefined, s.move.id);
  for (const point of ['heelL', 'heelR', 'toeL', 'toeR', 'hips']) {
    assert.ok(trackPoint(s.frames, point).distance.max.metres < 0.001, s.move.id + ' ' + point);
  }
}

test('the trunk turns each way with level hands, a following head and stationary hips', () => {
  const s = solve('t-arms-trunk-rotation');
  steady(s);
  for (const f of s.frames) {
    const { worldPos: w, worldRot: r } = f.fk;
    assert.ok(Math.abs(w.handL[1] - w.handR[1]) < 0.001);
    assert.ok(Math.abs(w.armL[1] - w.handL[1]) < 0.001);
    assert.ok(m3MulVec(r.hips, [0, 0, 1])[2] > 0.999);
  }
  for (const [i, sign] of [[1, 1], [3, -1]]) {
    const { fk } = s.sampleAt(s.poseTimes[i].time);
    assert.ok(m3MulVec(fk.worldRot.neck, [0, 0, 1])[0] * sign > 0.8);
    assert.ok(fk.worldPos.handR[2] * sign > 0.55 && fk.worldPos.handL[2] * sign < -0.55);
  }
});

test('the chest lifts after the arms rise and the separate posture reset holds for three seconds', () => {
  const lift = solve('thoracic-reach-up'), reset = solve('posture-reset');
  steady(lift);
  steady(reset);
  const mid = measure(lift.sampleAt(lift.poseTimes[0].via.at(-1).time)).points;
  const top = key(lift, 1);
  assert.ok(mid.palmL[1] > mid.head[1] + 0.28);
  assert.ok(top.head[2] < mid.head[2] - 0.1);
  assert.ok(Math.abs(reset.poseTimes[1].holdEnd - reset.poseTimes[1].time - 3) < 0.001);
  const bent = key(reset, 0), tall = key(reset, 1);
  assert.ok(tall.head[1] > bent.head[1] + 0.05 && tall.head[2] < bent.head[2] - 0.20);
  assert.ok(tall.armL[2] < bent.armL[2] - 0.18);
});

test('the rounded arms leave space between the palms and both open stretches reach behind', () => {
  const round = solve('round-and-open');
  const start = key(round, 0);
  assert.ok(v3Dist(start.palmL, start.palmR) > 0.14 && v3Dist(start.palmL, start.palmR) < 0.22);
  assert.ok(start.elbowL[0] - start.elbowR[0] > 0.64);
  assert.ok(start.head[1] < key(round, 1).head[1] - 0.09);
  for (const s of [round, solve('arms-back-chest-stretch')]) {
    steady(s);
    const p = key(s, 1);
    for (const side of sides) {
      const palm = p['palm' + side], shoulder = p['arm' + side];
      assert.ok(palm[2] < shoulder[2] - 0.14 && palm[1] > shoulder[1] + 0.08);
    }
  }
});

test('scapular push-pull moves the hands through the shoulders and keeps the arms straight', () => {
  const s = solve('protraction-retraction');
  steady(s);
  for (const side of sides) {
    const hand = 'hand' + side, arm = 'arm' + side;
    const relative = trackPoint(s.frames, hand, arm);
    assert.ok(relative.distance.min.metres > 0.539);
    assert.ok(relative.travel < 0.001);
    assert.ok(key(s, 0)[hand][2] > key(s, 1)[hand][2] + 0.11);
  }
});

test('one hand drops behind the head as the opposite palm comes to the raised elbow', () => {
  const s = solve('overhead-triceps-stretch');
  steady(s);
  for (const [i, raised, pressing] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
    const { time, holdEnd } = s.poseTimes[i];
    for (const f of s.frames) {
      if (f.time < time || f.time > holdEnd) continue;
      const p = measure(f).points, elbow = p['elbow' + raised];
      const behind = p['palm' + raised], press = p['palm' + pressing];
      assert.ok(elbow[1] > p.head[1] + 0.11 && press[1] > elbow[1] + 0.04);
      assert.ok(v3Dist(elbow, press) < 0.06);
      assert.ok(behind[1] < p.head[1] - 0.12 && behind[2] < p.head[2] - 0.18);
      assert.ok(Math.abs(behind[0] - p.head[0]) < 0.1);
    }
  }
});

test('both hands touch the shoulders with the fingertips and then extend in the cued direction', () => {
  for (const id of ['hands-to-shoulders', 'chair-hands-to-shoulders']) {
    const s = solve(id);
    steady(s);
    for (const side of sides) {
      const arm = 'arm' + side;
      for (const i of s.move.seated ? [0, 2] : [1]) {
        const p = key(s, i);
        for (const digit of ['index', 'middle', 'ring', 'little']) {
          const gap = v3Dist(p[digit + side], p[arm]);
          assert.ok(gap > 0.06 && gap < 0.085, id + ' ' + digit);
        }
      }
      if (s.move.seated) {
        const up = key(s, 1), low = key(s, 3);
        assert.ok(up['middle' + side][1] > up.head[1] + 0.36);
        assert.ok(low['middle' + side][1] < low.hips[1]);
      } else {
        const wide = key(s, 0);
        assert.ok(Math.abs(wide['middle' + side][0] - wide[arm][0]) > 0.7);
        assert.ok(trackPoint(s.frames, 'elbow' + side).distance.max.metres < 0.001);
      }
    }
  }
});

test('both curls keep the elbows tucked and turn the closed hands towards the shoulders', () => {
  for (const id of ['biceps-curl', 'chair-biceps-curl']) {
    const s = solve(id);
    steady(s);
    const top = s.sampleAt(s.poseTimes[1].time), p = measure(top).points;
    for (const side of sides) {
      const arm = 'arm' + side, elbow = 'elbow' + side;
      assert.ok(trackPoint(s.frames, elbow).distance.max.metres < 0.001);
      assert.ok(Math.abs(p[elbow][0] - p[arm][0]) < 0.07);
      assert.ok(m3MulVec(top.fk.worldRot['hand' + side], [0, 0, -1])[2] < -0.8);
      assert.ok(v3Dist(p['palm' + side], p[arm]) < 0.13);
      assert.ok(v3Dist(p['middle' + side], p['palm' + side]) < 0.055);
      assert.ok(key(s, 0)['palm' + side][1] < p[arm][1] - 0.55);
    }
    assert.ok(s.duration - s.poseTimes[1].holdEnd >= 1.5);
  }
});

test('the Y points both thumbs up and the T draws the shoulders back after the arms rise', () => {
  const y = solve('y-raise'), t = solve('t-raise');
  steady(y);
  steady(t);
  const end = key(y, 1), wide = key(t, 1);
  const sideLift = measure(t.sampleAt(t.poseTimes[0].via.at(-1).time)).points;
  for (const side of sides) {
    const arm = 'arm' + side, hand = 'hand' + side;
    assert.ok(end['thumb' + side][1] > end[hand][1] + 0.11);
    assert.ok(Math.abs(end[hand][0] - end[arm][0]) > 0.29);
    assert.ok(end[hand][1] > end[arm][1] + 0.42);
    assert.ok(Math.abs(wide[hand][0] - wide[arm][0]) > 0.539);
    assert.ok(Math.abs(wide[hand][1] - wide[arm][1]) < 0.001);
    assert.ok(wide[arm][2] < sideLift[arm][2] - 0.04);
  }
});

test('both front and lateral raises stop at shoulder height and lower more slowly', () => {
  for (const chair of ['', 'chair-']) {
    for (const direction of ['front', 'lateral']) {
      const id = chair + direction + '-raise';
      const s = solve(id);
      steady(s);
      for (const side of sides) {
        const arm = 'arm' + side, hand = 'hand' + side;
        const low = key(s, 0), high = key(s, 1);
        assert.ok(low[hand][1] < low[arm][1] - 0.49, id);
        assert.ok(Math.abs(high[hand][1] - high[arm][1]) < 0.002, id);
        if (direction === 'front') {
          assert.ok(high[hand][2] - high[arm][2] > 0.53, id);
        } else {
          assert.ok(Math.abs(high[hand][0] - high[arm][0]) > 0.525, id);
          const bend = high[hand][2] - high['elbow' + side][2];
          assert.ok(chair ? Math.abs(bend) < 0.001 : bend > 0.06 && bend < 0.08, id);
        }
      }
      assert.ok(s.duration - s.poseTimes[1].holdEnd > s.poseTimes[1].time);
    }
  }
});

test('the seated breathing cycle opens wide on the way up and again on the way down', () => {
  const s = solve('chair-breathing-arms');
  steady(s);
  for (const i of [1, 3]) {
    const p = key(s, i);
    assert.ok(p.handL[0] - p.handR[0] > 1.49);
  }
  const top = key(s, 2);
  assert.ok(top.handL[1] > top.head[1] + 0.3 && top.handR[1] > top.head[1] + 0.3);
  assert.ok(s.poseTimes[2].time > 3 && s.duration - s.poseTimes[2].holdEnd > 3.5);
});

test('the forearms rotate around fixed elbows at shoulder height or by the sides', () => {
  for (const id of ['goalpost-rotation', 'external-rotation']) {
    const s = solve(id);
    steady(s);
    const start = key(s, 0), end = key(s, 1);
    for (const side of sides) {
      const arm = 'arm' + side, elbow = 'elbow' + side, hand = 'hand' + side;
      assert.ok(trackPoint(s.frames, elbow).distance.max.metres < 0.001);
      assert.ok(start[hand][2] > start[elbow][2] + 0.249);
      if (id === 'goalpost-rotation') {
        assert.ok(Math.abs(start[arm][1] - start[elbow][1]) < 0.001);
        assert.ok(end[hand][1] > end[elbow][1] + 0.249);
      } else {
        assert.ok(Math.abs(start[arm][0] - start[elbow][0]) < 0.03);
        assert.ok(Math.abs(end[hand][0] - end[elbow][0]) > 0.22);
      }
    }
  }
});

test('the snow angel and the seated press keep the forearms upright throughout the slide', () => {
  for (const id of ['standing-snow-angel', 'chair-shoulder-press']) {
    const s = solve(id);
    steady(s);
    for (const side of sides) {
      const hand = 'hand' + side, elbow = 'elbow' + side;
      for (const f of s.frames) {
        const w = f.fk.worldPos;
        assert.ok(w[hand][1] > w[elbow][1] + 0.248);
      }
      const low = key(s, 0), high = key(s, 1);
      assert.ok(low[elbow][1] < low['arm' + side][1] - 0.16);
      assert.ok(high[hand][1] - low[hand][1] > 0.45);
    }
  }
});

test('the arms spread level on the pull-apart and the elbows go behind the torso on the seated row', () => {
  const spread = solve('pull-aparts'), row = solve('chair-rowing');
  steady(spread);
  steady(row);
  const a = key(spread, 0), b = key(spread, 1);
  assert.ok(a.handL[0] - a.handR[0] < 0.35);
  assert.ok(b.handL[0] - b.handR[0] > 1.45);
  for (const side of sides) {
    const arm = 'arm' + side, hand = 'hand' + side;
    for (const f of spread.frames) {
      const w = f.fk.worldPos;
      assert.ok(Math.abs(w[arm][1] - w[hand][1]) < 0.001);
    }
    const reach = key(row, 0), pull = key(row, 1);
    assert.ok(reach[hand][2] > reach[arm][2] + 0.53);
    assert.ok(pull['elbow' + side][2] < pull[arm][2] - 0.13);
    assert.ok(pull[arm][2] < reach[arm][2] - 0.15);
  }
});

test('the standing reach adds a side bend while the chair reach stays upright', () => {
  for (const id of ['overhead-reach', 'chair-overhead-reach']) {
    const s = solve(id);
    steady(s);
    for (const [i, side, sign] of [[0, 'L', 1], [2, 'R', -1]]) {
      const high = key(s, i), low = key(s, i + 1);
      assert.ok(high['palm' + side][1] > high.head[1] + 0.38);
      assert.ok(low['palm' + side][1] < low.hips[1]);
      const lean = (low.head[0] - high.head[0]) * sign;
      assert.ok(s.move.seated ? Math.abs(lean) < 0.01 : lean > 0.075);
    }
  }
});

test('both hands stay in front for the alternating reach, one goes behind for the pendulum', () => {
  const reach = solve('alternating-reach-forward'), swing = solve('arm-pendulum');
  steady(reach);
  steady(swing);
  for (const [i, active, rest] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
    const a = key(reach, i), b = key(swing, i);
    assert.ok(a['palm' + active][2] > a['palm' + rest][2] + 0.21);
    assert.ok(a['palm' + rest][2] > a.hips[2] + 0.48);
    assert.ok(b['palm' + active][2] > b.hips[2] + 0.5);
    assert.ok(b['palm' + rest][2] < b.hips[2] - 0.4);
  }
});

test('the diagonal shoulder exercise starts at the opposite hip and turns the palm outward', () => {
  const s = solve('sword-draw');
  steady(s);
  const a = key(s, 0), b = key(s, 1);
  assert.ok(a.palmL[0] < -0.11 && Math.abs(a.palmL[1] - a.hips[1]) < 0.01);
  assert.ok(a.palmL[2] > 0.09 && a.palmL[2] < 0.14);
  assert.ok(b.palmL[0] > 0.6 && b.palmL[1] > b.head[1] + 0.15);
  for (const [i, sign] of [[0, -1], [1, 1]]) {
    const hand = s.sampleAt(s.poseTimes[i].time).fk.worldRot.handL;
    assert.ok(m3MulVec(hand, [0, 0, -1])[2] * sign > 0.9);
  }
});

test('the fists take turns, passing the chin or shoulders together between extensions', () => {
  for (const id of ['punches', 'chair-punches', 'overhead-punches', 'chair-overhead-punches']) {
    const s = solve(id);
    steady(s);
    const up = id.includes('overhead');
    for (const [i, side] of [[0, 'L'], [1, 'R']]) {
      const f = s.sampleAt(s.poseTimes[i].via[1].time), both = measure(f).points;
      const end = key(s, i), palm = end['palm' + side];
      for (const arm of sides) {
        const folded = both['palm' + arm];
        const from = up ? both['arm' + arm] : both.head;
        assert.ok(v3Dist(folded, from) < (up ? 0.17 : 0.22));
        assert.ok(v3Dist(both['middle' + arm], folded) < 0.05);
      }
      assert.ok(up ? palm[1] > end.head[1] + 0.38 : palm[2] > end.head[2] + 0.65);
      const length = v3Dist(end['hand' + side], end['arm' + side]);
      assert.ok(length < 0.539 && length > 0.53, id);
    }
  }
});
