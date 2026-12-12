import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';

const solved = solveMove(normalizeMove({
  beat: 1, definingPose: 1, poses: [{}, { armL: [-90, 0, 0], hold: 0.5 }, {}, { armR: [-90, 0, 0] }],
}));
const { timeAt } = solved;
const hold = [[0, 1, 2], [2, 3, 4]];

test('an interval uses the authored entrance and return, spending spare time holding the pose', () => {
  for (const [t, expected] of [[-1, 0], [0.5, 0.5], [1, 1], [4, 1], [9, 1], [9.5, 2], [10, 2.5], [12, 2.5]]) {
    assert.equal(timeAt({ hold }, t, 10), expected);
  }
  assert.equal(timeAt({ hold, side: 1 }, 0, 8), 2.5);
  assert.equal(timeAt({ hold, side: 1 }, 8, 8), solved.duration);
  assert.equal(timeAt({ hold: [0, 1, 2] }, 1, 2), 1);
});

test('a short interval still shows the hold and arrives on time', () => {
  for (const [elapsed, expected] of [[0.2, 0.5], [0.4, 1], [0.6, 1], [0.8, 2], [1, 2.5]]) {
    assert.ok(Math.abs(timeAt({ hold }, elapsed, 1) - expected) < 1e-10);
  }
  assert.equal(timeAt({ hold }, 0, 0), 2.5);
});

test('reps can use the whole loop, a subrange, a second side, or two reps in a single cycle', () => {
  const rep = [[0, 2], [2, 4]];
  assert.ok(Math.abs(timeAt({ rep, repSecs: 5 }, 6) - 0.5) < 1e-10);
  assert.equal(timeAt({ rep, repSecs: 5, side: 1 }, 7.5), 3.5);
  assert.equal(timeAt({ rep: [0, 4], repSecs: 2, repsPerLoop: 2 }, 2), solved.duration / 2);
  assert.ok(Math.abs(timeAt({ rep: [0, 2] }, 3.5) - 1) < 1e-10);
  assert.equal(timeAt({ rep, repSecs: 3, side: 1 }, 6), 2.5);
});

test('loop clocks support an offset, reverse playback and stills for reduced motion', () => {
  assert.equal(timeAt({ loop: true, start: [0, 2], side: 1 }, 1), 3.5);
  assert.equal(timeAt({ loop: true, reverse: [false, true], side: 1 }, 1), 3.5);
  assert.equal(timeAt({ loop: true, reverse: true, start: 2 }, 1), 1.5);
  assert.equal(timeAt({ hold, side: 1, ready: true }, 0.25), 0.25);
  assert.equal(timeAt({ hold, side: 1, ready: true, reducedMotion: true }, 0.25), 1);
  assert.equal(timeAt({ hold, side: 1, reducedMotion: true }, 0.25), 3.5);
  assert.equal(timeAt({ rep: [0, 2], reducedMotion: true }, 5), 1);
  assert.equal(timeAt({ loop: true, reverse: true, reducedMotion: true }, 1.5), 1);
});

test('one shots clamp and can be reversed or explicitly looped', () => {
  const { timeAt } = solveMove(normalizeMove({ loop: false, beat: 1, poses: [{}, {}, {}] }));
  assert.equal(timeAt({}, 3), 2);
  assert.equal(timeAt({ reverse: true }, 0.5), 1.5);
  assert.equal(timeAt({ reverse: true }, 5), 0);
  assert.equal(timeAt({ loop: true }, 3), 1);
});

test('mistyped clock inputs fail at the call site', () => {
  for (const mode of [
    { rep: [] }, { rep: [0, 5] }, { rep: [0, 1], repSecs: 0 }, { rep: [0, 1], repsPerLoop: 0 },
    { hold: [0, 0, 2] }, { hold: [0, 1] }, { hold: [[0, 1, 2]], side: -1 }, { start: 0.5 },
  ]) assert.throws(() => timeAt(mode, 0.1, 10), RangeError);
  assert.throws(() => timeAt({ hold, loop: true }, 0), TypeError);
  assert.throws(() => timeAt({}, Infinity), RangeError);
  assert.throws(() => timeAt({}, 1, -3), RangeError);
});

test('intermediate poses shape the path, leaving the numbered poses and timer spans intact', () => {
  const turn = solveMove(normalizeMove({
    beat: 1.5, poses: [
      { hold: 0.3, via: [{ label: 'Reach', armL: [-90, 0, 0] }, { label: 'Open', armL: [0, 0, 85] }] },
      { transition: 1, via: [{ label: 'Other hand', armR: [-90, 0, 0] }] },
    ],
  }));
  assert.equal(turn.poseTimes.length, 2);
  assert.deepEqual(turn.poseTimes[0].via.map((p) => p.time), [0.8, 1.3]);
  assert.equal(turn.poseTimes[1].via[0].time, 2.3);
  assert.equal(turn.timeAt({ rep: [1, 2] }, 0.5), 2.3);
  assert.ok(turn.sampleAt(0.8).fk.worldPos.handL[2] > 0.5);
  assert.ok(turn.sampleAt(1.3).fk.worldPos.handL[0] > 0.7);
  assert.ok(turn.sampleAt(2.3).fk.worldPos.handR[2] > 0.5);
  assert.equal(turn.sampleAt(2.3).label, 'Other hand');
});

test('bad waypoints identify their field, including on the loop return', () => {
  const move = normalizeMove({ poses: [{}, { transition: 0, via: [
    { arm: [0] }, { via: [{}] }, { contacts: ['foootL'] }, { contacts: ['supportHandR'] }, { hold: 1 },
  ] }] });
  for (const field of ['transition', 'via[0]', 'via[1]', 'via[2]', 'supportHandR', 'via[4]']) {
    assert.ok(move.schemaErrors.some((e) => e.includes(field)), field);
  }
  assert.ok(normalizeMove({ loop: false, poses: [{ via: [{}] }] }).schemaErrors.length);
  assert.ok(normalizeMove({ poses: [{ via: 1 }] }).schemaErrors.length);
});
