import test from 'node:test';
import assert from 'node:assert/strict';
import { inPlayerPage } from './fixture.mjs';

test('drawing directly on an attached canvas preserves its CSS size and scales only its bitmap', async () => {
  await inPlayerPage(async page => {
    const samples = await page.evaluate(() => {
      const solved = Posable.solveMove(Posable.normalizeMove({ poses: [{}, { neck: [10, 0, 0] }] }));
      const host = document.createElement('section');
      document.body.append(host);
      const samples = [];
      function draw(css, options = {}) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 40;
        c.style.cssText = css;
        host.replaceChildren(c);
        const sizes = [];
        for (const w of [64, 64, 96, 64]) {
          host.style.cssText = 'height:40px;width:' + w + 'px';
          Posable.renderFrameToCanvas(c, solved, options);
          sizes.push([c.clientWidth, c.clientHeight, c.width, c.height]);
          if (c.width > 240 || c.height > 240) break;
        }
        samples.push(sizes);
      }
      draw('');
      draw('', { dpr: 1.25 });
      draw('width:100%;height:auto');
      draw('width:100%;height:100%');
      draw('width:100%;height:100%;padding:4px;box-sizing:border-box');
      draw('width:100%;height:100%;padding:4px');
      draw('padding:4px');
      draw('height:100%');
      return samples;
    });
    const still = (...dims) => Array(4).fill(dims);
    const fluid = (small, big) => [small, small, big, small];
    assert.deepEqual(samples, [
      still(64, 40, 128, 80),
      still(64, 40, 80, 50),
      fluid([64, 40, 128, 80], [96, 60, 192, 120]),
      fluid([64, 40, 128, 80], [96, 40, 192, 80]),
      fluid([64, 40, 112, 64], [96, 40, 176, 64]),
      fluid([72, 48, 128, 80], [104, 48, 192, 80]),
      still(72, 48, 128, 80),
      still(64, 40, 128, 80),
    ]);
  }, { contextOptions: { deviceScaleFactor: 2 } });
});
