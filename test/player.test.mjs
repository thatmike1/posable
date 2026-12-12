import test from 'node:test';
import assert from 'node:assert/strict';

import { renderFrameToCanvas } from '../dist/esm/player.js';
import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';

test('a canvas without a layout keeps its backing size across high-DPR draws', () => {
  const ctx = { save() {}, restore() {}, scale() {} };
  const canvas = {
    clientWidth: 0,
    clientHeight: 0,
    width: 480,
    height: 360,
    getContext: () => ctx,
  };
  const solved = solveMove(normalizeMove({ poses: [{}] }));
  const look = { render() {} };

  for (let i = 0; i < 2; i++) {
    renderFrameToCanvas(canvas, solved, { look, dpr: 2 });
  }

  assert.deepEqual([canvas.width, canvas.height], [480, 360]);
});

test('an error in a custom look cannot leak the scaled drawing state to the next frame', () => {
  let saves = 0;
  const canvas = {
    width: 100, height: 100,
    getContext: () => ({ save() { saves++; }, restore() { saves--; }, scale() {} }),
  };
  const solved = solveMove(normalizeMove({ poses: [{}] }));
  const look = { render() { throw new Error('test look'); } };
  assert.throws(() => renderFrameToCanvas(canvas, solved, { look }), /test look/);
  assert.equal(saves, 0);
});

test('auto uses the authored angle while a chosen view takes precedence', () => {
  const canvas = {
    width: 240, height: 180,
    getContext: () => ({ save() {}, restore() {}, scale() {} }),
  };
  const raw = { view: 'floor', camera: { azimDeg: -68, elevDeg: 26 }, poses: [{}] };
  const s = solveMove(normalizeMove(raw));
  function cameraAt(options) {
    let camera;
    const look = { render(ctx, state) { camera = state.camera; } };
    renderFrameToCanvas(canvas, s, { ...options, look });
    return camera;
  }
  const automatic = cameraAt({});
  assert.equal(automatic.view, 'floor');
  assert.ok(automatic.pos[0] < automatic.target[0]);
  assert.deepEqual(cameraAt({ view: 'auto' }).pos, automatic.pos);
  assert.ok(cameraAt({ view: 'floor' }).pos[0] > automatic.target[0]);
  const straight = cameraAt({ view: 'auto', azimuthOffsetDeg: 68, elevOffsetDeg: -26 });
  assert.deepEqual(straight.pos.slice(0, 2), straight.target.slice(0, 2));
  assert.ok(Math.hypot(...cameraAt({ elevOffsetDeg: 64 }).right) > 0.99);
  for (const camera of [null, {}, 0, { azimDeg: Infinity, elevDeg: 0 }, { azimDeg: 0, elevDeg: -90 }]) {
    const m = normalizeMove({ ...raw, camera });
    assert.match(m.schemaErrors.join(), /camera/);
    assert.equal(m.camera, undefined);
  }
});
