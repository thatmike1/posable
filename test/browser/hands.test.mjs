import test from 'node:test';
import assert from 'node:assert/strict';
import { inPlayerPage } from './fixture.mjs';
import { byId, loadLibrary } from '../../cli/library.mjs';

test('both looks draw five different hand shapes without moving the resting half of the image', async () => {
  const raw = byId(loadLibrary().moves, 'tendon-glides');
  await inPlayerPage(async (page) => {
    const results = await page.evaluate((move) => {
      const solved = Posable.solveMove(Posable.normalizeMove(move));
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const half = document.createElement('canvas');
      half.width = 120;
      half.height = 180;
      const out = [];
      for (const look of ['blocky', 'round']) {
        for (const from of [0, 6]) {
          const moving = new Set(), resting = new Set();
          const left = from === 0;
          for (const pose of solved.poseTimes.slice(from, from + 5)) {
            Posable.renderFrameToCanvas(canvas, solved, { time: pose.time, look, width: 240, height: 180, dpr: 1 });
            for (const active of [true, false]) {
              const x = active === left ? 120 : 0;
              half.getContext('2d').putImageData(ctx.getImageData(x, 0, 120, 180), 0, 0);
              (active ? moving : resting).add(half.toDataURL());
            }
          }
          out.push([moving.size, resting.size]);
        }
      }
      return out;
    }, raw);
    assert.deepEqual(results, Array(4).fill([5, 1]));
  });
});
