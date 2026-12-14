import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, pointOn, trackFeet } from 'posable/author';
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

function fixedShoes(solved) {
  const start = measure(solved.frames[0]).points;
  for (const frame of solved.frames) {
    const p = measure(frame).points;
    for (const key of ['heelL', 'heelR', 'toeL', 'toeR']) assert.ok(v3Dist(start[key], p[key]) < 0.001);
  }
}

test('the disco point goes from an overhead diagonal across to the other hip, switching after eight', () => {
  for (const [id, reps] of [['dance-disco-point', 16], ['funny-disco-point', 1]]) {
    const s = solve(id);
    fixedShoes(s);
    assert.equal(s.poseTimes.length, 2 * reps);
    assert.ok(Math.abs(s.duration - 2 * reps * 60 / byId(moves, id).bpm) < 0.01);
    for (const [i, pose] of s.poseTimes.entries()) {
      const p = measure(s.sampleAt(pose.time)).points;
      const [active, rest, sign] = i < 16 ? ['R', 'L', -1] : ['L', 'R', 1];
      const tip = p['index' + active];
      const [x, y] = v3Sub(tip, p['hand' + active]);
      const direction = i % 2 ? -1 : 1;
      assert.ok(direction * x * sign > 0.08 && direction * y > 0.12);
      assert.ok(v3Dist(tip, p['middle' + active]) > 0.1);
      assert.ok(i % 2 ? tip[1] < p.hips[1] - 0.08 : tip[1] > p.head[1] + 0.24);
      assert.ok(p.hips[0] * direction * sign > 0.05);
      assert.ok(v3Dist(v3Sub(p['palm' + rest], p.hips), [-sign * 0.17, 0.04, 0.01]) < 0.04);
    }
  }
});

test('both floss dances send straight arms against the hips and pass on both sides of the waist', () => {
  for (const id of ['dance-floss-gentle', 'funny-floss']) {
    const s = solve(id);
    fixedShoes(s);
    const behind = new Set();
    for (const { time } of s.poseTimes) {
      const p = measure(s.sampleAt(time)).points;
      if (Math.abs(p.hips[0]) < 0.01) continue;
      const sway = Math.sign(p.hips[0]);
      for (const side of ['L', 'R']) {
        const [x, , z] = v3Sub(p['palm' + side], p.hips);
        assert.ok(x * sway < -0.05 && Math.abs(z) > 0.25);
        assert.ok(v3Dist(p['arm' + side], p['hand' + side]) > 0.53);
        if (z < 0) behind.add(side);
      }
    }
    assert.equal(behind.size, 2);
  }
});

test('the cabbage patch carries two separate fists around one flat circle every two beats', () => {
  const s = solve('dance-cabbage-patch');
  fixedShoes(s);
  assert.ok(Math.abs(s.duration - 120 / byId(moves, s.move.id).bpm) < 0.001);
  const midpoints = s.poseTimes.map(({ time }) => {
    const p = measure(s.sampleAt(time)).points;
    return p.palmL.map((v, i) => (v + p.palmR[i]) / 2);
  });
  assert.ok(midpoints[0][0] > 0.17 && midpoints[2][0] < -0.17);
  assert.ok(midpoints[1][2] - midpoints[3][2] > 0.24);
  for (const f of s.frames) {
    const p = measure(f).points;
    const gap = v3Dist(p.palmL, p.palmR);
    assert.ok(gap > 0.18 && gap < 0.24);
    for (const side of ['L', 'R']) {
      assert.ok(Math.abs(p['palm' + side][1] - midpoints[0][1]) < 0.015);
      assert.ok(v3Dist(p['middle' + side], p['hand' + side]) < 0.09);
    }
  }
});

