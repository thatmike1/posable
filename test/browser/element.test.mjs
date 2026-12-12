import test from 'node:test';
import assert from 'node:assert/strict';
import { inPlayerPage } from './fixture.mjs';

test('player properties read back before mounting, after setting and after reconnecting', async () => {
  await inPlayerPage(async (page) => {
    const state = await page.evaluate(() => {
      const el = document.createElement('posable-player');
      el.setAttribute('paused', '');
      el.setAttribute('palette', 'warm');
      const defaults = [el.look, el.palette, el.face, el.view, el.player, el.move];
      const calls = [];
      const palette = { base: 'sandstone', head: '#cabbbe' };
      const face = () => {};
      const look = { id: 'custom', render(ctx, state) {
        calls.push([state.palette === palette, state.face === face, state.camera.view]);
      } };
      el.move = { poses: [{}, { neck: [10, 0, 0] }] };
      el.look = look;
      el.palette = palette;
      el.face = face;
      el.view = 'side';
      const reads = () => [el.look === look, el.palette === palette, el.face === face, el.view];
      const before = reads();
      document.body.append(el);
      const during = reads();
      const first = el.player;
      el.remove();
      const gone = el.player === null;
      document.body.append(el);
      const after = reads();
      const renewed = el.player !== first && el.player.getSolved().move.poses.length === 2;
      el.face = null;
      el.look = 'round';
      return { defaults, before, during, gone, renewed, after, calls, end: [el.look, el.face] };
    });
    assert.deepEqual(state.defaults, ['blocky', 'warm', null, null, null, null]);
    for (const key of ['before', 'during', 'after']) assert.deepEqual(state[key], [true, true, true, 'side']);
    assert.ok(state.gone && state.renewed);
    assert.deepEqual(state.calls.slice(0, 2), [[true, true, 'side'], [true, true, 'side']]);
    assert.deepEqual(state.end, ['round', null]);
  });
});
