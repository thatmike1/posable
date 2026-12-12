import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HAND_SHAPES, boundsForView, checkSolvedMove, createCamera, handGeometry, normalizeMove, solveMove,
} from 'posable';
import { measure, mirrorPose, pointOn } from 'posable/author';
import { byId, loadLibrary, readMove } from '../cli/library.mjs';
import { v3Dist, v3Dot, v3Lerp, v3Sub } from '../dist/esm/math.js';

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

test('one finger or the thumb can move on either side while the other fingertips stay put', () => {
  for (const side of ['L', 'R']) {
    const ids = ['index', 'middle', 'ring', 'little', 'thumb'];
    for (const moving of ids) {
      const pose = { ['fingers' + side]: { [moving]: moving === 'thumb' ? 1 : 'fist' } };
      const s = solveMove(normalizeMove({ beat: 1, poses: [{}, pose] }));
      const start = measure(s.frames[0]).points, end = measure(s.sampleAt(1)).points;
      assert.deepEqual(checkSolvedMove(s).warnings, []);
      assert.ok(v3Dist(start[moving + side], end[moving + side]) > 0.035);
      for (const frame of s.frames) {
        const { points } = measure(frame);
        for (const id of ids) if (id !== moving) assert.ok(v3Dist(points[id + side], start[id + side]) < 1e-8);
      }
    }
  }
});

test('the roll opens the index independently, closes the thumb last and mirrors without sharing data', () => {
  const raw = readMove(new URL('../examples/finger-roll.json', import.meta.url));
  const s = solveMove(normalizeMove(raw));
  const { errors, warnings } = checkSolvedMove(s);
  assert.deepEqual([...errors, ...warnings], []);
  const at = i => measure(s.sampleAt(s.poseTimes[i].time)).points;
  const point = at(3), loose = at(4), closed = at(5);
  for (const finger of ['middleL', 'ringL', 'littleL']) {
    assert.ok(point.indexL[1] > point[finger][1] + 0.1);
    assert.ok(v3Dist(point[finger], closed[finger]) < 0.001);
  }
  assert.ok(v3Dist(point.thumbL, loose.thumbL) < 0.001);
  assert.ok(v3Dist(loose.thumbL, closed.thumbL) > 0.035);
  const a = { fingers: { all: [20, 40, 50] }, via: [{ fingersL: { index: [40, 50, 60] } }] };
  const b = mirrorPose(a);
  b.fingers.all[0]++;
  b.via[0].fingersR.index[1]++;
  assert.equal(a.fingers.all[0], 20);
  assert.equal(a.via[0].fingersL.index[1], 50);
});

test('finger overrides are checked individually, including between poses', () => {
  for (const [invalid, word] of [
    [{}, 'finger'], [{ pinky: 'open' }, 'pinky'], [{ all: [200, 0, 0] }, 'all'],
    [{ middle: 'fistt' }, 'middle'], [{ ring: [0, -1, 0] }, 'ring'], [{ thumb: -1 }, 'thumb'],
    [{ thumb: NaN }, 'thumb'], [{ thumb: 'open' }, 'thumb'], [{ index: { all: 'open' } }, 'index'],
  ]) {
    const m = normalizeMove({ poses: [{ via: [{ fingersR: invalid }] }, {}] });
    assert.match(m.schemaErrors[0], new RegExp('pose\\[0\\].via\\[0\\].*fingersR.*' + word));
  }
  const motion = { beat: 1 / 30, poses: [{}, { fingersR: { little: 'hook' } }] };
  const report = checkSolvedMove(solveMove(normalizeMove(motion)));
  assert.ok(report.warnings.some(w => w.bone === 'handR' && w.code === 'sudden-jump'));
});

test('a whole hand and the same shape given as the default bend have identical geometry through transitions', () => {
  const play = useObject => solveMove(normalizeMove({
    beat: 0.75,
    poses: ['open', 'hook', 'fist', 'tabletop', 'straight-fist'].map(all => ({ fingersL: useObject ? { all } : all })),
  }));
  const common = play(false), individual = play(true);
  for (let i = 0; i < common.frames.length; i++) {
    const digits = f => handGeometry(f.fk, 'L', f.fingers.L).digits;
    assert.deepEqual(digits(common.frames[i]), digits(individual.frames[i]));
  }
});