test('the wide stance bounce folds the arms and nods as the knees bend', () => {
  const s = solve('dance-bboy-stance-bounce');
  fixedShoes(s);
  const [up, down] = s.poseTimes.map(p => measure(s.sampleAt(p.time)).points);
  assert.ok(up.footL[0] - up.footR[0] > v3Dist(up.armL, up.armR) + 0.1);
  assert.ok(up.hips[1] - down.hips[1] > 0.07);
  assert.ok(down.head[2] - down.neck[2] > up.head[2] - up.neck[2] + 0.08);
  for (const f of s.frames) {
    const p = measure(f).points;
    assert.ok(p.palmL[0] < -0.1 && p.palmR[0] > 0.1 && p.elbowL[1] < p.elbowR[1] - 0.09);
  }
});

test('the Macarena reaches one arm at a time, then touches the shoulders, head and hips in order', () => {
  const s = solve('dance-macarena');
  fixedShoes(s);
  assert.ok(Math.abs(s.duration - 12 * 60 / byId(moves, s.move.id).bpm) < 0.003);
  const p = s.poseTimes.map(t => measure(s.sampleAt(t.time)).points);
  assert.ok(p[1].palmL[2] > 0.55 && p[1].palmR[2] < 0.05);
  assert.ok(p[2].palmL[2] > 0.55 && p[2].palmR[2] > 0.55);
  assert.ok(v3Dist(p[3].palmL, p[3].armR) < 0.09 && p[3].palmR[2] > 0.55);
  assert.ok(v3Dist(p[4].palmL, p[4].armR) < 0.09 && v3Dist(p[4].palmR, p[4].armL) < 0.09);
  for (const [i, side] of [[5, 'R'], [6, 'L'], [6, 'R']]) {
    const hand = p[i]['palm' + side];
    assert.ok(hand[2] < p[i].head[2] - 0.07 && v3Dist(hand, p[i].head) < 0.2);
  }
  for (const pose of p.slice(8)) {
    assert.ok(v3Dist(pose.palmL, pose.hips) < 0.18 && v3Dist(pose.palmR, pose.hips) < 0.18);
  }
  assert.ok(p[9].hips[0] - p[10].hips[0] > 0.2 && p[11].hips[0] > 0.1);
});

test('both one-shot drops open the hand before folding the arms and looking up or away', () => {
  for (const [id, i] of [['dance-drop-the-mouse', 0], ['funny-mouse-drop', 1]]) {
    const s = solve(id);
    assert.equal(s.move.loop, false);
    fixedShoes(s);
    const poses = s.poseTimes.map(p => measure(s.sampleAt(p.time)).points);
    if (!i) assert.ok(Math.abs(s.poseTimes[1].time - 120 / byId(moves, id).bpm) < 0.002);
    else assert.ok(poses[1].palmR[1] > poses[0].palmR[1] + 0.23);
    const [grip, open, drop, fold] = poses.slice(i);
    assert.ok(v3Dist(grip.middleR, grip.handR) < 0.08 && v3Dist(open.middleR, open.handR) > 0.16);
    assert.ok(v3Dist(grip.palmR, drop.palmR) < 0.01);
    assert.ok(fold.palmL[0] < -0.1 && fold.palmR[0] > 0.1);
    const gaze = s.frames.at(-1).fk.worldRot.neck;
    assert.ok(i ? gaze[2] > 0.7 : gaze[5] > 0.2);
  }
});

test('the mouse leaves the opening hand, falls to the floor and stays there during the finish', () => {
  for (const [id, i] of [['dance-drop-the-mouse', 1], ['funny-mouse-drop', 2]]) {
    const s = solve(id);
    const start = s.poseTimes[i].holdEnd, end = s.poseTimes[i + 1].time;
    const at = t => s.sampleAt(t).props[0];
    const held = at(start);
    assert.equal(held.kind, 'mouse');
    assert.equal(held.heldBy, 'handR');
    assert.ok(held.center[1] > 1.3);
    const midway = at((start + end) / 2);
    assert.ok(midway.center[1] > 0.96 && midway.center[1] < 1.07);
    assert.equal(at(end).center[1], 0.02);
    for (const f of s.frames) if (f.time >= end) {
      assert.equal(f.props[0].heldBy, undefined);
      assert.ok(v3Dist(f.props[0].center, at(end).center) < 1e-8);
    }
  }
});

