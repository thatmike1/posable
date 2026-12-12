import test from 'node:test';
import assert from 'node:assert/strict';
import { boundsForView, createCamera, normalizeMove, solveMove, defaultViewFor } from 'posable';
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