test('thumbs point inward when raised palms face the viewer, with space to close either hand', () => {
  const { frames: [open] } = solveMove(normalizeMove({ poses: [
    { arm: [-48, 0, 0], elbow: [-132, 0, 0], fingers: 'open' },
  ] }));
  const points = measure(open).points;
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    let last = 0;
    for (const name of ['thumb', 'index', 'middle', 'ring', 'little']) {
      const x = sign * points[name + side][0];
      assert.ok(x > last, name + side);
      last = x;
    }
  }
  for (const frame of glides.frames) {
    for (const side of ['L', 'R']) {
      const hand = handGeometry(frame.fk, side, frame.fingers[side]);
      for (const { joints, radius } of hand.digits) for (const point of joints) {
        assert.ok(Math.abs(point[0]) > radius + 0.015, 'digits clear the centre line');
      }
    }
  }
});

test('the thumb wraps across a fist after clearing the index, including on the way back', () => {
  const fk = glides.frames[0].fk;
  const { digits } = handGeometry(fk, 'L', HAND_SHAPES.fist);
  const extended = handGeometry(fk, 'L', HAND_SHAPES.open).digits;
  const tip = d => d.joints.at(-1);
  assert.ok(v3Dist(tip(digits[4]), tip(extended[4])) > 0.07);
  assert.ok(v3Dist(tip(digits[4]), digits[1].joints[2]) < 0.05);
  for (const start of Object.values(HAND_SHAPES)) for (const end of Object.values(HAND_SHAPES)) {
    for (let i = 0; i <= 25; i++) {
      const { digits } = handGeometry(fk, 'R', v3Lerp(start, end, i / 25));
      const [index, , , , thumb] = digits;
      const points = samples(index);
      for (const p of samples(thumb)) for (const q of points) {
        assert.ok(v3Dist(p, q) >= thumb.radius + index.radius - 0.0001);
      }
    }
  }
});

test('wrist stretches turn the palm out or in and bring the other hand to the intended surface', () => {
  const { moves } = loadLibrary();
  for (const id of ['wrist-flexor-stretch', 'chair-wrist-stretch', 'wrist-extensor-stretch']) {
    const up = id !== 'wrist-extensor-stretch';
    const s = solveMove(normalizeMove(byId(moves, id)));
    assert.equal(s.armCorrection, undefined, id);
    for (const [i, active, helper] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      const first = s.poseTimes[i - 1].time, last = s.poseTimes[i].holdEnd;
      const arm = 'arm' + active, hand = 'hand' + active;
      for (const frame of s.frames.filter(f => f.time >= first && f.time <= last)) {
        assert.ok(frame.focusWeights[hand] > 0.99, id + ' focus at ' + frame.time);
      }
      const frame = s.sampleAt(s.poseTimes[i].time);
      const p = measure(frame).points;
      // the long arm stays straight and the fingertips go up or down.
      const dir = up ? 1 : -1;
      assert.ok(v3Dist(p[arm], p[hand]) > 0.538);
      assert.ok((p['middle' + active][1] - p[hand][1]) * dir > 0.165);
      const normal = v3Sub(pointOn(frame.fk, hand, [0, 0, -1]), p[hand]);
      assert.ok(normal[2] * dir > 0.9);
      const touch = up ? v3Lerp(p[hand], p['index' + active], 0.84) : pointOn(frame.fk, hand, [0, -0.05, 0.016]);
      assert.ok(v3Dist(p['palm' + helper], touch) < 0.033, id);
      // measure perpendicular to the tilted palm to distinguish the front from the back.
      const offset = v3Dot(normal, v3Sub(p['palm' + helper], p[hand])) * dir;
      assert.ok(offset > 0.008 && offset < 0.02);
    }
  }
});

test('the forearms roll both palms over while the wrists and elbows stay still', () => {
  const s = solveMove(normalizeMove(byId(loadLibrary().moves, 'forearm-rotation')));
  for (const side of ['L', 'R']) {
    const hand = 'hand' + side;
    const palmY = fk => pointOn(fk, hand, [0, 0, -1])[1] - fk.worldPos[hand][1];
    assert.ok(palmY(s.frames[0].fk) > 0.92);
    assert.ok(palmY(s.sampleAt(s.poseTimes[1].time).fk) < -0.99);
    for (const { fk } of s.frames) {
      for (const bone of ['elbow' + side, hand]) {
        assert.ok(v3Dist(fk.worldPos[bone], s.frames[0].fk.worldPos[bone]) < 1e-8);
      }
      // a wrist twist would rotate the hand independently of the forearm.
      assert.ok(fk.localRot[hand].every((v, j) => Math.abs(v - s.frames[0].fk.localRot[hand][j]) < 1e-8));
    }
  }
});
