import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackFeet } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { m3MulVec, m3Transpose, v3Dist, v3Sub } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const sides = [[0, 'L', 'R'], [1, 'R', 'L']];

test('the skier swings down in front of the chest and back past the hips with both feet still', () => {
  const s = solve('skier-swing'), top = key(s, 0), bottom = key(s, 1);
  for (const [, side] of sides) {
    const hand = 'palm' + side;
    assert.ok(top[hand][1] > top.head[1] + 0.3);
    assert.ok(bottom[hand][2] < bottom.hips[2] - 0.22);
    assert.ok(top.hips[1] - bottom.hips[1] > 0.08);
    for (const f of s.frames) {
      const { points: p } = measure(f);
      if (p[hand][1] > p.armL[1]) assert.ok(p[hand][2] > p.armL[2]);
      for (const edge of ['toe' + side, 'heel' + side]) assert.ok(v3Dist(p[edge], top[edge]) < 0.001);
    }
  }
});

test('the diagonal reach ends with the palm on the opposite raised knee', () => {
  const s = solve('cross-knee-tap');
  for (const [i, raised, standing] of sides) {
    const a = key(s, 2 * i), b = key(s, 2 * i + 1);
    const palm = 'palm' + standing;
    assert.ok(a[palm][1] > a.head[1] && Math.abs(a[palm][0]) > 0.42);
    assert.ok(v3Dist(b[palm], b['knee' + raised]) < 0.08);
    assert.ok(b['toe' + raised][1] > 0.3);
    assert.ok(Math.abs(b.hips[0] - b['foot' + standing][0]) < 0.01);
  }
});

test('the skating step keeps a shoe on the ground and the loaded knee in line', () => {
  const s = solve('skater-step-no-hop');
  const footwork = trackFeet(s.frames);
  for (const foot of [footwork.footL, footwork.footR]) {
    assert.ok(foot.maxSlide.travel < 0.015);
    assert.ok(foot.maxLift.metres > 0.09);
  }
  for (const f of s.frames) {
    if (f.declaredContacts?.length !== 1) continue;
    const free = f.declaredContacts.includes('footL') ? 'R' : 'L';
    assert.ok(f.focus.includes('arm' + free) && f.focus.includes('leg' + free));
  }
  for (const [i, side, other] of sides) {
    const end = key(s, i), back = end['toe' + other];
    assert.ok(back[2] < -0.5 && Math.abs(back[1]) < 0.001);
    assert.ok(end['palm' + other][2] > end['palm' + side][2] + 0.8);
    for (const f of s.frames) {
      const { points: p, lowestY } = measure(f);
      assert.ok(Math.abs(Math.min(lowestY.footL, lowestY.footR)) < 0.001);
      if (!f.declaredContacts?.includes('foot' + side)) continue;
      assert.ok(Math.abs(p['knee' + side][0] - p['foot' + side][0]) < 0.025);
      for (const edge of ['toe' + side, 'heel' + side]) assert.ok(v3Dist(p[edge], end[edge]) < 0.001);
    }
  }
});

test('the loose twist wraps one palm around the front and the other behind the waist', () => {
  const s = solve('loose-twist-arm-swings');
  assert.ok((s.armCorrection?.distance ?? 0) < 0.06);
  for (const [i, back, front] of sides) {
    const f = s.sampleAt(s.poseTimes[i].time), { points } = measure(f);
    const local = side => m3MulVec(m3Transpose(f.fk.worldRot.spine), v3Sub(points['palm' + side], points.spine));
    const a = local(back), b = local(front);
    assert.ok(a[2] < -0.14 && b[2] > 0.14);
    assert.ok(a[0] * b[0] < 0 && Math.abs(b[0]) > 0.1);
  }
});
