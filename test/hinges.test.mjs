import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackFeet, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, m3Transpose, v3Dist, v3Sub } from '../dist/esm/math.js';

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