test('the Macarena highlights the moving hand as it leaves the hips, shoulders and head', () => {
  const s = solve('dance-macarena');
  for (const [i, side] of ['L', 'R', 'L', 'R', 'R', 'L', 'R', 'L'].entries()) {
    const via = s.poseTimes[i].via?.[0];
    if (!via) continue;
    const w = s.sampleAt(via.time).focusWeights;
    assert.ok(w['hand' + side] > 0.99 && !w[side === 'L' ? 'handR' : 'handL']);
  }
});

function onBeat(id, beats) {
  const s = solve(id);
  assert.ok(Math.abs(s.duration - beats * 60 / byId(moves, id).bpm) < 0.001, id);
  assert.equal(s.armCorrection, undefined, id);
  fixedShoes(s);
  return s;
}

const keys = s => s.poseTimes.map(({ time }) => measure(s.sampleAt(time)).points);

test('the bounce, head bob and wrist flick each nod once per beat', () => {
  const [up, down] = keys(onBeat('dance-bounce-groove', 1));
  assert.ok(up.hips[1] > down.hips[1] + 0.05 && down.head[2] > up.head[2] + 0.08);
  assert.ok(Math.abs(v3Dist(up.armL, up.armR) - v3Dist(up.footL, up.footR)) < 0.02);
  const [nod, level] = keys(onBeat('dance-head-bob', 1));
  assert.ok(nod.head[2] > level.head[2] + 0.08);
  assert.ok(v3Dist(nod.armL, level.armL) < 0.001 && v3Dist(nod.armR, level.armR) < 0.001);
  const [high, low] = keys(onBeat('dance-rap-swag-nod', 1));
  assert.ok(low.head[2] > high.head[2] + 0.09);
  assert.ok(high.middleR[1] > high.palmR[1] + 0.08 && low.middleR[1] < low.palmR[1] - 0.04);
});

test('one dance raises the shoulders in turn, the other slides them forward past a still head', () => {
  const [l, , r] = keys(onBeat('dance-shoulder-bounce', 2));
  assert.ok(l.armL[1] > l.armR[1] + 0.08 && r.armR[1] > r.armL[1] + 0.08);
  assert.ok(l.head[0] > 0.035 && r.head[0] < -0.035);
  const s = onBeat('dance-shoulder-shimmy', 1);
  const [a, b] = keys(s);
  assert.ok(a.armL[2] > a.armR[2] + 0.12 && b.armR[2] > b.armL[2] + 0.12);
  for (const f of s.frames) {
    const p = measure(f).points;
    for (const joint of ['hips', 'spine', 'head']) assert.ok(v3Dist(p[joint], a[joint]) < 0.001);
  }
});

test('the pop sends the chest forward quickly, the body roll passes the movement down to the knees', () => {
  const chest = fk => pointOn(fk, 'spine', [0, 0.28, 0.05])[2];
  const pop = onBeat('dance-chest-pop', 1);
  const [a, b] = pop.poseTimes.map(({ time }) => pop.sampleAt(time).fk);
  assert.ok(chest(a) - chest(b) > 0.11);
  assert.ok(a.worldPos.armL[2] - b.worldPos.armL[2] < 0.05);
  assert.ok(pop.duration - pop.poseTimes[1].holdEnd < 0.17);
  const roll = onBeat('dance-body-roll', 4);
  const [first, next, dip, tall] = keys(roll);
  assert.ok(chest(roll.frames[0].fk) > chest(roll.sampleAt(roll.poseTimes[1].time).fk) + 0.025);
  assert.ok(next.hips[2] > first.hips[2] + 0.09);
  assert.ok(dip.kneeL[2] > next.kneeL[2] + 0.03 && dip.kneeR[2] > next.kneeR[2] + 0.03);
  assert.ok(tall.hips[1] > dip.hips[1] + 0.06);
});

