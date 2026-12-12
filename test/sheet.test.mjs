import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleSchedule } from '../cli/sheet.mjs';
import { normalizeMove, solveMove } from 'posable';
import { byId, loadLibrary } from '../cli/library.mjs';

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

test('each waypoint gets two views and its neighbouring midpoints, even in a one-pose loop', () => {
  const solved = solveMove(normalizeMove({ beat: 2, poses: [{ via: [{ label: 'Up', arm: [-90, 0, 0] }] }] }));
  const schedule = sampleSchedule(solved);
  assert.deepEqual(schedule.primary.map((p) => p.time), [0, 0.5, 1, 1.5]);
  assert.deepEqual(schedule.secondary.map((p) => p.time), [0, 1]);
  assert.equal(schedule.secondary[1].label, 'Via · Up');
});
