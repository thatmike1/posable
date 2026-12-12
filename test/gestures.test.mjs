import test from 'node:test';
import assert from 'node:assert/strict';
import { HAND_SHAPES, handGeometry, normalizeMove, solveMove } from 'posable';
import { measure, pointOn, trackFeet, trackPoint } from 'posable/author';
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

test('the kneeling drop rolls over both toes until both knees meet the mat', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('surrender-to-bug', fps);
    const start = points(at(s, 0));
    const lifted = points(at(s, 1));
    const bowed = points(at(s, 2));
    assert.ok(lifted.palmL[1] > lifted.head[1] && lifted.palmR[1] > lifted.head[1]);
    assert.ok(bowed.head[2] > lifted.head[2] + 0.1);
    for (const f of s.frames) {
      const { points: p, lowestY } = measure(f);
      for (const side of ['L', 'R']) {
        assert.ok(v3Dist(p['toe' + side], start['toe' + side]) < 0.001);
        if (f.time < s.poseTimes[3].time) continue;
        assert.ok(Math.abs(lowestY['knee' + side]) < 0.001);
        assert.ok(p['heel' + side][1] > 0.17 && p.hips[1] < start.hips[1] - 0.4);
      }
    }
  }
});

test('each palm reaches the floor opposite a kick without lifting the back', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('floor-tantrum', fps);
    for (const [i, high, low] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
      const p = points(at(s, i));
      assert.ok(Math.abs(p['palm' + low][1]) < 0.001);
      assert.ok(p['palm' + high][1] > 0.35 && p['foot' + high][1] > 0.65);
      assert.ok(p['foot' + low][1] < 0.1);
    }
    const start = points(at(s, 0));
    for (const f of s.frames) {
      const { lowestY, points: p } = measure(f);
      assert.ok(v3Dist(p.hips, start.hips) < 0.001 && Math.abs(lowestY.spine) < 0.001);
    }
  }
});

test('the fast high steps alternate toe strikes with short flights and knee flexion', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('hot-floor', fps);
    for (const [i, high, low] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
      const hit = points(at(s, i));
      const fly = points(s.sampleAt(s.poseTimes[i].via[1].time));
      assert.ok(Math.abs(hit['toe' + low][1]) < 0.001 && hit['toe' + high][1] > 0.12);
      assert.ok(hit['knee' + high][1] > hit['knee' + low][1] + 0.12);
      assert.ok(hit['palm' + low][1] > hit['palm' + high][1] + 0.2);
      assert.ok(fly.toeR[1] > 0.04 && fly.toeL[1] > 0.04 && fly.hips[1] > hit.hips[1] + 0.04);
      for (const f of s.frames.filter(f => f.planted.includes('toe' + low))) {
        assert.ok(v3Dist(points(f)['toe' + low], hit['toe' + low]) < 0.001);
      }
    }
  }
});

test('the faint keeps a hand on the brow, then settles on the other arm', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('dramatic-faint', fps);
    const start = points(at(s, 0));
    const kneel = points(at(s, 2));
    const end = measure(at(s, 3));
    for (const f of s.frames) {
      const p = points(f);
      if (f.time >= s.poseTimes[1].time) {
        const back = pointOn(f.fk, 'handR', [0, -0.06, 0.025]);
        const brow = pointOn(f.fk, 'neck', [-0.05, 0.27, 0.125]);
        assert.ok(v3Dist(back, p.head) < 0.16 && v3Dist(back, brow) < 0.035);
      }
      if (f.time <= s.poseTimes[2].time) {
        for (const foot of ['toeL', 'toeR']) assert.ok(v3Dist(p[foot], start[foot]) < 0.002);
      } else {
        const k = p.kneeL;
        assert.ok(Math.hypot(k[0] - kneel.kneeL[0], k[2] - kneel.kneeL[2]) < 0.001);
      }
    }
    assert.ok(end.points.head[0] > end.points.hips[0] + 0.65 && end.points.head[1] < 0.24);
    for (const b of ['armL', 'handL', 'hips', 'footL']) assert.ok(Math.abs(end.lowestY[b]) < 0.002);
  }
});

