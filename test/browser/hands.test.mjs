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

test('ordinary hands have a thumb on the same side as the detailed palm in both looks', async () => {
  await inPlayerPage(async page => {
    const samples = await page.evaluate(() => {
      const solved = Posable.solveMove(Posable.normalizeMove({
        view: 'front', camera: { azimDeg: 0, elevDeg: 0 },
        poses: [{ arm: [-48, 0, 0], elbow: [-132, 0, 0], 'arm.pos': [0.066, 0, 0] }],
      }));
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const result = [];
      for (const style of ['blocky', 'round']) {
        let project;
        const look = {
          id: 'raised-palms',
          render(c, state) {
            project = state.camera.project;
            Posable.getLook(style).render(c, state);
          },
        };
        Posable.renderFrameToCanvas(canvas, solved, {
          width: 640, height: 900, look, dpr: 1,
          palette: { bgTop: '#ffffff', bgBottom: '#ffffff', nearLower: '#222222', farLower: '#222222' },
        });
        const w = solved.frames[0].fk.worldPos;
        for (const [p, sign] of [[w.handR, 1], [w.handL, -1]]) {
          const pixel = offset => {
            const { x, y } = project([p[0] + offset * sign, p[1] + 0.075, p[2]]);
            return ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data[0];
          };
          result.push([style, pixel(0.06), pixel(-0.06)]);
        }
      }
      return result;
    });
    for (const [look, inside, outside] of samples) {
      assert.ok(inside < 90 && outside > 245, look + ' thumb ' + [inside, outside]);
    }
  });
});

test('either detailed palm can cover the other one when it is nearer the camera', async () => {
  await inPlayerPage(async page => {
    const samples = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const width = 720, height = 560;
      const palette = {
        nearLower: '#009900', farLower: '#009900',
        accentNearLower: '#ff0000', accentFarLower: '#ff0000',
      };
      const colours = [];
      for (const view of ['hands', 'upper']) for (const look of ['round', 'blocky']) {
        for (const near of ['L', 'R']) {
          const offset = near === 'L' ? 0.03 : -0.03;
          // two straight arms converge on the midline, one shoulder further forward.
          const pose = {
            arm: [-90, 0, -22.31], elbow: [0, 0, 0], hand: [-90, 0, 0], fingers: 'open',
            'armL.pos': [0, 0, 0.032 + offset], 'armR.pos': [0, 0, 0.032 - offset],
          };
          const angles = { azimDeg: 0, elevDeg: 0 };
          const solved = Posable.solveMove(Posable.normalizeMove({ view, camera: angles, focus: ['handL'], poses: [pose] }));
          const camera = Posable.createCamera({ view, width, height, angles, bounds: Posable.boundsForView(solved, view) });
          Posable.renderFrameToCanvas(canvas, solved, { width, height, dpr: 1, look, palette });
          const [x, y, z] = solved.frames[0].fk.worldPos['hand' + near];
          const p = camera.project([x, y + 0.045, z]);
          const red = ctx.getImageData(Math.round(p.x), Math.round(p.y), 1, 1).data[0];
          const far = solved.frames[0].fk.worldPos[near === 'L' ? 'handR' : 'handL'];
          colours.push({ view, look, near, red, gap: Math.hypot(x - far[0], y - far[1]), depth: z - far[2] });
        }
      }
      return colours;
    });
    for (const sample of samples) {
      assert.ok(sample.gap < 0.001 && sample.depth > 0.05, JSON.stringify(sample));
      assert.equal(sample.red > 32, sample.near === 'L', JSON.stringify(sample));
    }
  });
});

test('hand close-ups fade the elbow, keep the wrist solid and survive a change of angle', async () => {
  const raw = byId(loadLibrary().moves, 'forearm-rotation');
  await inPlayerPage(async page => {
    const samples = await page.evaluate((move) => {
      const solved = Posable.solveMove(Posable.normalizeMove(move));
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const palette = { bgTop: '#ffffff', bgBottom: '#ffffff', nearLower: '#222222' };
      const out = [];
      for (const style of ['round', 'blocky']) for (const dpr of [1, 1.25, 2]) {
        let elbow, wrist;
        const look = {
          id: 'close-up',
          render(c, state) {
            elbow = state.camera.project(state.fk.worldPos.elbowL);
            wrist = state.camera.project(state.fk.worldPos.handL);
            Posable.getLook(style).render(c, state);
          },
        };
        const options = { width: 215, height: 325, dpr, palette, look };
        Posable.renderFrameToCanvas(canvas, solved, options);
        const first = canvas.toDataURL();
        const sample = t => {
          const x = Math.round(dpr * (elbow.x + t * (wrist.x - elbow.x)));
          const y = Math.round(dpr * (elbow.y + t * (wrist.y - elbow.y)));
          return ctx.getImageData(x, y, 1, 1).data[0];
        };
        const ramp = [sample(0.08), sample(0.4), sample(0.82)];
        Posable.renderFrameToCanvas(canvas, solved, {
          ...options, azimuthOffsetDeg: 68, time: solved.duration / 2,
        });
        Posable.renderFrameToCanvas(canvas, solved, options);
        out.push({ style, dpr, ramp, same: canvas.toDataURL() === first });
      }
      return out;
    }, raw);
    for (const sample of samples) {
      const [edge, middle, wrist] = sample.ramp;
      assert.ok(edge > 245 && middle > 90 && middle < 210 && wrist < 60, JSON.stringify(sample));
      assert.ok(sample.same, JSON.stringify(sample));
    }
  });
});

test('a close-up after resizing looks the same as a fresh draw', async () => {
  const raw = byId(loadLibrary().moves, 'tendon-glides');
  await inPlayerPage(async page => {
    const matches = await page.evaluate(move => {
      const solved = Posable.solveMove(Posable.normalizeMove(move));
      return ['round', 'blocky'].map(look => {
        const canvas = document.createElement('canvas');
        const options = { look, width: 255, height: 179, dpr: 1.25, palette: 'sandstone' };
        Posable.renderFrameToCanvas(canvas, solved, options);
        const first = canvas.toDataURL();
        Posable.renderFrameToCanvas(canvas, solved, { look, width: 440, height: 720, dpr: 2 });
        Posable.renderFrameToCanvas(canvas, solved, options);
        return first === canvas.toDataURL();
      });
    }, raw);
    assert.deepEqual(matches, [true, true]);
  });
});