test('three overhead gestures beat time with the knees, showing a fist, flat palms and a clap', () => {
  const [high, low] = keys(onBeat('dance-pump-it', 1));
  assert.ok(high.palmR[1] > high.head[1] + 0.25 && low.palmR[1] < low.head[1] - 0.1);
  assert.ok(high.hips[1] > low.hips[1] + 0.035);
  for (const p of [high, low]) assert.ok(v3Dist(p.middleR, p.handR) < 0.09);
  const roof = onBeat('dance-raise-the-roof', 1);
  const [open, up] = keys(roof);
  assert.ok(up.hips[1] > open.hips[1] + 0.035);
  for (const side of ['L', 'R']) {
    assert.ok(up['palm' + side][1] > open['palm' + side][1] + 0.4);
    for (const f of roof.frames) assert.ok(-f.fk.worldRot['hand' + side][5] > 0.95);
  }
  const [wide, clap] = keys(onBeat('dance-overhead-clap', 1));
  assert.ok(wide.palmL[0] - wide.palmR[0] > 1.2 && clap.hips[1] > wide.hips[1] + 0.035);
  assert.ok(v3Dist(clap.palmL, clap.palmR) < 0.002 && clap.palmL[1] > clap.head[1] + 0.3);
});

test('each sway rolls onto the opposite toe as the weight changes sides', () => {
  for (const id of ['dance-side-sway', 'dance-hands-up-sway']) {
    const s = solve(id);
    assert.ok(Math.abs(s.duration - 120 / byId(moves, id).bpm) < 0.001);
    const feet = trackFeet(s.frames);
    assert.ok(feet.footL.maxSlide.travel < 0.002 && feet.footR.maxSlide.travel < 0.002);
    assert.ok(feet.maxGap.metres < 0.02);
    const [a, b] = keys(s);
    assert.ok(a.hips[0] > 0.1 && b.hips[0] < -0.1);
    assert.ok(a.heelR[1] > 0.06 && a.heelL[1] < 0.001 && b.heelL[1] > 0.06 && b.heelR[1] < 0.001);
    for (const f of s.frames) {
      const p = measure(f).points;
      const high = id === 'dance-hands-up-sway';
      for (const side of ['L', 'R']) assert.equal(p['palm' + side][1] > p.armL[1], high);
    }
  }
});

test('the robots keep square elbows and stop cleanly before each change of direction', () => {
  for (const [i, id] of ['dance-robot-arms', 'funny-robot-dance'].entries()) {
    const s = i ? solve(id) : onBeat(id, 4);
    fixedShoes(s);
    for (const { time, holdEnd } of s.poseTimes) {
      assert.ok(holdEnd - time > 0.25);
      const start = s.sampleAt(time).fk.worldPos;
      for (const k of ['elbowL', 'elbowR', 'handL', 'handR']) {
        assert.ok(v3Dist(start[k], s.sampleAt(holdEnd).fk.worldPos[k]) < 0.0001);
      }
    }
    for (const f of s.frames) {
      const w = f.fk.worldPos;
      for (const side of ['L', 'R']) {
        // with a square elbow the distance across the joint is the hypotenuse.
        assert.ok(Math.abs(v3Dist(w['arm' + side], w['hand' + side]) - Math.hypot(0.29, 0.25)) < 0.001);
      }
    }
    const [a, b, c] = keys(s);
    if (i) {
      assert.ok(a.elbowL[1] < a.armL[1] - 0.28);
      assert.ok(b.elbowL[0] > 0.49 && c.elbowR[0] < -0.49);
    } else {
      assert.ok(a.palmL[1] > a.head[1] && c.palmR[1] > c.head[1]);
      assert.ok(v3Dist(a.handL, b.handL) < 0.001 && v3Dist(a.handR, b.handR) < 0.001);
      const face = i => s.sampleAt(s.poseTimes[i].time).fk.worldRot.neck[2];
      assert.ok(face(0) < -0.8 && face(1) > 0.8);
    }
  }
});

test('the sprinkler advances in three stops with one hand behind the head', () => {
  const s = onBeat('dance-sprinkler', 3);
  const p = keys(s);
  assert.equal(p.length, 4);
  for (const [i, key] of p.entries()) {
    if (i) assert.ok(key.palmR[0] > p[i - 1].palmR[0] + 0.17);
    assert.ok(s.poseTimes[i].holdEnd - s.poseTimes[i].time > 0.1);
  }
  for (const f of s.frames) {
    const p = measure(f).points;
    assert.ok(p.palmL[2] < p.head[2] - 0.07 && v3Dist(p.palmL, p.head) < 0.18);
    assert.ok(v3Dist(p.armR, p.handR) > 0.539 && Math.abs(p.palmR[1] - p.armR[1]) < 0.02);
  }
});