test('the watch-only falls leave the ground and land hips first, then palms and heels', () => {
  for (const id of ['stage-dive', 'banana-slip']) {
    for (const fps of [15, 30, 60]) {
      const s = solve(id, fps);
      assert.ok(s.move.steps.some(step => step.includes('Watch only')));
      assert.equal(s.move.loop, false);
      const start = points(s.frames[0]);
      const flying = s.frames.filter(f => f.airborne);
      assert.ok(flying.length >= 5);
      assert.ok(flying.every(f => !f.planted.length && Math.min(...Object.values(measure(f).lowestY)) > 0));
      const peak = points(at(s, s.move.definingPose));
      if (id === 'stage-dive') {
        assert.ok(peak.palmL[0] - peak.palmR[0] > 1.5);
        for (const f of s.frames) {
          if (f.airborne) break;
          for (const heel of ['heelL', 'heelR']) assert.ok(v3Dist(points(f)[heel], start[heel]) < 0.001);
        }
      } else {
        const step = points(at(s, 1));
        assert.ok(step.footR[2] - start.footR[2] > 0.7);
        assert.ok(peak.palmL[1] > peak.head[1] && peak.palmR[1] > peak.head[1]);
        assert.ok(peak.footL[1] > 1 && peak.footR[1] < 0.4);
      }
      const touch = measure(at(s, 5));
      const rest = measure(s.frames.at(-1));
      for (const bone of ['handL', 'handR', 'footL', 'footR']) {
        assert.ok(touch.lowestY[bone] > 0.1);
        assert.ok(Math.abs(rest.lowestY[bone]) < 0.001);
      }
      assert.ok(Math.abs(touch.lowestY.hips) < 0.001);
      assert.ok(Math.abs(rest.lowestY.hips) < 0.001);
      assert.ok(rest.points.head[1] < touch.points.head[1] - 0.2);
    }
  }
});

test('the watch-only backflip completes one backward turn and absorbs the landing', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('backflip', fps);
    assert.ok(s.move.steps.some(step => step.includes('Watch only')));
    const start = points(at(s, 0)), launch = points(at(s, 2)), top = points(at(s, 3));
    const land = points(at(s, 4)), low = points(at(s, 5)), finish = points(at(s, 6));
    assert.ok(top.balance[1] > launch.balance[1] + 0.7);
    assert.ok(top.head[1] < top.hips[1] && top.hips[1] < top.footL[1]);
    assert.ok(low.hips[1] < land.hips[1] - 0.1);
    assert.ok(finish.palmL[1] > finish.head[1] && finish.palmR[1] > finish.head[1]);
    for (const toe of ['toeL', 'toeR']) {
      assert.ok(v3Dist(start[toe], launch[toe]) < 0.001);
      assert.ok(v3Dist(land[toe], finish[toe]) < 0.001);
      assert.ok(Math.abs(start[toe][2] - finish[toe][2] - 0.48) < 0.001);
    }
    let turn = 0, last;
    for (const frame of s.frames) {
      const { hips, spine } = frame.fk.worldPos;
      const angle = Math.atan2(spine[2] - hips[2], spine[1] - hips[1]);
      if (last !== undefined) {
        const d = angle - last;
        const delta = Math.atan2(Math.sin(d), Math.cos(d));
        if (frame.airborne) assert.ok(delta < 0);
        turn += delta;
      }
      last = angle;
    }
    assert.ok(Math.abs(turn + Math.PI * 2) < 1e-6);
  }
});

