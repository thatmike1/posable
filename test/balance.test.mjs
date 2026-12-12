import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';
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