test('the shrug lifts both shoulders with open palms up and the flex turns to a raised fist', () => {
  const shrug = solve('funny-whatever-shrug');
  fixedShoes(shrug);
  const start = keys(shrug)[0];
  for (const i of [1, 2]) {
    const f = shrug.sampleAt(shrug.poseTimes[i].time);
    const p = measure(f).points;
    for (const side of ['L', 'R']) {
      assert.ok(p['arm' + side][1] > start['arm' + side][1] + 0.06);
      assert.ok(-f.fk.worldRot['hand' + side][5] > 0.99);
      assert.ok(v3Dist(p['middle' + side], p['hand' + side]) > 0.17);
    }
  }
  const flex = solve('funny-muscle-flex');
  fixedShoes(flex);
  const [pose, look, finish] = keys(flex);
  assert.ok(pose.elbowL[0] > 0.48 && pose.elbowR[0] < -0.48);
  assert.ok(look.palmL[1] > look.head[1] && v3Dist(look.middleL, look.handL) < 0.09);
  assert.ok(flex.sampleAt(flex.poseTimes[1].time).fk.worldRot.neck[2] > 0.8);
  assert.ok(finish.head[2] > pose.head[2] + 0.1);
});

function fourSteps(id) {
  const s = solve(id);
  assert.ok(Math.abs(s.duration - 240 / byId(moves, id).bpm) < 0.001, id);
  const feet = trackFeet(s.frames);
  assert.equal(feet.offFloor, 0);
  assert.equal(s.armCorrection, undefined);
  for (const foot of [feet.footL, feet.footR]) {
    assert.ok(foot.maxLift.metres > 0.08 && (foot.maxSlide?.travel ?? 0) < 0.01);
  }
  return s;
}

test('the running man drives the opposite fist ahead and the shopping cart reaches with both hands', () => {
  for (const [id, cart] of [['dance-running-man-step', false], ['dance-shopping-cart', true]]) {
    const s = fourSteps(id), p = keys(s);
    for (const [i, lead, back] of [[0, 'L', 'R'], [2, 'R', 'L']]) {
      const up = p[i], down = p[i + 1];
      assert.ok(up['knee' + lead][1] > up['knee' + back][1] + 0.12);
      assert.ok(up['toe' + lead][2] > down['toe' + lead][2] + 0.44);
      assert.ok(up['palm' + back][2] - down['palm' + back][2] > 0.45);
      if (cart) {
        assert.ok(v3Dist(up.middleL, up.handL) > 0.17 && v3Dist(down.middleL, down.handL) < 0.09);
        for (const f of s.frames) {
          const { palmL, palmR } = measure(f).points;
          assert.ok(Math.abs(palmL[2] - palmR[2]) < 0.002 && Math.abs(palmL[1] - palmR[1]) < 0.002);
        }
      } else {
        assert.ok(up['palm' + lead][2] < up.hips[2] && down['palm' + lead][2] > down.hips[2] + 0.5);
      }
    }
  }
});

test('both hands swing across with the wide step and the hitchhiker points each thumb back', () => {
  const [left, middle, right] = keys(fourSteps('dance-carlton'));
  assert.ok(left.palmR[0] > left.hips[0] + 0.21 && right.palmL[0] < right.hips[0] - 0.21);
  assert.ok(left.footL[0] > middle.footL[0] + 0.2 && right.footR[0] < middle.footR[0] - 0.2);
  const s = fourSteps('dance-hitchhike');
  for (const [i, side, sign] of [[0, 'R', -1], [2, 'L', 1]]) {
    const f = s.sampleAt(s.poseTimes[i].time);
    const p = measure(f).points;
    const d = v3Sub(p['thumb' + side], p['index' + side]);
    assert.ok(d[0] * sign > 0.04 && d[1] > 0.01 && d[2] < -0.02);
    assert.ok(p['hand' + side][1] > p['arm' + side][1] + 0.14);
    assert.ok(f.fk.worldRot.neck[2] * sign > 0.85);
  }
});

