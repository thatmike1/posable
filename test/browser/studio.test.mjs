import test from 'node:test';
import assert from 'node:assert/strict';
import { byId, loadLibrary } from '../../cli/library.mjs';
import { inPlayerPage } from './fixture.mjs';

test('the mat stays put during a bridge and a lifted heel casts less shadow than the toe', async () => {
  const { moves } = loadLibrary();
  const raw = ['glute-bridge', 'calf-raise'].map(id => byId(moves, id));
  await inPlayerPage(async page => {
    const results = await page.evaluate(([bridge, raise]) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const rect = ctx.fillRect.bind(ctx);
      const width = 392, height = 300;
      const solve = m => Posable.solveMove(Posable.normalizeMove(m));
      const lift = solve(bridge), roll = solve(raise);
      return ['blocky', 'round'].map(look => {
        function draw(motion, index) {
          let mat;
          const shadows = [];
          // capture the background just before the first projected shadow.
          ctx.fillRect = (...args) => {
            if (args[0] === -1 && args[1] === -1) {
              mat ??= ctx.getImageData(0, 0, width, height).data;
              shadows.push(ctx.globalAlpha);
            }
            rect(...args);
          };
          const { fk } = Posable.renderFrameToCanvas(canvas, motion, {
            look, width, height, dpr: 1, palette: { mat: '#ff0000' }, time: motion.poseTimes[index].time,
          });
          return { mat, shadows, hips: fk.worldPos.hips[1] };
        }
        const down = draw(lift, 0), up = draw(lift, 1);
        let red = 0;
        for (let i = 0; i < down.mat.length; i += 4) {
          if (down.mat[i] === 255 && !down.mat[i + 1] && !down.mat[i + 2]) red++;
        }
        return {
          red, fixed: down.mat.every((v, i) => up.mat[i] === v), stride: up.hips - down.hips,
          flat: draw(roll, 0).shadows, raised: draw(roll, 1).shadows,
        };
      });
    }, raw);
    for (const { red, fixed, stride, flat, raised } of results) {
      assert.ok(red > 2000 && stride > 0.1);
      assert.ok(fixed);
      for (const i of [0, 2]) {
        assert.ok(flat[i] > 0.98 && flat[i + 1] > 0.98);
        assert.ok(raised[i] < raised[i + 1] - 0.1);
      }
    }
  });
});
