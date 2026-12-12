import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HAND_SHAPES, boundsForView, checkSolvedMove, createCamera, handGeometry, normalizeMove, solveMove,
} from 'posable';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist, v3Lerp } from '../dist/esm/math.js';

const glides = solveMove(normalizeMove(byId(loadLibrary().moves, 'tendon-glides')));

test('finger detail is optional, mirrored and independently overridable, including on waypoints', () => {
  const ordinary = solveMove(normalizeMove({ poses: [{}] }));
  assert.equal(ordinary.frames[0].fingers, undefined);
  const two = solveMove(normalizeMove({ beat: 1, poses: [
    { fingers: 'open', via: [{ fingersL: 'hook' }] },
    { fingers: 'fist', fingersR: [60, 30, 0] },
  ] }));
  assert.deepEqual(two.sampleAt(0.5).fingers, { L: HAND_SHAPES.hook, R: HAND_SHAPES.open });
  assert.deepEqual(two.sampleAt(1).fingers, { L: HAND_SHAPES.fist, R: [60, 30, 0] });
  assert.deepEqual(two.sampleAt(1.5).fingers, { L: [43, 50, 30], R: [30, 15, 0] });
  const one = solveMove(normalizeMove({ poses: [{}, { fingersR: 'hook' }] }));
  assert.deepEqual(one.frames[0].fingers, { R: [0, 0, 0] });
  const fast = solveMove(normalizeMove({ beat: 1 / 30, poses: [{}, { fingersR: 'hook' }] }));
  assert.ok(checkSolvedMove(fast).warnings.some((w) => w.code === 'sudden-jump' && w.bone === 'handR'));
  for (const bad of [false, null, 'fistt', 'constructor', [90], [110, 0, 0], [0, 0, -1], [0, Infinity, 80]]) {
    assert.match(normalizeMove({ poses: [{ fingers: bad }] }).schemaErrors[0], /pose\[0\].*fingers/);
  }
});

test('each side gets five distinct glides and returns to open, with the other hand still', () => {
  for (const [side, first] of [['L', 0], ['R', 6]]) {
    const other = side === 'L' ? 'R' : 'L';
    const targets = ['open', 'hook', 'tabletop', 'straight-fist', 'fist', 'open'];
    const poses = glides.poseTimes;
    for (const [i, name] of targets.entries()) {
      const t = poses[first + i].time;
      const frame = glides.sampleAt(t);
      assert.ok(v3Dist(frame.fingers[side], HAND_SHAPES[name]) < 1e-8);
      assert.deepEqual(frame.fingers[other], HAND_SHAPES.open);
      for (const [bone, p] of Object.entries(frame.fk.worldPos)) {
        assert.ok(v3Dist(p, glides.frames[0].fk.worldPos[bone]) < 1e-8);
      }
      if (i !== 5) assert.ok(Math.abs(glides.timeAt({ side: first / 6, rep: [[0, 5], [6, 11]], repSecs: 20 }, i * 4) - t) < 1e-8);
    }
  }
});

function samples({ joints }) {
  const points = [joints[0]];
  for (let i = 1; i < joints.length; i++) {
    for (let j = 1; j <= 6; j++) points.push(v3Lerp(joints[i - 1], joints[i], j / 6));
  }
  return points;
}

test('finger lengths stay fixed and the moving thumb clears the index finger throughout the glide', () => {
  for (const side of ['L', 'R']) {
    const lengths = (d) => d.joints.slice(1).map((p, i) => v3Dist(p, d.joints[i]));
    const reference = handGeometry(glides.frames[0].fk, side).digits.flatMap(lengths);
    assert.equal(reference.length, 15);
    for (const { time, fk, fingers } of glides.frames) {
      const { digits } = handGeometry(fk, side, fingers[side]);
      for (const [i, n] of digits.flatMap(lengths).entries()) assert.ok(Math.abs(n - reference[i]) < 1e-8);
      const thumb = digits[4], index = digits[0];
      const tips = samples(index);
      for (const p of samples(thumb)) for (const q of tips) {
        assert.ok(v3Dist(p, q) >= thumb.radius + index.radius - 0.0001, side + ' at ' + time);
      }
    }
  }
});

test('the hands camera fits both moving hands at phone and desktop sizes and never follows the curl', () => {
  const bounds = boundsForView(glides, 'hands');
  assert.equal(boundsForView(glides, 'hands'), bounds);
  for (const [width, height] of [[180, 160], [320, 240], [240, 460], [640, 280]]) {
    const camera = createCamera({ view: 'hands', bounds, width, height });
    for (const frame of glides.frames) {
      for (const side of ['L', 'R']) {
        const { digits } = handGeometry(frame.fk, side, frame.fingers[side]);
        for (const { joints, radius } of digits) for (const p of joints) {
          const { x, y, scale } = camera.project(p);
          assert.ok(Math.min(x, width - x, y, height - y) > radius * scale);
        }
      }
    }
  }
});

test('detailed fingertips below the floor are reported even when the ordinary palm clears it', () => {
  const pose = {
    hips: [73.4, 0, 0], spine: [8, 0, 0], leg: [-73.4, 0, 0], knee: [90, 0, 0], foot: [75, 0, 0],
    arm: [-81.4, 0, 0], elbow: [-4, 0, 0], hand: [4, 0, 0], contacts: [],
  };
  const check = (extra) => checkSolvedMove(solveMove(normalizeMove({ poses: [{ ...pose, ...extra }] })));
  assert.equal(check({}).ok, true);
  assert.ok(check({ fingers: 'open' }).errors.some((e) => e.code === 'floor-penetration' && e.depthCm > 4));
});
