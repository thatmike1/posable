import test from 'node:test';
import assert from 'node:assert/strict';
import { byId, loadLibrary } from '../../cli/library.mjs';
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

test('the drawn back visibly rounds and arches in profile in both looks', async () => {
  const catCow = byId(loadLibrary().moves, 'cat-cow');
  await inPlayerPage(async page => {
    const rows = await page.evaluate(raw => {
      const s = Posable.solveMove(Posable.normalizeMove(raw));
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const w = 620, h = 400;
      function profile(style, pose) {
        let p, q;
        const look = {
          id: 'profile',
          render(c, state) {
            p = state.camera.project(state.fk.worldPos.spine);
            q = state.camera.project(state.fk.worldPos.neck);
            Posable.getLook(style).render(c, state);
          },
        };
        Posable.renderFrameToCanvas(canvas, s, {
          width: w, height: h, dpr: 1, look, time: s.poseTimes[pose].time,
          view: 'side', azimuthOffsetDeg: 8, elevOffsetDeg: -9,
          palette: { bgTop: '#ffffff', bgBottom: '#ffffff', torso: '#222222', outline: '#000000' },
        });
        // distance from the middle of the straight spine axis to the first
        // ink above it, in world metres. the camera may fit at any scale.
        const x = Math.round(p.x + (q.x - p.x) * 0.44);
        const y = p.y + (q.y - p.y) * 0.44;
        const column = ctx.getImageData(x, 0, 1, h).data;
        for (let i = 0; i < y; i++) if (column[i * 4] < 100) return (y - i) / p.scale;
        throw Error('missing torso');
      }
      return ['blocky', 'round'].map(style => [style, profile(style, 0), profile(style, 1)]);
    }, catCow);
    for (const [style, round, arch] of rows) {
      assert.ok(round - arch > 0.045, style + ' profile ' + [round, arch]);
    }
  });
});

test('a detailed fist takes the same side and focus colours as its forearm when the camera turns', async () => {
  await inPlayerPage(async page => {
    const rows = await page.evaluate(() => {
      const canvas = document.createElement('canvas'), width = 660, height = 560;
      const c = canvas.getContext('2d', { willReadFrequently: true });
      const result = [];
      const palette = { nearLower: '#f22b24', farLower: '#27bd58', accentNearLower: '#2644e2', accentFarLower: '#ed25bc' };
      const sample = point => {
        const image = c.getImageData(Math.round(point.x) - 2, Math.round(point.y) - 2, 5, 5).data;
        const colour = [0, 0, 0];
        for (let i = 0; i < image.length; i += 4) {
          for (let ch = 0; ch < 3; ch++) colour[ch] += image[i + ch];
        }
        // compare hue independently of lighting and dark edges.
        return colour.map(value => Math.round(100 * value / Math.max(...colour)));
      };
      for (const style of ['round', 'blocky']) for (const angle of [-38, 38]) for (const focus of [[], ['arms']]) {
        const raw = { camera: { azimDeg: angle, elevDeg: 8 }, focus, poses: [{ arm: [0, 0, 35], fingers: 'fist' }] };
        const solved = Posable.solveMove(Posable.normalizeMove(raw));
        const look = {
          id: 'check',
          render(ctx, state) {
            Posable.getLook(style).render(ctx, state);
            const { fk, camera } = state;
            for (const side of ['L', 'R']) {
              const wrist = fk.worldPos['hand' + side], elbow = fk.worldPos['elbow' + side];
              const down = fk.worldRot['hand' + side];
              const palm = wrist.map((v, i) => v - 0.045 * down[i * 3 + 1]);
              const arm = wrist.map((v, i) => (v + elbow[i]) / 2);
              result.push({ style, side, angle, focus, palm: sample(camera.project(palm)), arm: sample(camera.project(arm)) });
            }
          },
        };
        Posable.renderFrameToCanvas(canvas, solved, { look, width, height, dpr: 1, palette });
      }
      return result;
    });
    assert.equal(rows.length, 16);
    for (const r of rows) assert.ok(Math.max(...r.arm.map((v, i) => Math.abs(v - r.palm[i]))) < 25, JSON.stringify(r));
  });
});

