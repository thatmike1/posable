import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackFeet, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, m3Transpose, v3Dist, v3Dot, v3Norm, v3Sub } from '../dist/esm/math.js';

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
