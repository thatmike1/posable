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

test('a sideways or diagonal trunk orients the mat even when the arms span a wider axis', async () => {
  const { moves } = loadLibrary();
  const raw = ['open-book', 'floor-straddle-side-reach'].map(id => byId(moves, id));
  await inPlayerPage(async page => {
    const samples = await page.evaluate(([book, straddle]) => {
      const canvas = document.createElement('canvas'), cases = [];
      const diagonal = { view: 'floor', poses: [{ hips: [90, 0, 45], arm: [0, 0, 12] }] };
      for (const [move, dx, dz] of [[book, 1, 0], [straddle, 1, 0], [diagonal, -Math.SQRT1_2, Math.SQRT1_2]]) {
        const s = Posable.solveMove(Posable.normalizeMove(move));
        for (const style of ['round', 'blocky']) {
          const look = {
            id: 'measure-mat',
            render(ctx, state) {
              const [x, , z] = state.worldBounds.center;
              const inside = (a, b) => {
                const p = state.camera.project([x + a * 0.82, 0, z + b * 0.82]);
                return ctx.isPointInPath(p.x, p.y);
              };
              const fill = ctx.fill;
              ctx.fill = function (...args) {
                if (ctx.fillStyle === '#ff0000') cases.push([inside(dx, dz), inside(-dz, dx)]);
                fill.apply(ctx, args);
              };
              try {
                Posable.getLook(style).render(ctx, state);
              } finally {
                ctx.fill = fill;
              }
            },
          };
          for (const { time } of s.poseTimes) {
            Posable.renderFrameToCanvas(canvas, s, {
              width: 380, height: 300, dpr: 1, view: 'overhead', palette: { mat: '#ff0000' }, time, look,
            });
          }
        }
      }
      return cases;
    }, raw);
    assert.equal(samples.length, 2 * (raw[0].poses.length + raw[1].poses.length + 1));
    for (const axes of samples) assert.deepEqual(axes, [true, false]);
  });
});

test('the wall is visible from either side without hiding the figure', async () => {
  await inPlayerPage(async page => {
    const samples = await page.evaluate(() => {
      const wall = Posable.solveMove(Posable.normalizeMove({
        support: 'wall', contacts: ['footL', 'footR', 'supportHandL', 'supportHandR'],
        poses: [{ arm: [-66, 0, 0], elbow: [-43, 0, 0] }],
      }));
      const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
      const results = [];
      for (const look of ['round', 'blocky']) for (const azimuthOffsetDeg of [0, 38, 180]) {
        const pixels = (chair, torso) => {
          Posable.renderFrameToCanvas(canvas, wall, {
            look, view: 'front', azimuthOffsetDeg, width: 360, height: 320, dpr: 1, palette: { chair, torso },
          });
          return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        };
        const before = pixels('#ff0000', '#0000ff');
        const panel = pixels('#00ff00', '#0000ff');
        const body = pixels('#ff0000', '#00ff00');
        let wallPixels = 0, shirtPixels = 0;
        for (let i = 0; i < before.length; i += 4) {
          if (panel[i + 1] > before[i + 1] + 20) wallPixels++;
          if (body[i + 1] > before[i + 1] + 70) shirtPixels++;
        }
        results.push({ look, azimuthOffsetDeg, wallPixels, shirtPixels });
      }
      return results;
    });
    for (const sample of samples) {
      assert.ok(sample.wallPixels > 2000, JSON.stringify(sample));
      assert.ok(sample.shirtPixels > 1000, JSON.stringify(sample));
    }
  });
});

test('the floor covers both ends of a travelling move with a bounded number of strokes', async () => {
  const wheel = byId(loadLibrary().moves, 'funny-cartwheel');
  await inPlayerPage(async page => {
    const results = await page.evaluate(wheel => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createLinearGradient.bind(ctx);
      const shade = ctx.createRadialGradient.bind(ctx);
      const path = x => ({ contacts: [], poses: [{}, { pos: [x, 0, 0] }] });
      return [path(0), wheel, path(200)].map(raw => {
        const motion = Posable.solveMove(Posable.normalizeMove(raw));
        const lines = [];
        let ground = true;
        ctx.createLinearGradient = (...args) => {
          if (ground) lines.push(args);
          return gradient(...args);
        };
        ctx.createRadialGradient = (...args) => {
          ground = false;
          return shade(...args);
        };
        let xs;
        const look = {
          id: 'grid-size',
          render(context, state) {
            const { camera, worldBounds } = state;
            xs = [worldBounds.min[0], worldBounds.max[0]].map(x => camera.project([x, 0, worldBounds.center[2]]).x);
            Posable.getLook('round').render(context, state);
          },
        };
        Posable.renderFrameToCanvas(canvas, motion, { look, width: 400, height: 300, dpr: 1, view: 'front' });
        lines.shift(); // skip the canvas background
        return { count: lines.length, spans: lines.some(([x1, , x2]) => x1 < xs[0] && x2 > xs[1]) };
      });
    }, wheel);
    assert.equal(results[0].count, 14);
    assert.ok(results[1].count > results[0].count);
    for (const { count, spans } of results) assert.ok(spans && count <= 46);
  });
});

test('a redraw at fractional scale leaves no trace of the previous palette on the edges', async () => {
  const raw = byId(loadLibrary().moves, 'custom/bird-dog');
  await inPlayerPage(async page => {
    const samples = await page.evaluate(move => {
      const solved = Posable.solveMove(Posable.normalizeMove(move));
      const out = [];
      for (const look of ['round', 'blocky']) for (const dpr of [1.25, 1.5]) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        function draw(palette) {
          Posable.renderFrameToCanvas(canvas, solved, { look, width: 255, height: 179, dpr, palette });
        }
        draw('sandstone');
        const first = canvas.toDataURL();
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const opaque = pixels.every((v, i) => i % 4 !== 3 || v === 255);
        draw('aubergine');
        draw('sandstone');
        out.push({ look, dpr, opaque, same: first === canvas.toDataURL() });
      }
      return out;
    }, raw);
    for (const sample of samples) assert.ok(sample.opaque && sample.same, JSON.stringify(sample));
  });
});
