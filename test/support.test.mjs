import test from 'node:test';
import assert from 'node:assert/strict';
import { contactBone, normalizeMove, solveMove, checkSolvedMove, supportSurface, contactOrigin } from 'posable';
import { boneLowestY } from '../dist/esm/figure.js';
import { v3Dist } from '../dist/esm/math.js';
import { distanceOutside } from '../dist/esm/support.js';
import { loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();

function checkBraced(solved) {
  const surface = supportSurface(solved.move);
  assert.ok(surface);
  const report = checkSolvedMove(solved);
  assert.deepEqual([...report.errors, ...report.warnings], []);
  const contacts = solved.move.contacts.filter((c) => c.startsWith('supportHand'));
  assert.ok(contacts.length);
  for (const contact of contacts) {
    const start = contactOrigin(solved.frames[0].fk, contact);
    for (const f of solved.frames) {
      const p = contactOrigin(f.fk, contact);
      assert.ok(Math.abs(p[1] - surface.height) < 0.001, contact + ' suspended or sunken at ' + f.time);
      assert.ok(distanceOutside(surface, p) < 0.001, contact + ' outside surface at ' + f.time);
      assert.ok(v3Dist(start, p) < 0.001, contact + ' slid at ' + f.time);
    }
  }
}

test('standing raises keep the declared palms on the chair back while the leg moves', () => {
  const braced = moves.filter((m) => m.support === 'chair-back');
  assert.ok(braced.length >= 13);
  for (const raw of braced) {
    const solved = solveMove(normalizeMove(raw));
    checkBraced(solved);
    for (const foot of raw.contacts.filter((c) => c.startsWith('foot'))) {
      for (const f of solved.frames) assert.ok(Math.abs(boneLowestY(f.fk, contactBone(foot))) < 0.001, raw.id);
    }
  }
});

test('chair compatibility, a backless stool and a couch share the seated height', () => {
  for (const [options, kind] of [[{ seated: true }, 'chair'], [{ support: 'stool' }, 'stool'], [{ support: 'couch' }, 'couch']]) {
    const solved = solveMove(normalizeMove({ ...options, poses: [{ leg: [-90, 0, 0], knee: [90, 0, 0] }] }));
    const surface = supportSurface(solved.move);
    assert.ok(solved.move.seated);
    assert.equal(surface.kind, kind);
    assert.ok(Math.abs(boneLowestY(solved.frames[0].fk, 'hips') - surface.height) < 1e-6);
  }
  for (const invalid of [{ support: 'sofa' }, { support: 'chair-back', seated: true }, { contacts: ['supportHandL'] },
    { support: 'stool', contacts: ['handL', 'supportHandL'] }]) {
    assert.ok(normalizeMove({ ...invalid, poses: [{}] }).schemaErrors.length);
  }
});

test('bracing outside a stool or too high for the arms to reach fails', () => {
  const braced = { support: 'stool', contacts: ['supportHandL'] };
  const sit = { leg: [-90, 0, 0], knee: [90, 0, 0], arm: [0, 0, 0], hand: [-90, 0, 0] };
  const misses = (pose, code) => {
    const m = normalizeMove({ ...braced, poses: [{ ...sit, ...pose }] });
    const report = checkSolvedMove(solveMove(m));
    assert.ok(report.errors.some((e) => e.code === code && e.bone === 'supportHandL'), JSON.stringify(report.errors));
  };
  misses({ arm: [0, 0, 35] }, 'support-miss');
  misses({ lift: 0.2 }, 'contact-lift');
});
