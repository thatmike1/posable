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
    assert.deepEqual(state.defaults, ['round', 'warm', null, null, null, null]);
    for (const key of ['before', 'during', 'after']) assert.deepEqual(state[key], [true, true, true, 'side']);
    assert.ok(state.gone && state.renewed);
    assert.deepEqual(state.calls.slice(0, 2), [[true, true, 'side'], [true, true, 'side']]);
    assert.deepEqual(state.end, ['round', null]);
  });
});

test('a late move autoplays, controls do not shift on pause, and attributes update the running player', async () => {
  await inPlayerPage(async (page) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const first = await page.evaluate(() => {
      const travel = window.travel = document.querySelector('posable-player');
      const empty = Array.from(travel.querySelectorAll('button,input')).every((b) => b.disabled);
      travel.move = { name: 'Overhead', beat: 1, poses: [{ label: 'Start' }, { label: 'Reach', arm: [-140, 0, 0] }] };
      return { empty, playing: travel.player.isPlaying(), timeline: travel.querySelector('input').offsetLeft };
    });
    assert.ok(first.empty && first.playing);
    await page.waitForFunction(() => travel.player.getTime() > 0.03);
    await page.getByRole('button', { name: 'Pause' }).click();
    assert.equal(await page.locator('input').evaluate((input) => input.offsetLeft), first.timeline);
    await page.getByRole('button', { name: 'Next pose' }).press('Enter');
    assert.equal(await page.evaluate(() => travel.player.getTime()), 1);
    assert.equal(await page.getByRole('img').getAttribute('aria-label'), 'Overhead, Reach');
    await page.getByRole('slider').press('Home');
    assert.equal(await page.evaluate(() => travel.player.getTime()), 0);
    await page.getByRole('button', { name: 'Previous pose' }).press('Space');
    assert.equal(await page.evaluate(() => travel.player.getTime()), 1);
    const changed = await page.evaluate(() => {
      const snapshot = () => travel.player.getCanvas().toDataURL();
      const before = snapshot();
      travel.setAttribute('look', 'blocky');
      const angular = snapshot();
      travel.setAttribute('view', 'side');
      const side = snapshot();
      travel.setAttribute('palette', 'aubergine');
      const dark = snapshot();
      travel.setAttribute('controls', 'false');
      travel.setAttribute('paused', '');
      const paused = !travel.player.isPlaying() && !travel.querySelector('button');
      travel.removeAttribute('paused');
      travel.removeAttribute('controls');
      return { redraws: before !== angular && angular !== side && side !== dark, paused,
        resumed: travel.player.isPlaying() && !!travel.querySelector('button'), fits: document.body.scrollWidth <= innerWidth };
    });
    assert.deepEqual(changed, { redraws: true, paused: true, resumed: true, fits: true });
  }, { body: '<posable-player></posable-player>' });
});

test('the element upgrades pre-script properties and starts on a still with reduced motion', async () => {
  await inPlayerPage(async (page) => {
    assert.deepEqual(await page.evaluate(() => {
      const el = document.getElementById('e');
      return [el.look, el.player.getSolved().move.id, el.player.getTime(), el.player.isPlaying()];
    }), ['round', 'early', 1.2, false]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.getElementById('e').player.isPlaying());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => !document.getElementById('e').player.isPlaying());
    await page.getByRole('button', { name: 'Play' }).click();
    assert.equal(await page.evaluate(() => document.getElementById('e').player.isPlaying()), true);
  }, { reducedMotion: 'reduce', body: `
    <posable-player id="e"></posable-player>
    <script>
      document.getElementById('e').move = {id:'early', poses:[{}, {neck:[10, 0, 0]}]};
      document.getElementById('e').look = 'round';
    </script>` });
});

