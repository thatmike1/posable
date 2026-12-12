import test from 'node:test';
import assert from 'node:assert/strict';
import { JOINT_LIMITS, normalizeMove, solveMove } from 'posable';
import { measure, trackFeet, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { violations } from '../dist/esm/check.js';
import { m3MulVec, m3ToEulerYZX, m3Transpose, v3Dist, v3Dot, v3Norm, v3Sub } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = ['L', 'R'];

function planted(s) {
  const support = trackFeet(s.frames);
  assert.ok(support.maxGap.metres < 0.001, s.move.id);
  for (const side of sides) {
    for (const end of ['heel', 'toe']) {
      const t = trackPoint(s.frames, end + side);
      assert.ok(t.distance.max.metres < 0.001 && t.y.max.metres < 0.001, s.move.id);
    }
  }
}

test('the hips travel back as the straight torso leans forward', () => {
  for (const id of ['hip-hinge', 'hinge-reach', 'good-morning-bodyweight', 'hinge-reach-forward']) {
    const s = solve(id);
    planted(s);
    assert.equal(s.armCorrection, undefined, id);
    const begin = key(s, 0), end = key(s, 1);
    assert.ok(end.hips[2] < begin.hips[2] - 0.15 && end.head[2] > begin.head[2] + 0.31, id);
    assert.ok(end.hips[1] > begin.hips[1] - 0.13, id);
    for (const f of s.frames) {
      const { hips, spine } = f.fk.worldRot;
      assert.ok(hips.every((n, i) => Math.abs(n - spine[i]) < 0.001), id);
    }
  }
});

test('both hands slide down the thighs, stopping just above the knees', () => {
  const s = solve('hinge-reach');
  for (const side of sides) {
    const gap = trackPoint(s.frames, 'palm' + side, ['leg' + side, 'knee' + side]).distance;
    assert.ok(gap.min.metres > 0.078 && gap.max.metres < 0.088);
    const fromKnee = p => v3Dist(p['palm' + side], p['knee' + side]);
    assert.ok(fromKnee(key(s, 0)) > 0.28);
    assert.ok(fromKnee(key(s, 1)) < 0.105);
  }
});

test('the hands stay on the hips, behind the ears or overhead throughout the hinge', () => {
  for (const id of ['hip-hinge', 'good-morning-bodyweight', 'hinge-reach-forward']) {
    for (const f of solve(id).frames) {
      const { points: p } = measure(f);
      for (const side of sides) {
        const joint = id === 'good-morning-bodyweight' ? 'head' : 'hips';
        const [x, y, z] = m3MulVec(m3Transpose(f.fk.worldRot.hips), v3Sub(p['palm' + side], p[joint]));
        if (id === 'hip-hinge') {
          assert.ok(Math.abs(x) > 0.15 && Math.abs(x) < 0.19 && Math.abs(y) < 0.06 && Math.abs(z) < 0.04);
        } else if (id === 'good-morning-bodyweight') {
          assert.ok(Math.abs(x) < 0.14 && z < -0.06 && Math.abs(p['elbow' + side][0]) > 0.37);
        } else {
          assert.ok(y > 1 && Math.abs(z) < 0.05);
        }
      }
    }
  }
});

test('the Y, fly and row start at the same hang but end in different directions', () => {
  for (const id of ['hinge-y-raise', 'hinge-reverse-fly', 'hinge-row-no-weight']) {
    const s = solve(id);
    planted(s);
    assert.equal(s.armCorrection, undefined);
    const rest = key(s, 0), up = key(s, 1);
    for (const joint of ['hips', 'head']) assert.ok(trackPoint(s.frames, joint).distance.max.metres < 0.001);
    for (const side of sides) {
      const arm = 'arm' + side, palm = 'palm' + side, elbow = 'elbow' + side;
      const [x, y, z] = v3Sub(rest[palm], rest[arm]);
      assert.ok(Math.hypot(x, z) < 0.04 && y < -0.58);
      if (id === 'hinge-y-raise') {
        assert.ok(up[palm][2] > up[arm][2] + 0.4 && Math.abs(up[palm][0]) > 0.5);
      } else if (id === 'hinge-reverse-fly') {
        assert.ok(Math.abs(up[palm][0]) > 0.73 && Math.abs(up[palm][2] - up[arm][2]) < 0.05);
        assert.ok(up[arm][1] > rest[arm][1] + 0.055);
      } else {
        assert.ok(up[elbow][2] < up[arm][2] - 0.25 && Math.abs(up[elbow][0]) < 0.26);
        assert.ok(up[palm][1] < up[elbow][1] - 0.28);
      }
    }
  }
});

test('the swimmer trades reaches in front and the kickback moves only the forearms', () => {
  const swim = solve('hinge-swimmer'), kick = solve('triceps-kickback');
  for (const s of [swim, kick]) {
    planted(s);
    assert.equal(s.armCorrection, undefined);
    assert.ok(trackPoint(s.frames, 'head').distance.max.metres < 0.001);
  }
  for (const [i, side, opposite] of [[0, 'L', 'R'], [1, 'R', 'L']]) {
    const reach = key(swim, i);
    assert.ok(reach['palm' + side][2] > 0.75 && reach['palm' + opposite][2] < -0.31);
    const pass = measure(swim.sampleAt(swim.poseTimes[i].time + swim.duration / 4)).points;
    assert.ok(pass['palm' + side][1] < pass['arm' + side][1] - 0.55);
    assert.ok(trackPoint(kick.frames, 'elbow' + side).distance.max.metres < 0.001);
    assert.ok(key(kick, 1)['palm' + side][2] < key(kick, 0)['palm' + side][2] - 0.3);
  }
});

test('the windmill turns the face up to follow the top hand on both sides', () => {
  const s = solve('standing-windmill-rotation');
  planted(s);
  for (const [index, top, bottom] of [[1, 'palmL', 'palmR'], [3, 'palmR', 'palmL']]) {
    const f = s.sampleAt(s.poseTimes[index].time);
    const { points: p } = measure(f);
    assert.ok(p[bottom][1] < 0.25 && p[top][1] > 1.65 && p.footL[0] - p.footR[0] > 0.7);
    const gaze = m3MulVec(f.fk.worldRot.neck, [0, 0, 1]);
    assert.ok(v3Dot(gaze, v3Norm(v3Sub(p[top], p.head))) > 0.94);
  }
});

test('the standing fold lets the arms hang through the return and raises the head last', () => {
  const s = solve('standing-forward-fold-soft');
  planted(s);
  const low = s.poseTimes[1];
  assert.ok(Math.abs(low.holdEnd - low.time - 3) < 0.001);
  assert.ok(s.duration - low.holdEnd > low.time);
  assert.ok(key(s, 1).head[1] < key(s, 1).hips[1] - 0.12);
  for (const side of sides) {
    const swing = trackPoint(s.frames, 'palm' + side, 'arm' + side);
    assert.ok(swing.y.max.metres < -0.58);
    assert.ok(swing.z.min.metres > -0.04 && swing.z.max.metres < 0.04);
  }
  const { worldRot } = s.sampleAt(s.duration - 0.45).fk;
  assert.ok(worldRot.spine[4] > 0.99 && worldRot.neck[4] < 0.92);
});

test('both sun salutations fold deeply, with a separate flat-back lift in the full sequence', () => {
  for (const [id, fold, high] of [['half-sun-salute', 1, 0], ['sun-salutation-standing', 2, 1]]) {
    const s = solve(id);
    planted(s);
    assert.equal(s.armCorrection, undefined);
    const low = key(s, fold);
    assert.ok(low.head[1] < low.hips[1] && low.palmL[1] < 0.25 && low.palmR[1] < 0.25);
    assert.ok(key(s, high).palmL[1] > 2 && key(s, high).palmR[1] > 2);
    if (fold === 1) {
      assert.ok(key(s, 2).palmL[2] > 0.57 && key(s, 2).palmL[1] > key(s, 2).head[1]);
    } else {
      const halfway = key(s, 3);
      assert.ok(halfway.head[1] > low.head[1] + 0.5 && halfway.palmL[1] < halfway.hips[1]);
      assert.ok(v3Dist(low.head, key(s, 4).head) < 0.001);
    }
  }
});

test('arms sweep sideways and palms turn inwards at the top of the breath', () => {
  for (const id of ['mountain-pose-breath', 'upward-salute-gentle']) {
    const s = solve(id);
    planted(s);
    const high = s.sampleAt(s.poseTimes[id === 'mountain-pose-breath' ? 2 : 1].time);
    for (const side of sides) {
      const { z, y } = trackPoint(s.frames, 'palm' + side, 'arm' + side);
      assert.ok(z.min.metres > -0.035 && z.max.metres < 0.05, id);
      assert.ok(y.min.metres < -0.56 && y.max.metres > 0.56, id);
      const hand = m3MulVec(high.fk.worldRot['hand' + side], [0, 0, -1]);
      assert.ok(hand[0] * (side === 'L' ? -1 : 1) > 0.9, id);
    }
    assert.ok(trackPoint(s.frames, 'palmL', 'palmR').distance.max.metres > 1.57);
  }
});

test('the upward salute passes through horizontal on the way up and back', () => {
  const s = solve('upward-salute-gentle');
  for (const pose of s.poseTimes) {
    const { worldPos: p } = s.sampleAt(pose.via[1].time).fk;
    for (const side of sides) {
      assert.ok(Math.abs(p['arm' + side][1] - p['elbow' + side][1]) < 0.001);
    }
  }
});

test('shoulders stay in range between frames as arms pass through horizontal', () => {
  for (const id of ['upward-salute-gentle', 'mountain-pose-breath', 'sun-salutation-standing', 'hinge-reverse-fly']) {
    const s = solve(id);
    for (let i = 1; i < s.frames.length; i++) {
      const a = s.frames[i - 1], b = s.frames[i];
      // only a narrow arc near 90° needs the extra samples. the two other
      // angles can change quickly even on a smooth quaternion path.
      if (Math.max(Math.abs(a.fk.localRot.armL[1]), Math.abs(b.fk.localRot.armL[1])) < 0.97) continue;
      for (let step = 1; step < 64; step++) {
        const f = s.sampleAt(a.time + (b.time - a.time) * step / 64);
        for (const side of sides) {
          const [x, y, z] = m3ToEulerYZX(f.fk.localRot['arm' + side]);
          const sign = side === 'R' ? -1 : 1;
          assert.deepEqual(violations(x, sign * y, sign * z, JOINT_LIMITS.arm), [], id + ' at ' + f.time);
        }
      }
    }
  }
});
