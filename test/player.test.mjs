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