test('the dab tucks the face into one elbow and stretches the opposite arm diagonally', () => {
  for (const [i, id] of ['dance-dab', 'funny-dab'].entries()) {
    const s = i ? solve(id) : onBeat(id, 4);
    fixedShoes(s);
    for (const n of [1, 3]) {
      const bent = (n === 1) !== !!i ? 'L' : 'R', raised = bent === 'L' ? 'R' : 'L';
      const p = keys(s)[n];
      const elbow = p['elbow' + bent];
      const wrist = p['hand' + bent], sign = raised === 'L' ? 1 : -1;
      // the bent forearm crosses the face on the same rising diagonal as the reach.
      const across = v3Sub(wrist, elbow), reach = v3Sub(p['hand' + raised], p['arm' + raised]);
      assert.ok(sign * across[0] > 0.16 && across[1] > 0.08, id + ' forearm points up toward the reach');
      assert.ok(sign * reach[0] > 0.36 && reach[1] > 0.18);
      assert.ok(Math.abs(across[1] / across[0] - reach[1] / reach[0]) < 0.25);
      const t = (p.head[0] - elbow[0]) / across[0];
      assert.ok(t > 0 && t < 0.5 && Math.abs(elbow[1] + t * across[1] - p.head[1]) < 0.05);
      assert.ok(elbow[2] + t * across[2] > p.head[2] + 0.14 && v3Dist(p.head, elbow) < 0.23);
      const face = s.sampleAt(s.poseTimes[n].time).fk.worldRot.neck;
      assert.ok(face[5] < -0.5 && sign * face[2] < -0.2);
      assert.ok(p['palm' + raised][1] > p.head[1] + 0.1);
      assert.ok(v3Dist(p['arm' + raised], p['hand' + raised]) > 0.53);
    }
  }
});

test('each letter holds for a beat, from the wide Y to touching palms in the A', () => {
  const s = onBeat('dance-ymca', 8);
  const [y, m, c, a] = keys(s);
  for (const { time, holdEnd } of s.poseTimes) assert.ok(Math.abs(holdEnd - time - s.duration / 8) < 0.001);
  assert.ok(y.palmL[0] - y.palmR[0] > 1.15);
  for (const side of ['L', 'R']) {
    assert.ok(y['palm' + side][1] > y.head[1] + 0.23);
    const tip = m['middle' + side];
    assert.ok(v3Dist(tip, m.head) < 0.14 && tip[1] > m.head[1] + 0.08);
    assert.ok(c['palm' + side][0] > c.head[0] + 0.04);
  }
  assert.ok(c.palmR[1] > c.head[1] && c.palmL[1] < c.head[1] - 0.6);
  assert.ok(a.palmL[1] > a.head[1] + 0.33 && v3Dist(a.palmL, a.palmR) < 0.002);
});

test('each shoulder gets two outward brushes with an open hand', () => {
  const s = solve('dance-brush-shoulders');
  fixedShoes(s);
  assert.ok(Math.abs(s.duration - 240 / byId(moves, s.move.id).bpm) < 0.001);
  const p = keys(s);
  assert.equal(p.length, 8);
  for (let i = 0; i < p.length; i += 2) {
    const hand = i < 4 ? 'R' : 'L', shoulder = i < 4 ? 'L' : 'R';
    assert.ok(v3Dist(p[i]['palm' + hand], p[i]['arm' + shoulder]) < 0.15);
    assert.ok(v3Dist(p[i]['middle' + hand], p[i]['hand' + hand]) > 0.17);
    const flick = v3Sub(p[i + 1]['palm' + hand], p[i]['palm' + hand]);
    assert.ok(flick[0] * (i < 4 ? 1 : -1) > 0.15 && flick[2] > 0.05);
  }
});