test('automatic view, resizing a paused canvas at 2x and reusing a solved move survive replacement', async () => {
  await inPlayerPage(async (page) => {
    const state = await page.evaluate(() => {
      const host = document.querySelector('#host');
      const solved = Posable.solveMove(Posable.normalizeMove({ view: 'floor', poses: [{ hips: [-90, 0, 0] }] }));
      const views = [];
      const look = { id: 'check-camera', render(ctx, state) { views.push(state.camera.view); } };
      const a = Posable.mountPlayer(host, { move: solved, autoplay: false, look, view: 'auto' });
      const c = a.getCanvas();
      const before = [c.width, c.height];
      const b = window.b = Posable.mountPlayer(host, { move: solved, autoplay: false, look });
      a.destroy();
      a.play();
      host.style.width = '180px';
      return { before, views, same: b.getSolved() === solved, old: a.isPlaying(), count: host.querySelectorAll('canvas').length };
    });
    assert.deepEqual(state, { before: [480, 360], views: ['floor', 'floor'], same: true, old: false, count: 1 });
    await page.waitForFunction(() => b.getCanvas().width === 360 && b.getCanvas().height === 270);
    assert.ok(await page.evaluate(() => {
      const host = document.querySelector('#host');
      return host.scrollWidth <= 180 && !b.isPlaying();
    }));
    await page.evaluate(() => b.destroy());
    assert.equal(await page.locator('canvas').count(), 0);
  }, { body: '<div id="host" style="width:240px"></div>', contextOptions: { deviceScaleFactor: 2 } });
});

test('one shots replay, negative speed reverses them and a paused move stays paused on replacement', async () => {
  await inPlayerPage(async (page) => {
    await page.evaluate(() => {
      window.once = { loop: false, beat: 0.2, poses: [{}, { arm: [-50, 0, 0] }] };
      window.p = Posable.mountPlayer(document.querySelector('div'), { move: once });
    });
    await page.waitForFunction(() => !p.isPlaying());
    assert.equal(await page.evaluate(() => p.getTime()), 0.2);
    assert.deepEqual(await page.evaluate(() => { p.play(); return [p.getTime(), p.isPlaying()]; }), [0, true]);
    await page.waitForFunction(() => !p.isPlaying());
    await page.evaluate(() => { p.setSpeed(-1); p.play(); });
    await page.waitForFunction(() => !p.isPlaying());
    assert.equal(await page.evaluate(() => p.getTime()), 0);
    assert.deepEqual(await page.evaluate(() => {
      p.pause(); p.setMove(once); return [p.getTime(), p.isPlaying()];
    }), [0.2, false]);
  }, { body: '<div></div>' });
});

test('offscreen players stop scheduling and resume without catching up on hidden time', async () => {
  await inPlayerPage(async (page) => {
    await page.evaluate(() => {
      const host = window.host = document.querySelector('div');
      window.p = Posable.mountPlayer(host, { move: { beat: 5, poses: [{}, { neck: [10, 0, 0] }] } });
    });
    await page.waitForFunction(() => p.getTime() > 0);
    const frozen = await page.evaluate(async () => {
      host.style.display = 'none';
      const next = () => new Promise(requestAnimationFrame);
      await next(); await next(); await next();
      const a = p.getTime();
      await next(); await next(); await next();
      const b = p.getTime();
      host.style.display = '';
      return [a, b];
    });
    assert.equal(frozen[0], frozen[1]);
    await page.waitForFunction((t) => p.getTime() > t, frozen[0]);
  }, { body: '<div style="width:260px"></div>' });
});

test('omitting a look draws Round and clearing a Blocky override restores it', async () => {
  await inPlayerPage(async page => {
    const matches = await page.evaluate(() => {
      const move = { poses: [{ arm: [-90, 0, 0] }] };
      const el = document.createElement('posable-player');
      el.setAttribute('paused', '');
      el.move = move;
      document.body.append(el);
      const host = document.body.appendChild(document.createElement('div'));
      const mounted = Posable.mountPlayer(host, { move, autoplay: false });
      const check = (player, setLook) => {
        const pixels = () => player.getCanvas().toDataURL();
        const initial = pixels();
        setLook('round');
        const round = pixels();
        setLook('blocky');
        const blocky = pixels();
        setLook(null);
        return initial === round && blocky !== round && pixels() === round;
      };
      const result = [
        check(el.player, look => look ? el.setAttribute('look', look) : el.removeAttribute('look')),
        check(mounted, look => mounted.setLook(look ?? 'unknown')),
      ];
      const canvas = document.createElement('canvas');
      const draw = opts => {
        Posable.renderFrameToCanvas(canvas, mounted.getSolved(), { width: 240, height: 180, ...opts });
        return canvas.toDataURL();
      };
      result.push(draw({}) === draw({ look: 'round' }) && draw({}) !== draw({ look: 'blocky' }));
      mounted.destroy();
      el.remove();
      return result;
    });
    assert.deepEqual(matches, [true, true, true]);
  });
});
