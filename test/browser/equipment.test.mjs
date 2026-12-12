import test from 'node:test';
import assert from 'node:assert/strict';
import { inPlayerPage } from './fixture.mjs';

test('equipment changes pixels at its projected position in both looks, including the hand view', async () => {
  await inPlayerPage(async page => {
    const rows = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const width = 400, height = 300;
      const result = [];
      for (const equipment of Posable.EQUIPMENT) {
        const pose = equipment === 'dumbbells' || equipment === 'dumbbell'
          ? { arm: [-20, 0, 29], elbow: [-59, 0, 0] } : { arm: [-90, 0, 14] };
        const s = Posable.solveMove(Posable.normalizeMove({ equipment, poses: [pose] }));
        // keep the same framing, hand shapes, lighting and skeleton for the control image.
        const control = { ...s, sampleAt: t => ({ ...s.sampleAt(t), props: undefined }) };
        for (const look of ['round', 'blocky']) for (const view of ['full', 'hands']) {
          const options = { look, view, width, height, dpr: 1 };
          const camera = Posable.createCamera({ view, width, height, bounds: Posable.boundsForView(s, view) });
          const render = solved => {
            Posable.renderFrameToCanvas(canvas, solved, options);
            return ctx.getImageData(0, 0, width, height).data;
          };
          const without = render(control), actual = render(s);
          for (const item of s.frames[0].props) {
            const { x, y, scale } = camera.project(item.center);
            const radius = scale * (item.kind === 'dumbbell' ? 0.16 : 0.09);
            let changed = 0;
            for (let py = Math.max(0, Math.floor(y - radius)); py < Math.min(height, y + radius); py++) {
              for (let px = Math.max(0, Math.floor(x - radius)); px < Math.min(width, x + radius); px++) {
                const i = 4 * (py * width + px);
                if (Math.abs(actual[i] - without[i]) + Math.abs(actual[i + 1] - without[i + 1]) > 25) changed++;
              }
            }
            result.push({ look, equipment, view, changed, visible: x > 0 && x < width && y > 0 && y < height });
          }
        }
      }
      return result;
    });
    assert.equal(rows.length, 24);
    for (const row of rows) assert.ok(row.changed >= 8 && row.visible, JSON.stringify(row));
  });
});
