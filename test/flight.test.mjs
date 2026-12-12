import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeMove, solveMove, checkSolvedMove } from 'posable';
import { measure } from 'posable/author';
import { v3Dist, v3Lerp } from '../dist/esm/math.js';

const feet = ['footL', 'footR'];
const tuck = { airborne: true, leg: [-50, 0, 6], knee: [75, 0, 0] };
const solve = (poses, fps, options) => solveMove(normalizeMove({
  contacts: feet, beat: 0.179, loop: false, curve: 'smooth', poses, ...options,
}), { fps });

function checkArc(solved, start, end) {
  const a = measure(solved.sampleAt(start));
  const b = measure(solved.sampleAt(end));
  for (const contact of [a, b]) {
    assert.equal(contact.airborne, false);
    assert.deepEqual(contact.planted, feet);
    assert.ok(Math.abs(contact.lowestY.footL) < 0.0021);
  }
  function check(frame) {
    const m = measure(frame);
    assert.equal(m.airborne, true);
    assert.deepEqual(m.planted, []);
    assert.deepEqual(m.declared, []);
    const t = frame.time;
    const target = v3Lerp(a.points.balance, b.points.balance, (t - start) / (end - start));
    target[1] += 4.905 * (t - start) * (end - t);
    assert.ok(v3Dist(m.points.balance, target) < 1e-8, 'balance at ' + t);
  }
  for (const f of solved.frames) {
    if (f.time > start + 1e-8 && f.time < end - 1e-8) check(f);
  }
  for (let i = 1; i < 53; i++) check(solved.sampleAt(start + (end - start) * i / 53));
  for (const at of [start, end]) {
    const before = measure(solved.sampleAt(at - 0.000001));
    const after = measure(solved.sampleAt(at + 0.000001));
    for (const point of ['toeL', 'toeR', 'balance', 'neck']) {
      assert.ok(v3Dist(before.points[point], after.points[point]) < 0.00005, point + ' at ' + at);
    }
  }
}

test('the balance point follows one continuous arc even when a tuck changes the lowest joint', () => {
  for (const fps of [15, 30, 60]) {
    const clearance = [];
    for (const mid of [{ airborne: true }, tuck]) {
      const s = solve([{ hold: 0.125 }, mid, { hold: 0.14, pos: [0.07, 0, 0.12] }], fps);
      checkArc(s, 0.125, 0.483);
      clearance.push(measure(s.sampleAt(0.304)).lowestY.footL);
      assert.ok(v3Dist(s.frames[0].fk.worldPos.footL, s.sampleAt(0.1249).fk.worldPos.footL) < 1e-7);
      assert.equal(checkSolvedMove(s).errors.length, 0);
    }
    assert.ok(clearance[0] > 0.14);
    assert.ok(clearance[1] > clearance[0] + 0.08);
  }
});

test('consecutive airborne waypoints share a flight and a loop can land on its first pose', () => {
  for (const fps of [15, 30, 60]) {
    const s = solve([
      { via: [{ airborne: true }, tuck] }, { hold: 0.1 }, tuck,
    ], fps, { beat: 0.4, loop: true });
    checkArc(s, 0, 0.4);
    checkArc(s, 0.5, 1.3);
    assert.equal(s.poseTimes.length, 3);
    assert.equal(s.sampleAt(0.45).airborne, undefined);
    assert.ok(measure(s.sampleAt(-0.2)).airborne);
    assert.equal(checkSolvedMove(s).metrics.loopSeamCm, 0);
  }
});

test('the checker sees a leg extending through the floor during a short flight', () => {
  const low = { leg: [-65, 0, 0], knee: [130, 0, 0] };
  const s = solve([low, { airborne: true }, low], 30, { beat: 0.1 });
  const errors = checkSolvedMove(s).errors.filter(e => e.code === 'floor-penetration');
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /flight/i);
  assert.ok(errors[0].depthCm > 20);
  assert.ok(s.sampleAt(errors[0].time).airborne);
});

test('an airborne pose must sit between contacts and must leave the root free', () => {
  for (const raw of [
    { poses: [tuck] }, { poses: [{}, tuck], once: true },
    { poses: [{}, tuck], seated: true },
    ...[{ hold: 0.1 }, { pos: [1, 0, 1] }, { 'hips.pos': [1, 0, 0] }, { lift: 0.3 },
      { contacts: feet }, { airborne: 'yes' }].map(p => ({ poses: [{}, { ...tuck, ...p }, {}] })),
  ]) {
    assert.match(normalizeMove(raw).schemaErrors.join(', '), /airborne/);
  }
  const short = normalizeMove({ loop: false, beat: 0.001, poses: [{}, tuck, {}] });
  assert.throws(() => solveMove(short, { maxFrames: 4 }), /exceeds/);
  assert.equal(solveMove(short, { maxFrames: 5 }).frames.length, 5);
});

test('the tuck example lands back on its toes and brings both knees up to the waist', () => {
  const raw = JSON.parse(readFileSync(new URL('../examples/tuck-jump.json', import.meta.url), 'utf8'));
  for (const fps of [15, 30, 60]) {
    const s = solveMove(normalizeMove(raw), { fps });
    const report = checkSolvedMove(s);
    assert.deepEqual([...report.errors, ...report.warnings], []);
    const start = measure(s.frames[0]).points;
    const top = measure(s.sampleAt(s.poseTimes[3].time)).points;
    for (const side of ['L', 'R']) {
      const toe = 'toe' + side;
      assert.ok(top['knee' + side][1] > top.hips[1]);
      for (const f of s.frames) {
        if (!f.airborne) assert.ok(v3Dist(start[toe], measure(f).points[toe]) < 0.001);
      }
    }
  }
});

test('a short swing through the floor stays visible between two clear jump poses', () => {
  const start = { leg: [-40, 0, 6], foot: [40, 0, 0] };
  const top = { airborne: true, leg: [40, 0, 6], foot: [-40, 0, 0] };
  for (const fps of [12, 15, 30, 60]) {
    const s = solve([start, top, start], fps, { beat: 0.08, curve: 'ease', contacts: [] });
    assert.ok(measure(s.sampleAt(0.08)).lowestY.footL > 0.01);
    const fault = checkSolvedMove(s).errors.find(e => e.code === 'floor-penetration');
    assert.ok(fault?.depthCm > 12);
    const depth = -measure(s.sampleAt(fault.time)).lowestY.footL * 100;
    assert.ok(Math.abs(depth - fault.depthCm) <= 0.05);
    if (fps <= 15) assert.equal(fault.depthCm, 13.8);
    assert.ok(fault.time > 0 && fault.time < s.duration);
  }
});