test('the watch-only cartwheel turns over planted hands and lands on the other foot', () => {
  for (const fps of [15, 30, 60, 120]) {
    const s = solve('cartwheel', fps);
    assert.ok(s.move.steps.some(step => step.includes('Watch only')));
    const start = points(at(s, 0)), mid = points(at(s, 2)), end = points(at(s, 4));
    assert.ok(start.hips[0] - end.hips[0] > 3);
    assert.ok(mid.footR[1] > mid.hips[1] && mid.footL[1] > mid.hips[1]);
    assert.ok(mid.footR[0] - mid.footL[0] > 1.4);
    const sequence = [];
    for (const f of s.frames) {
      const { points: p, planted } = measure(f);
      assert.ok(p.head[1] > 0.3);
      const support = [...planted].sort().join(' ');
      if (sequence.at(-1) !== support) sequence.push(support);
      for (const side of ['R', 'L']) {
        if (planted.includes('hand' + side)) {
          for (const b of ['palm' + side, 'hand' + side]) assert.ok(v3Dist(p[b], mid[b]) < 0.001);
          assert.ok(Math.abs(p['palm' + side][1]) < 0.001);
        }
        if (planted.includes('foot' + side)) {
          const ref = f.time < s.poseTimes[2].time ? start : end;
          for (const b of ['heel' + side, 'toe' + side]) assert.ok(v3Dist(p[b], ref[b]) < 0.001);
        }
      }
    }
    assert.deepEqual(sequence, [
      'footL footR', 'footR', 'footR handR', 'handR', 'handL handR',
      'handL', 'footL handL', 'footL', 'footL footR',
    ]);
  }
});

test('the startle springs off both toes after the nod and lands back on them', () => {
  for (const fps of [15, 30, 60, 120]) {
    const s = solve('sleepy-nod-off', fps);
    assert.equal(s.move.loop, false);
    const start = points(at(s, 0)), sleep = points(at(s, 1));
    assert.ok(start.head[1] > sleep.head[1] + 0.1);
    assert.ok(sleep.head[2] > start.head[2] + 0.3);
    const peak = at(s, 3);
    assert.ok(peak.airborne && measure(peak).lowestY.footL > 0.06);
    for (const side of ['L', 'R']) {
      assert.ok(start['palm' + side][1] > start.head[1] + 0.25);
      assert.ok(sleep['palm' + side][1] < sleep.hips[1]);
      for (const f of s.frames) {
        if (!f.airborne) assert.ok(v3Dist(points(f)['toe' + side], start['toe' + side]) < 0.001);
      }
    }
  }
});

test('both hands form a V through the jump and the sway goes both ways after landing', () => {
  const s = solve('code-works-victory');
  const start = points(at(s, 0)), peak = at(s, 3);
  assert.ok(peak.airborne && measure(peak).lowestY.footR > 0.15);
  for (const f of s.frames) {
    const p = points(f);
    assert.ok(p.palmL[1] > p.head[1] && p.palmR[1] > p.head[1]);
    assert.ok(p.palmL[0] - p.palmR[0] > 0.7);
    if (!f.airborne) {
      for (const side of ['L', 'R']) assert.ok(v3Dist(p['toe' + side], start['toe' + side]) < 0.001);
    }
  }
  assert.ok(points(at(s, 6)).hips[0] > 0.07);
  assert.ok(points(at(s, 7)).hips[0] < -0.07);
});

test('the open fingers cover the face without sinking into it', () => {
  for (const id of ['facepalm', 'peekaboo']) {
    for (const f of solve(id).frames) {
      const { head } = points(f);
      for (const [side, bends] of Object.entries(f.fingers)) {
        for (const { radius, joints } of handGeometry(f.fk, side, bends).digits) {
          for (const joint of joints) assert.ok(v3Dist(head, joint) - radius > 0.13);
        }
      }
    }
  }
});

test('the facepalm brings the head down into one still hand for a slow head shake', () => {
  const s = solve('facepalm');
  const start = points(at(s, 0));
  const sigh = points(at(s, 1));
  assert.ok(sigh.head[2] - start.head[2] > 0.1);
  assert.ok(sigh.palmR[1] - start.palmR[1] > 0.65);
  assert.ok(at(s, 2).fk.worldRot.neck[2] * at(s, 3).fk.worldRot.neck[2] < -0.02);
  for (const f of s.frames) {
    if (f.time < s.poseTimes[1].time || f.time > s.poseTimes[4].holdEnd) continue;
    const { palmR, head } = points(f);
    assert.ok(v3Dist(sigh.palmR, palmR) < 0.002);
    assert.ok(v3Dist(palmR, head) < 0.17 && v3Dist(palmR, head) > 0.14);
  }
});