test('the plain front plane of the blocky head stays lighter than its side through either turn', async () => {
  const turn = byId(loadLibrary().moves, 'neck-rotation');
  await inPlayerPage(async page => {
    const samples = await page.evaluate(raw => {
      const solved = Posable.solveMove(Posable.normalizeMove(raw));
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const value = (x, y) => {
        const [r, g, b] = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
        return (r + g + b) / 3;
      };
      const rows = [];
      for (const width of [128, 360]) {
        for (const palette of Object.keys(Posable.PALETTES)) {
          for (const [pose, direction] of [[1, -1], [3, 1]]) {
            let marker, radius;
            Posable.renderFrameToCanvas(canvas, solved, {
              width, height: width * 0.75, dpr: 1, look: 'blocky', palette,
              time: solved.poseTimes[pose].time,
              // measure the projection of the blank face without marking the canvas.
              face(c, { onFace, headR }) {
                marker = onFace(0, 0);
                radius = headR;
              },
            });
            const { x, y } = marker;
            const contrast = value(x, y) - value(x + direction * radius * 0.78, y);
            rows.push({ width, palette, pose, contrast });
          }
        }
      }
      return rows;
    }, turn);
    assert.ok(samples.length >= 32);
    for (const row of samples) assert.ok(row.contrast > 14, JSON.stringify(row));
  });
});

test('hip and shoulder coverage changes gradually through playback and a turn', async () => {
  const { moves } = loadLibrary();
  const ids = ['funny-dramatic-faint', 'reverse-warrior-gentle', 'skater-step-no-hop'];
  await inPlayerPage(async page => {
    const rows = await page.evaluate(raw => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      // measure visible limb coverage inside a moving joint, independently
      // of the ordering algorithm, lighting and choice of near/far colours.
      const palette = { torso: '#ff0000', pelvis: '#ff0000', nearSide: '#00ff00',
        farSide: '#00ff00', accentNear: '#00ff00', accentFar: '#00ff00' };
      const rows = [];
      const standing = { poses: [{ leg: [0, 0, 9], arm: [0, 0, 23] }] };
      for (const style of ['round', 'blocky']) {
        for (const [move, bone, times] of [
          [raw[0], 'legR', [2.04, 2.1, 2.16, 2.26]],
          [raw[1], 'armR', [0.39, 0.43, 0.98, 1.02]],
          [raw[2], 'legR', [0.2, 0.23, 0.27]],
          [standing, 'armL'], [standing, 'legL'],
        ]) {
          let joint;
          const solved = Posable.solveMove(Posable.normalizeMove(move));
          const look = {
            id: 'probe',
            render(c, state) {
              joint = state.camera.project(state.fk.worldPos[bone]);
              Posable.getLook(style).render(c, state);
            },
          };
          const samples = times ?? Array.from({ length: 86 }, (_, i) => i - 40);
          const coverage = samples.map(value => {
            const options = times ? { time: value } : { view: 'front', azimuthOffsetDeg: value };
            Posable.renderFrameToCanvas(canvas, solved, { look, width: 510, height: 480, dpr: 1, palette, ...options });
            const { x, y, scale } = joint;
            const r = Math.round(scale * (bone.startsWith('arm') ? 0.042 : 0.06));
            const pixels = ctx.getImageData(Math.round(x) - r, Math.round(y) - r, 2 * r, 2 * r).data;
            let green = 0;
            for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 1] > pixels[i] * 2) green++;
            return green / (4 * r * r);
          });
          rows.push({ style, id: move.id ?? bone, turn: !times, coverage });
        }
      }
      return rows;
    }, ids.map(id => byId(moves, id)));
    for (const { style, id, turn, coverage } of rows) {
      const label = style + ' ' + id;
      const changes = coverage.slice(1).map((value, i) => value - coverage[i]);
      assert.ok(changes.every(d => Math.abs(d) < 0.2), label + ' abrupt coverage change');
      if (turn) {
        assert.ok(coverage[0] < 0.35 && coverage.at(-1) > 0.85, label + ' far to near');
        assert.equal(changes.filter((_, i) => coverage[i] < 0.7 && coverage[i + 1] >= 0.7).length, 1, label);
      }
    }
  });
});
