import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove, checkSolvedMove } from 'posable';
import { getWorldContactPoints } from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';
import { byId, loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();

test('the supporting edge stays still while the opposite edge actually rises', () => {
  for (const [id, fixed] of [
    ['toe-raise', 'heel'], ['chair-toe-raises', 'heel'], ['chair-ankle-pumps', 'heel'],
    ['chair-heel-raises', 'toe'], ['calf-raise', 'toe'], ['single-calf-raise-supported', 'toe'],
    ['balance-heel-raise-hold', 'toe'], ['tall-reach-tiptoes', 'toe'], ['calf-raise-arm-swing', 'toe'],
    ['squat-to-calf-raise', 'toe'], ['chair-fast-feet', 'toe'], ['balance-toe-heel-rock'], ['chair-heel-toe-rock'],
  ]) {
    const s = solveMove(normalizeMove(byId(moves, id)));
    const report = checkSolvedMove(s);
    assert.deepEqual([...report.errors, ...report.warnings], [], id);
    for (const side of id === 'single-calf-raise-supported' ? ['L'] : ['L', 'R']) {
      const points = s.frames.map((f) => getWorldContactPoints(f.fk, ['foot' + side]).slice(0, 4));
      for (let i = 0; i < 4; i++) {
        const edge = i < 2 ? 'heel' : 'toe';
        const path = points.map((pts) => pts[i].pos);
        const down = path.filter((p) => Math.abs(p[1]) < 0.0001);
        if (edge === fixed) assert.equal(down.length, path.length, id + ' ' + edge);
        if (edge === fixed || !fixed) {
          assert.ok(down.length, id + ' touches down');
          assert.ok(down.every((p) => v3Dist(p, down[0]) < 0.001), id + ' slides');
        }
        if (edge !== fixed) {
          const y = path.map((p) => p[1]);
          assert.ok(Math.max(...y) - Math.min(...y) > 0.06, id + ' ' + edge + ' barely moves');
        }
      }
      assert.equal(report.metrics.contacts['footPivot' + side].maxSlideCm, 0);
    }
  }
});

test('the checker distinguishes a frozen raise from a still exercise and a moving pivot', () => {
  const attempt = { poses: [{}, { foot: [-30, 0, 0] }] };
  const locked = (m) => checkSolvedMove(solveMove(normalizeMove(m))).warnings.some((w) => w.code === 'motion-locked');
  assert.equal(locked(attempt), true);
  assert.equal(locked({ poses: [{}, { hold: 0.5 }] }), false);
  assert.equal(locked({ ...attempt, contacts: ['footPivotL', 'footPivotR'] }), false);
  const bad = normalizeMove({ ...attempt, contacts: ['footL', 'footPivotL'] });
  assert.match(bad.schemaErrors[0], /choose footL or footPivotL/);
});

test('a sliding pivot cannot pass the checker by moving its ankle with it', () => {
  const s = solveMove(normalizeMove(byId(moves, 'chair-heel-raises')));
  s.frames[5].fk.worldPos.footR[2] += 0.08;
  const report = checkSolvedMove(s);
  assert.ok(report.errors.some((e) => e.code === 'contact-slide' && e.bone === 'footPivotR' && e.slideCm === 8));
});
