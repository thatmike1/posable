import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove, checkSolvedMove } from 'posable';
import { measure, mirrorPose } from 'posable/author';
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

test('a turn keeps the centre of the named edge still while the other end sweeps clear', () => {
  for (const [fixed, free, pitch] of [['heel', 'toe', -16], ['toe', 'heel', 17]]) {
    // a turn on both toes swings the heels inward. give them room.
    const start = fixed === 'toe' ? { leg: [0, 0, 9], foot: [0, 0, -9] } : {};
    const m = normalizeMove({
      contacts: [fixed + 'L', fixed + 'R'],
      poses: [start, { leg: [0, 54, 0], foot: [pitch, 0, 0] }],
    });
    for (const fps of [15, 30, 60]) {
      const s = solveMove(m, { fps });
      const report = checkSolvedMove(s);
      assert.deepEqual([...report.errors, ...report.warnings], []);
      const first = measure(s.frames[0]).points;
      for (const side of ['L', 'R']) {
        const name = fixed + side, end = free + side;
        for (const f of s.frames) {
          const { points, lowestY, planted } = measure(f);
          assert.ok(planted.includes(name));
          assert.ok(v3Dist(points[name], first[name]) < 1e-8);
          assert.ok(Math.abs(lowestY['foot' + side]) < 1e-8);
        }
        const far = measure(s.sampleAt(s.poseTimes[1].time)).points[end];
        assert.ok(far[1] > 0.05 && v3Dist(far, first[end]) > 0.18);
        assert.deepEqual(report.metrics.contacts[name], { maxSlideCm: 0, maxLiftCm: 0 });
      }
    }
  }
});

test('a narrow two-toe turn can plant both toes and still cross the shins', () => {
  const m = normalizeMove({ contacts: ['toeL', 'toeR'], poses: [{}, { leg: [0, 54, 0], foot: [17, 0, 0] }] });
  for (const fps of [15, 30, 60]) {
    const s = solveMove(m, { fps });
    const report = checkSolvedMove(s);
    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.warnings.map(w => w.code), ['limb-crossing']);
    const [hit] = report.warnings;
    assert.deepEqual([hit.bone, hit.otherBone], ['kneeL', 'kneeR']);
    const first = measure(s.frames[0]).points;
    for (const side of ['L', 'R']) {
      const name = 'toe' + side;
      assert.deepEqual(report.metrics.contacts[name], { maxSlideCm: 0, maxLiftCm: 0 });
      for (const f of s.frames) {
        const { points, lowestY, planted } = measure(f);
        assert.ok(planted.includes(name) && v3Dist(points[name], first[name]) < 1e-8);
        assert.ok(Math.abs(lowestY['foot' + side]) < 1e-8);
      }
    }
    const p = measure(s.sampleAt(hit.time)).points;
    assert.ok(p.footL[0] < p.footR[0]);
  }
});

test('the heel and toe cannot both claim a turning foot', () => {
  for (const contacts of [['heelL', 'toeL'], ['heelR', 'footPivotR'], ['footL', 'toeL']]) {
    const m = normalizeMove({ poses: [{ via: [{ contacts }] }, {}] });
    assert.match(m.schemaErrors.join(' '), /same foot/);
  }
  assert.deepEqual(mirrorPose({ contacts: ['heelR', 'toeL'] }).contacts, ['heelL', 'toeR']);
});

test('the checker measures the named edge even if the other end still touches the floor', () => {
  const s = solveMove(normalizeMove({ contacts: ['heelL', 'heelR'], poses: [{}, { foot: [-20, 0, 0] }] }));
  const frame = s.frames[Math.floor(s.frames.length / 2)];
  assert.ok(Math.abs(measure(frame).lowestY.footR) < 1e-8);
  frame.declaredContacts = ['heelL', 'toeR'];
  frame.fk.worldPos.footL[0] += 0.12;
  const { errors } = checkSolvedMove(s);
  assert.ok(errors.some(e => e.code === 'contact-lift' && e.bone === 'toeR' && e.liftCm > 6));
  assert.ok(errors.some(e => e.code === 'contact-slide' && e.bone === 'heelL' && e.slideCm === 12));
});

test('even a steep heel raise cannot drive the tip of a planted shoe underground', () => {
  const s = solveMove(normalizeMove({ contacts: ['toeL', 'toeR'], poses: [{}, { foot: [90, 0, 0] }] }));
  for (const f of s.frames) {
    const { points, lowestY } = measure(f);
    assert.ok(Math.abs(points.toeL[1]) < 1e-8 && Math.abs(lowestY.footL) < 1e-8);
  }
});
