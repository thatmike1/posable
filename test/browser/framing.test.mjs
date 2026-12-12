import test from 'node:test';
import assert from 'node:assert/strict';
import { byId, loadLibrary } from '../../cli/library.mjs';
import { inPlayerPage } from './fixture.mjs';

test('full-body silhouettes stay inside a thumbnail and a tall, narrow canvas', async () => {
  const { moves } = loadLibrary();
  const raw = ['clam-shell', 'side-leg-swing', 'side-lying-quad-stretch', 'table-to-downward-dog',
    'chair-leg-pedal', 'floor-soft-knee-forward-fold', 'low-front-kick', 'bird-dog', 'glute-bridge',
    'couch-figure-four', 'neck-side-stretch-hand', 'standing-side-stretch'].map(id => byId(moves, id));
  await inPlayerPage(async page => {
    const clipped = await page.evaluate((data) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const stage = ['axis', 'grid', 'shadow', 'mat', 'matBorder'];
      const palette = Object.fromEntries(Posable.PALETTE_KEYS.map(key =>
        [key, key.startsWith('bg') ? '#ffffff' : stage.includes(key) ? 'transparent' : '#000000']));
      const failures = [];
      for (const move of data) {
        const s = Posable.solveMove(Posable.normalizeMove(move));
        const view = s.move.view === 'upper' ? 'full' : 'auto';
        for (const look of ['blocky', 'round']) {
          for (const [width, height] of [[128, 92], [124, 420]]) {
            for (const { time } of s.poseTimes) {
              Posable.renderFrameToCanvas(canvas, s, { width, height, dpr: 1, time, look, palette, view });
              const image = ctx.getImageData(0, 0, width, height).data;
              const touches = (x, y) => image[(y * width + x) * 4] < 145;
              const horizontal = (x) => touches(x, 0) || touches(x, height - 1);
              const vertical = (y) => touches(0, y) || touches(width - 1, y);
              for (let i = 0; i < Math.max(width, height); i++) {
                if ((i < width && horizontal(i)) || (i < height && vertical(i))) {
                  failures.push([move.id, look, time, width, height]);
                  break;
                }
              }
            }
          }
        }
      }
      return failures;
    }, raw);
    assert.deepEqual(clipped, []);
  });
});

test('a close-up keeps the authored camera direction and stays still as the highlights change', async () => {
  const { moves } = loadLibrary();
  const raw = ['standing-pelvic-tilt', 'couch-figure-four', 'chair-neck-nod'].map(id => byId(moves, id));
  await inPlayerPage(async page => {
    const samples = await page.evaluate(moves => {
      const canvas = document.createElement('canvas');
      let camera;
      const look = { id: 'probe', render: (_, state) => { camera = state.camera; } };
      return moves.map(raw => {
        const s = Posable.solveMove(Posable.normalizeMove(raw));
        const get = (view, time) => {
          Posable.renderFrameToCanvas(canvas, s, { width: 320, height: 210, dpr: 1, look, time, view, azimuthOffsetDeg: 8 });
          return { pos: camera.pos, direction: camera.forward, scale: camera.project(camera.target).scale };
        };
        return { full: get('auto', 0), close: s.poseTimes.map(({ time }) => get('focus', time)) };
      });
    }, raw);
    for (const { full, close } of samples) {
      for (const shot of close) {
        assert.deepEqual(shot, close[0]);
        assert.deepEqual(shot.direction, full.direction);
      }
    }
    assert.ok(samples[0].close[0].scale > samples[0].full.scale * 2.3);
  });
});
