import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inHTML } from './fixture.mjs';

const portable = () => readFileSync(new URL('../../dist/device.html', import.meta.url), 'utf8');
const mobile = { viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce' };

test('the device check runs with no sibling files and keeps the results for both looks', async () => {
  await inHTML(portable(), async page => {
    const state = await page.evaluate(() => ({
      scripts: document.querySelectorAll('script[src]').length,
      ids: POSABLE_MOVES.moves.map(m => m.category + '/' + m.id),
      fits: document.documentElement.scrollWidth <= innerWidth,
      playing: player.isPlaying(),
    }));
    assert.deepEqual(state, { scripts: 0, ids: ['custom/bird-dog'], fits: true, playing: false });
    for (const look of ['round', 'blocky']) {
      await page.selectOption('#look', look);
      await page.click('#run');
      await page.waitForFunction(() => !document.getElementById('run').disabled);
      assert.match(await page.textContent('#status'), /Measured five seconds/);
    }
    for (const look of ['round', 'blocky']) {
      assert.match(await page.textContent('#' + look), /^\d+\.\d fps at [1-9]\d+ × [1-9]\d+ pixels\. 95%/);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }, mobile);
});

test('the device check discards a paused or offscreen measurement', async () => {
  await inHTML(portable(), async page => {
    // pause before the first measurement frame, even when the test runner is busy.
    const started = await page.evaluate(() => {
      document.getElementById('run').click();
      const playing = player.isPlaying() && document.getElementById('run').disabled;
      player.pause();
      return playing;
    });
    assert.equal(started, true);
    await page.waitForFunction(() => !document.getElementById('run').disabled);
    assert.match(await page.textContent('#status'), /Paused/);
    await page.click('#run');
    await page.evaluate(() => { document.getElementById('player').style.transform = 'translateY(-200vh)'; });
    await page.waitForFunction(() => !document.getElementById('run').disabled);
    assert.match(await page.textContent('#status'), /view/);
    assert.doesNotMatch(await page.textContent('#result'), / fps/);
  }, mobile);
});
