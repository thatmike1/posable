import test from 'node:test';
import assert from 'node:assert/strict';
import { inStaticPage } from './fixture.mjs';

test('the offline comparison preserves both players, the timer variants and all 22 pairs', async () => {
  await inStaticPage('before-after.html', async page => {
    const report = await page.evaluate(() => {
      const byId = id => document.getElementById(id);
      const before = window.POSABLE_BEFORE;
      const picker = byId('move');
      const reference = document.createElement('canvas');
      const hash = c => {
        const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let sum = 0;
        for (let i = 0; i < pixels.length; i++) sum = Math.imul(sum, 31) + pixels[i] | 0;
        return sum;
      };
      const mismatches = [];
      const actual = [byId('before'), byId('after')];
      const field = byId('angle');
      const angles = { auto: {}, front: { view: 'front' }, side: { view: 'side' },
        above: { view: 'front', elevOffsetDeg: 62 }, back: { view: 'front', azimuthOffsetDeg: 180 } };
      const ids = [...picker.options].map(option => option.value);
      for (const id of ids) {
        picker.value = id;
        picker.dispatchEvent(new Event('change'));
        const newer = POSABLE_MOVES.moves.find(m => m.id === id);
        const older = before.moves.find(m => m.id === id);
        const pair = [[before.api, older], [Posable, newer]].map(([api, move]) => ({
          api, solved: api.solveMove(api.normalizeMove(move)),
        }));
        const i = pair[1].solved.move.definingPose;
        const tick = byId('scrub').value;
        for (const [angle, options] of Object.entries(angles)) {
          field.value = angle;
          field.dispatchEvent(new Event('change'));
          if (field.value !== angle || tick !== byId('scrub').value) mismatches.push([id, angle, 'state']);
          for (const [j, { api, solved }] of pair.entries()) {
            const c = actual[j];
            api.renderFrameToCanvas(reference, solved, {
              ...options, look: 'round', palette: 'sandstone', dpr: 1,
              time: solved.poseTimes[i].time, width: c.clientWidth, height: c.clientHeight,
            });
            if (hash(c) !== hash(reference)) mismatches.push([id, angle, j]);
          }
        }
        if (!byId('cue').textContent || location.hash !== '#' + id) mismatches.push([id, 'text']);
      }
      return {
        separate: Posable !== before.api && !!customElements.get('posable-player'),
        button: byId('toggle').getAttribute('aria-label'),
        count: new Set(ids).size, mismatches,
        custom: before.moves.filter(m => ['bird-dog', 'glute-bridge'].includes(m.id)).map(m => m.category),
        extras: document.querySelectorAll('#additions button canvas').length,
        links: [...document.querySelectorAll('.summary a')].map(link => {
          const params = new URL(link.href).searchParams;
          const key = params.get('move');
          const move = POSABLE_MOVES.moves.find(m => m.id === key || m.category + '/' + m.id === key);
          return move && (params.get('view') ?? move.equipment);
        }),
        font: [...document.fonts].find(f => f.family === 'Figtree')?.status,
      };
    });
    assert.deepEqual(report, {
      separate: true, button: 'Play', count: 22, mismatches: [],
      custom: ['custom', 'custom'], extras: 6, links: ['dumbbells', 'focus'], font: 'loaded',
    });
  }, { reducedMotion: 'reduce', viewport: { width: 360, height: 800 } });
});

test('one slider synchronizes both sides and the gallery has its own playback', async () => {
  await inStaticPage('before-after.html#couch-figure-four', async page => {
    await page.waitForFunction(() => document.querySelector('#scrub').valueAsNumber > 0);
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    const images = () => page.evaluate(() => [...document.querySelectorAll('.pair canvas')].map(c => c.toDataURL()));
    const scrub = value => page.locator('#scrub').evaluate((e, n) => {
      e.value = n;
      e.dispatchEvent(new Event('input'));
    }, value);
    await scrub(820);
    const later = await images();
    await scrub(245);
    const earlier = await images();
    for (let i = 0; i < 2; i++) assert.ok(later[i] !== earlier[i]);
    await scrub(820);
    assert.ok((await images()).every((v, i) => v === later[i]));
    await page.locator('[data-look="blocky"]').click();
    assert.ok((await images()).every((v, i) => v !== later[i]));
    await page.locator('#theme').click();
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('canvas')].every(c =>
      c.getContext('2d').getImageData(2, 2, 1, 1).data[0] < 100)));
    await page.locator('#speed').click();
    assert.equal(await page.locator('#speed').getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.locator('#move').inputValue(), 'calf-raise');
    await page.locator('#forward').click();
    assert.equal(await page.locator('#move').inputValue(), 'couch-figure-four');
    await scrub(999);
    await page.getByRole('button', { name: 'Play all' }).click();
    await page.waitForFunction(() => document.querySelector('#move').value === 'couch-hip-rotations');
    await page.locator('#playlist').click();
    await page.locator('#toggle').click();
    const extra = page.locator('#additions button');
    await extra.first().click();
    await extra.nth(1).click();
    assert.equal(await extra.first().getAttribute('aria-pressed'), 'false');
    assert.equal(await extra.nth(1).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#toggle').getAttribute('aria-label'), 'Play');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => !document.querySelector('#additions [aria-pressed="true"]'));
  }, { viewport: { width: 960, height: 760 }, deviceScaleFactor: 2 });
});