test('peekaboo covers the face with both palms, then clears both cheeks', () => {
  const s = solve('peekaboo');
  const hidden = points(at(s, 0)), open = points(at(s, 1));
  assert.ok(s.poseTimes[0].holdEnd >= 0.9);
  assert.ok(hidden.palmL[0] > 0 && hidden.palmR[0] < 0);
  assert.ok(v3Dist(hidden.palmL, hidden.palmR) < 0.13);
  for (const hand of ['palmL', 'palmR']) {
    assert.ok(v3Dist(hidden[hand], hidden.head) < 0.17);
    assert.ok(hidden[hand][2] - hidden.head[2] > 0.11);
    assert.ok(v3Dist(open[hand], open.head) > 0.6);
  }
});

test('the sneeze hinges forward with a hand still at the nose', () => {
  const s = solve('big-sneeze');
  assert.equal(s.move.loop, false);
  assert.ok(points(at(s, 3)).head[2] - points(at(s, 2)).head[2] > 0.48);
  for (const i of [1, 2, 3]) {
    const { head, palmR } = points(at(s, i));
    assert.ok(v3Dist(palmR, head) > 0.14 && v3Dist(palmR, head) < 0.18);
  }
  assert.ok(points(at(s, 4)).palmR[1] < points(at(s, 4)).hips[1]);
});

test('the mosquito clap meets palm to palm and opens a little to look inside', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve('mosquito-clap', fps);
    const gap = i => {
      const p = points(at(s, i));
      return v3Dist(p.palmL, p.palmR);
    };
    assert.ok(gap(1) > 1 && gap(2) < 0.004 && gap(3) > 0.13 && gap(3) < 0.22);
    const clap = points(at(s, 2));
    assert.ok(clap.palmR[1] > clap.head[1] - 0.13 && clap.palmR[2] > clap.head[2] + 0.35);
    assert.ok(points(at(s, 3)).head[2] > clap.head[2] + 0.15);
  }
});

test('four flaps keep both hands under the arms, followed by two lower sways to each side', () => {
  const s = solve('chicken-dance');
  const keys = s.poseTimes.map((_, i) => points(at(s, i)));
  assert.equal(keys.length, 13);
  for (const f of s.frames) {
    for (const side of ['L', 'R']) {
      const tip = pointOn(f.fk, 'hand' + side, [0, -0.116, 0]);
      const shoulder = points(f)['arm' + side];
      assert.ok(tip[1] < shoulder[1] && v3Dist(tip, shoulder) < 0.11);
    }
  }
  for (let i = 0; i < 8; i += 2) {
    for (const side of ['L', 'R']) assert.ok(keys[i + 1]['elbow' + side][1] > keys[i]['elbow' + side][1] + 0.17);
  }
  for (let i = 9; i < 13; i++) {
    assert.ok(keys[i].hips[1] < keys[0].hips[1] - 0.08 && keys[i].hips[0] * (i % 2 ? 1 : -1) > 0.09);
  }
});

test('the scratch moves the fingertips along the head, then a short hop swaps the hands', () => {
  const s = solve('monkey');
  assert.equal(s.armCorrection, undefined);
  for (const [i, high, low] of [[0, 'L', 'R'], [2, 'R', 'L']]) {
    const { time } = s.poseTimes[i], until = s.poseTimes[i + 1].time;
    const scratch = s.frames.filter(f => f.time >= time && f.time <= until);
    const hand = trackPoint(scratch, 'middle' + high, 'head');
    assert.ok(hand.distance.min.metres > 0.13 && hand.distance.max.metres < 0.16);
    assert.ok(hand.travel > 0.13);
    for (const f of scratch) {
      const tip = pointOn(f.fk, 'hand' + low, [0, -0.116, 0]);
      assert.ok(v3Dist(tip, points(f)['arm' + low]) < 0.13);
    }
    const hop = s.frames.filter(f => f.airborne && f.time > until && f.time < (s.poseTimes[i + 2]?.time ?? s.duration));
    assert.ok(hop.some(f => points(f).toeL[1] > 0.09 && points(f).toeR[1] > 0.09));
  }
});

