import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSolvedMove, normalizeMove, solveMove } from 'posable';
import { mirrorPose, trackGap } from 'posable/author';
import { segmentDistance } from '../dist/esm/body.js';
import { byId, loadLibrary } from '../cli/library.mjs';

const solve = (poses, more = {}) => solveMove(normalizeMove({ loop: false, beat: 1, poses, ...more }));
const overlaps = s => checkSolvedMove(s).warnings.filter(w => w.code === 'limb-crossing');
const crossed = { armL: [-103, 13, -43], armR: [-77, 13, -43], elbow: [-9, 0, 0] };

test('distance to a finite segment is symmetric for crossings, skew lines, ends, parallel lines and points', () => {
  const cases = [
    [[1, -3, 0], [1, 4, 0], 0],
    [[1, -3, 2], [1, 4, 2], 2],
    [[3, -1, 0], [3, 1, 0], 1],
    [[-4, 3, 0], [-4, 5, 0], 5],
    [[-1, 3, 0], [4, 3, 0], 3],
    [[1, 0, 0], [3, 0, 0], 0],
    [[-1, 0, 0], [-3, 0, 0], 1],
    [[1, 4, 0], [1, 4, 0], 4],
  ];
  for (const [c, d, expected] of cases) {
    const a = [0, 0, 0], b = [2, 0, 0];
    for (const args of [[a, b, c, d], [d, c, b, a], [b, a, c, d], [c, d, b, a]]) {
      assert.ok(Math.abs(segmentDistance(...args) - expected) < 1e-10);
    }
  }
  assert.equal(segmentDistance([0, 0, 0], [0, 0, 0], [0, 3, 4], [0, 3, 4]), 5);
});

test('two clear key poses can pass through each other halfway between them', () => {
  const swapped = mirrorPose(crossed);
  for (const p of [crossed, swapped]) assert.deepEqual(overlaps(solve([p])), []);
  const s = solve([crossed, swapped]);
  const hits = overlaps(s);
  assert.equal(hits.length, 1);
  const [hit] = hits;
  assert.equal(hit.bone, 'elbowL');
  assert.equal(hit.otherBone, 'elbowR');
  assert.equal(hit.time, 0.5);
  assert.ok(hit.gapCm < 0.1);
  assert.match(hit.message, /forearm.*via pose/);
  const gap = trackGap(s.frames, ['elbowL', 'handL'], ['elbowR', 'handR']);
  assert.ok(gap.distance.max.metres > 0.08 && gap.distance.min.metres < 0.001);
  assert.equal(gap.distance.min.time, hit.time);
  assert.deepEqual(overlaps(solve([{ ...crossed, via: [{ arm: [-90, 0, 5] }] }, swapped])), []);
});

test('a forearm crossing and a thigh crossing can be reported independently, once per pair', () => {
  const p = { leg: [-12, 0, -13], knee: [35, 0, 0], arm: [-45, -90, 0], elbow: [-100, 0, 0] };
  const hits = overlaps(solve([p, p, p]));
  assert.equal(hits.length, 2);
  assert.deepEqual(hits.map(h => [h.bone, h.otherBone]), [['elbowL', 'elbowR'], ['legL', 'legR']]);
  assert.ok(hits.every(h => h.gapCm < 0.01));
});

test('palm and shoe crossings are distinct from deliberate contact', () => {
  const hands = solve([{ arm: [-45, -60, 25], elbow: [-100, 0, 0], 'arm.pos': [-0.035, 0, 0] }]);
  assert.ok(overlaps(hands).some(h => h.bone === 'handL' && h.otherBone === 'handR'));
  const shoes = solve([{}, { legL: [6, 0, -14], legR: [0, 0, -4], hips: [0, 0, -6] }]);
  assert.ok(overlaps(shoes).some(h => h.bone === 'footL' && h.otherBone === 'footR'));
  const { moves } = loadLibrary();
  for (const id of ['chair-figure-four', 'chair-pose-prayer-twist', 'self-hug', 'cross-leg-side-stretch', 'diagonal-wood-chop']) {
    assert.deepEqual(overlaps(solveMove(normalizeMove(byId(moves, id)))), [], id);
  }
});

test('four-point measurements need two available endpoints per segment', () => {
  const { frames } = solve([crossed]);
  const segment = ['elbowL', 'handL'];
  assert.throws(() => trackGap([], segment, segment), /at least one/);
  assert.throws(() => trackGap(frames, ['kneeL'], segment), /two points/);
  assert.throws(() => trackGap(frames, segment, 'AB'), /two points/);
  assert.throws(() => trackGap(frames, segment, ['handR', 'indexR']), /unavailable point/);
  assert.throws(() => trackGap(frames, ['__proto__', 'armR'], segment), /unavailable point/);
});
