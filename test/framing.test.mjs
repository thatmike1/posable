import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsForView, createCamera, handGeometry, normalizeMove, solveMove, defaultViewFor } from 'posable';
import { measure } from 'posable/author';
import { plateCenters } from '../dist/esm/equipment.js';
import { getWorldContactPoints, SIDES } from '../dist/esm/figure.js';
import { bodyVolumes } from '../dist/esm/body.js';
import { byId, loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, id)));
const fit = (s, width, height, view = defaultViewFor(s), angles = s.move.camera) =>
  createCamera({ width, height, view, angles, bounds: boundsForView(s, view) });

function inside(camera, point, radius = 0) {
  const { x, y, scale, depth } = camera.project(point);
  const gap = Math.min(x, camera.width - x, y, camera.height - y);
  assert.ok(depth > 0 && gap > radius * scale, JSON.stringify({ point, x, y, gap }));
}

test('the head and upper views follow the region of the body at any height', () => {
  for (const id of ['chair-neck-nod', 'neck-half-circle', 'neck-side-stretch-hand', 'glute-bridge']) {
    const s = solve(id);
    for (const view of ['head', 'upper']) {
      const cam = fit(s, 300, 225, view);
      for (const { fk } of s.frames) {
        const { c, r } = bodyVolumes(fk)[0];
        inside(cam, c, r);
        assert.ok(cam.project(c).scale * 2 * r > 225 * (view === 'head' ? 0.35 : 0.17), id);
        for (const side of SIDES) {
          inside(cam, fk.worldPos['arm' + side], 0.05);
          if (view === 'upper') inside(cam, fk.worldPos['hand' + side], 0.04);
        }
      }
    }
  }
});

test('the turning knees clear both supporting palms in a small couch preview', () => {
  const s = solve('couch-hip-rotations');
  const camera = fit(s, 200, 160);
  for (const side of SIDES) {
    const xs = s.frames.map(frame => {
      const { points } = measure(frame);
      const hand = camera.project(points['palm' + side]);
      const knee = camera.project(points['knee' + side]);
      assert.ok(knee.y - hand.y > 12, side + ' at ' + frame.time);
      return knee.x;
    });
    assert.ok(Math.max(...xs) - Math.min(...xs) > 17, side + ' knee swing');
  }
});

test('one camera covers the whole motion on narrow, wide and phone canvases', () => {
  for (const id of ['bird-dog', 'chair-leg-pedal', 'standing-side-stretch', 'single-knee-hug-behind-knee',
    'couch-figure-four', 'table-to-downward-dog', 'floor-knees-to-chest-rock-back', 'shake-out']) {
    const s = solve(id);
    const bounds = boundsForView(s, 'full');
    assert.equal(boundsForView(s, 'side'), bounds);
    for (const [width, height] of [[120, 420], [180, 120], [360, 270], [900, 200]]) {
      const cam = fit(s, width, height);
      for (const { fk } of s.frames) {
        for (const { pos } of getWorldContactPoints(fk)) inside(cam, pos);
      }
    }
  }
});

test('the projection updates after an orbit or resize and does not inherit mutations from a look', () => {
  const s = solve('cat-cow');
  const first = fit(s, 300, 225), expected = [...first.target];
  first.target[2] += 10;
  assert.deepEqual(fit(s, 300, 225).target, expected);
  const overhead = fit(s, 300, 225, 'overhead', { azimDeg: -40, elevDeg: 79 });
  assert.notDeepEqual(first.pos, overhead.pos);
  assert.notEqual(fit(s, 160, 225).distance, first.distance);
  assert.deepEqual(fit(s, 300, 225).pos, first.pos);
});

test('focus frames the highlighted anatomy at camera height, with context for a small joint', () => {
  const s = solve('standing-pelvic-tilt');
  const bounds = boundsForView(s, 'focus');
  assert.equal(boundsForView(s, 'focus'), bounds);
  const close = fit(s, 320, 240, 'focus'), whole = fit(s, 320, 240, 'full');
  for (const { fk } of s.frames) {
    const { hips, spine } = fk.worldPos;
    inside(close, hips, 0.15);
    inside(close, spine, 0.08);
    assert.ok(close.project(hips).scale > whole.project(hips).scale * 2.3);
    assert.ok(close.project(fk.worldPos.footL).y > 240);
  }
  const nobody = solveMove(normalizeMove({ poses: [{}] }));
  assert.equal(boundsForView(nobody, 'focus'), boundsForView(nobody, 'full'));
});

test('one focus camera covers changing sides, including a highlight only used on a waypoint', () => {
  const s = solveMove(normalizeMove({
    focus: ['armR'], view: 'focus',
    poses: [
      { arm: [-11, 0, 49], via: [{ armR: [-138, 0, 22], focus: ['footR'] }] },
      { arm: [-90, 0, 54], focus: ['handL'], fingersL: 'open' },
    ],
  }));
  assert.deepEqual(s.move.schemaErrors, []);
  for (const [width, height] of [[180, 122], [110, 340]]) {
    for (const angles of [{ azimDeg: -47, elevDeg: 8 }, { azimDeg: 92, elevDeg: 56 }]) {
      const cam = fit(s, width, height, 'focus', angles);
      for (const frame of s.frames) {
        const { fk } = frame;
        for (const k of ['armR', 'elbowR', 'handR', 'handL', 'footR']) inside(cam, fk.worldPos[k], 0.045);
        for (const digit of handGeometry(fk, 'L', frame.fingers.L).digits) {
          for (const point of digit.joints) inside(cam, point, digit.radius);
        }
      }
    }
  }
});

test('a zoom on one hand includes its weight and leaves out the opposite weight', () => {
  const s = solveMove(normalizeMove({
    view: 'focus', equipment: 'dumbbells', focus: ['handL'], poses: [{ arm: [0, 0, 82] }],
  }));
  const cam = fit(s, 200, 150);
  const { fk, props } = s.frames[0];
  inside(cam, fk.worldPos.handL, 0.04);
  const weight = props.find(p => p.heldBy === 'handL');
  for (const plate of plateCenters(weight)) inside(cam, plate, 0.054);
  const x = cam.project(fk.worldPos.handR).x;
  assert.ok(x < 0 || x > 200);
});

test('the downward wrist stretch shows the forearm and fingertips beyond the pressing hand', () => {
  const solved = solve('wrist-extensor-stretch');
  const camera = fit(solved, 200, 150);
  for (const [i, active, helping] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
    const { points } = measure(solved.sampleAt(solved.poseTimes[i].time));
    const y = part => camera.project(points[part]).y;
    assert.ok(y('hand' + active) - y('elbow' + active) > 36);
    assert.ok(y('hand' + helping) - y('elbow' + helping) > 20);
    const press = ['index', 'middle', 'ring', 'little'].map(finger => y(finger + helping));
    assert.ok(y('middle' + active) - Math.max(...press) > 16);
  }
});