test('the strumming hand strokes vertically as the head nods and the other hand stays high', () => {
  const s = solve('air-guitar');
  assert.equal(s.armCorrection, undefined);
  const a = points(at(s, 0)), b = points(at(s, 1));
  assert.ok(a.palmL[0] > 0.6 && a.palmL[1] > a.armL[1]);
  assert.ok(trackPoint(s.frames, 'palmL').distance.max.metres < 0.001);
  assert.ok(a.palmR[1] - b.palmR[1] > 0.26 && Math.abs(a.palmR[2] - b.palmR[2]) < 0.03);
  assert.ok(at(s, 0).fk.worldRot.neck[5] > 0.2 && at(s, 1).fk.worldRot.neck[5] < -0.4);
});

test('the weight shifts over the planted shoe and the palms stay on the thighs throughout each stomp', () => {
  const s = solve('sumo-stomp');
  const footwork = trackFeet(s.frames);
  assert.ok(footwork.maxGap.metres < 0.03 && footwork.offFloor === 0);
  assert.equal(s.armCorrection, undefined);
  for (const side of ['L', 'R']) {
    const gap = trackPoint(s.frames, 'palm' + side, ['leg' + side, 'knee' + side]).distance;
    assert.ok(gap.min.metres > 0.08 && gap.max.metres < 0.1);
    const foot = footwork['foot' + side];
    assert.ok(foot.maxLift.metres > 0.44 && (foot.maxSlide?.travel ?? 0) < 0.003);
  }
  const first = points(at(s, 1)), second = points(at(s, 3));
  assert.ok(first.footL[0] > first.hips[0] + 0.7 && second.footR[0] < second.hips[0] - 0.7);
  assert.ok(first.head[0] < first.hips[0] - 0.1 && second.head[0] > second.hips[0] + 0.1);
});

test('the flamingo lifts before folding the leg and sways without losing the supporting foot', () => {
  const s = solve('flamingo', 120);
  assert.equal(s.move.support, 'chair-back');
  const feet = trackFeet(s.frames);
  assert.equal(feet.offFloor, 0);
  assert.ok(feet.maxGap.metres < 0.005);
  for (const [i, lifted, standing] of [[1, 'L', 'R'], [6, 'R', 'L']]) {
    const a = points(at(s, i)), b = points(at(s, i + 1));
    assert.ok(feet['foot' + lifted].maxSlide.travel < 0.01);
    assert.ok(a['foot' + lifted][2] < a.hips[2] - 0.38 && a['heel' + standing][1] < 0.002);
    assert.ok(Math.abs(a.hips[0] - b.hips[0]) > 0.035);
    for (const side of ['L', 'R']) assert.ok(a['palm' + side][2] < a.hips[2] - 0.23);
  }
});

test('the watch-only landing clears the knee, plants the fist and looks up without rising', () => {
  const s = solve('superhero-landing');
  assert.equal(s.move.loop, false);
  assert.match(s.move.steps.at(-1), /^!Watch only/);
  assert.equal(s.armCorrection, undefined);
  assert.ok(at(s, 0).fk.worldPos.hips[1] > 1.3);
  assert.ok(at(s, 2).fk.worldRot.neck[5] < -0.7 && at(s, 3).fk.worldRot.neck[5] > 0.02);
  const start = points(at(s, 2));
  for (const f of s.frames.filter(f => f.time >= s.poseTimes[2].time)) {
    const { points: p, lowestY } = measure(f);
    for (const part of ['footL', 'handL', 'kneeR']) {
      assert.ok(Math.abs(lowestY[part]) < 0.003);
      assert.ok(v3Dist(start[part], p[part]) < 0.003);
    }
    assert.ok(v3Dist(p.middleL, p.handL) < 0.09 && p.palmR[2] < p.hips[2] - 0.07);
  }
});
