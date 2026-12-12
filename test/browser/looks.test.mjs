import test from 'node:test';
import assert from 'node:assert/strict';
import { inPlayerPage } from './fixture.mjs';

test('faces are optional, follow the head and stay clipped in either look', async () => {
  await inPlayerPage(async page => {
    const rows = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const width = 300, height = 220;
      const solved = Posable.solveMove(Posable.normalizeMove({ view: 'head', poses: [{}] }));
      const eyes = [];
      Posable.registerFace('test', (c, { onFace, headR, alpha }) => {
        eyes.push([onFace(0, 0).x, headR, alpha]);
        c.fillStyle = '#00ff00';
        c.fillRect(0, 0, width, height);
      });
      return ['blocky', 'round'].map(look => {
        eyes.length = 0;
        function draw(face, azimuthOffsetDeg = 0) {
          Posable.renderFrameToCanvas(canvas, solved, { look, width, height, dpr: 1, face, azimuthOffsetDeg });
          return ctx.getImageData(0, 0, width, height).data;
        }
        const same = (a, b) => a.every((v, i) => v === b[i]);
        const start = draw(), blank = draw('none'), smile = draw('smiley');
        const green = draw('test');
        const hidden = same(draw('none', 180), draw('test', 180));
        const repeat = same(draw(), start);
        let count = 0;
        for (let i = 0; i < green.length; i += 4) {
          if (green[i] === 0 && green[i + 1] === 255 && green[i + 2] === 0) count++;
        }
        return {
          look, startMatches: same(start, look === 'round' ? smile : blank),
          distinct: !same(smile, blank), hidden, repeat, count, eyes: [...eyes],
        };
      });
    });
    for (const { look, startMatches, distinct, hidden, repeat, count, eyes } of rows) {
      assert.ok(startMatches && distinct && hidden && repeat, look);
      assert.equal(eyes.length, 1, look);
      const [x, r, alpha] = eyes[0];
      assert.ok(x > 0 && x < 300 && r > 20 && alpha === 1);
      assert.ok(count > 2 * r * r && count < 4.2 * r * r, look + ' face should stay on its head');
    }
  });
});
