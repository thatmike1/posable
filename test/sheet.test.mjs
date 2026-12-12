import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleSchedule } from '../cli/sheet.mjs';
import { normalizeMove, solveMove, secondaryViewFor, VIEW_PRESETS } from 'posable';
import { byId, loadLibrary } from '../cli/library.mjs';

test('the depth view looks across the primary axis even when a move sets its own angle', () => {
  assert.equal(secondaryViewFor('full', VIEW_PRESETS.side), 'front');
  assert.equal(secondaryViewFor('upper', { azimDeg: -98, elevDeg: -9 }), 'front');
  assert.equal(secondaryViewFor('full', VIEW_PRESETS.front), 'side');
  assert.equal(secondaryViewFor('floor', VIEW_PRESETS.floor), 'overhead');
  assert.equal(secondaryViewFor('floor', VIEW_PRESETS.overhead), 'side');
  assert.equal(secondaryViewFor('focus'), 'side');
});

test('a contact sheet keeps both sides, every midpoint and the exact loop return', () => {
  const solved = solveMove(normalizeMove(byId(loadLibrary().moves, 'bird-dog')));
  const { primary, secondary } = sampleSchedule(solved);
  assert.equal(primary.length, 12);
  assert.deepEqual(secondary.map((x) => x.pose), [0, 1, 2, 3, 4, 5]);
  assert.equal(primary.at(-1).to, 0);
  assert.equal(primary.at(-1).time, (solved.poseTimes.at(-1).holdEnd + solved.duration) / 2);
});

test('fast transitions and holds get their actual midpoint, one-shots have no return', () => {
  const solved = solveMove(normalizeMove({ loop: false, beat: 0.1, poses: [{ hold: 0.5 }, {}, {}] }));
  const schedule = sampleSchedule(solved);
  assert.equal(schedule.primary.length, 5);
  assert.equal(schedule.primary[1].time, 0.55);
  assert.equal(schedule.primary.at(-1).pose, 2);
  assert.equal(sampleSchedule(solveMove(normalizeMove({ poses: [{}] }))).primary.length, 1);
});

test('a selected sample appears exactly once, in chronological order, in both rows', () => {
  const solved = solveMove(normalizeMove({ beat: 1, poses: [{}, { label: 'Reach' }] }));
  for (const time of [0, 0.63, 1, 1.5, 1.7]) {
    for (const row of Object.values(sampleSchedule(solved, time))) {
      assert.deepEqual(row.filter(x => x.inspect).map(x => x.time), [time]);
      assert.ok(row.every((x, i) => !i || x.time > row[i - 1].time));
    }
  }
  assert.equal(sampleSchedule(solved, 1).secondary[1].label, '[1] · Reach');
});

test('each waypoint gets two views and its neighbouring midpoints, even in a one-pose loop', () => {
  const solved = solveMove(normalizeMove({ beat: 2, poses: [{ via: [{ label: 'Up', arm: [-90, 0, 0] }] }] }));
  const schedule = sampleSchedule(solved);
  assert.deepEqual(schedule.primary.map((p) => p.time), [0, 0.5, 1, 1.5]);
  assert.deepEqual(schedule.secondary.map((p) => p.time), [0, 1]);
  assert.equal(schedule.secondary[1].label, '[0] via [0] · Up');
});

test('unnamed waypoints have an unambiguous address on the way out and back', () => {
  const solved = solveMove(normalizeMove({ poses: [{ via: [{}] }, { via: [{}, {}] }] }));
  const time = solved.poseTimes[1].via[1].time;
  const schedule = sampleSchedule(solved, time);
  for (const row of [schedule.primary, schedule.secondary]) {
    const points = row.filter(x => x.via !== undefined);
    assert.deepEqual(points.map(p => [p.from, p.via, p.to]), [[0, 0, 1], [1, 0, 0], [1, 1, 0]]);
    assert.equal(points.at(-1).label, '[1] via [1]');
    assert.equal(points.at(-1).inspect, true);
    assert.ok(!row.some(x => /Via · Via/.test(x.label)));
  }
});
