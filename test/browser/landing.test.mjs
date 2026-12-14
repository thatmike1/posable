import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { buffer, text } from 'node:stream/consumers';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadLibrary } from '../../cli/library.mjs';
import { inHTML, inStaticPage } from './fixture.mjs';

const phone = { viewport: { width: 360, height: 800 }, reducedMotion: 'reduce', deviceScaleFactor: 2 };

test('the offline front page shows six playable thumbnails and a turnable motion study', async () => {
  await inStaticPage('index.html', async page => {
    assert.ok(await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('[id]'), el => el.id);
      return new Set(ids).size === ids.length;
    }));
    assert.equal(await page.textContent('#count'), String(loadLibrary().moves.length));
    const figure = page.locator('#figure');
    const toggle = page.locator('#toggle');
    const slider = page.locator('#scrub');
    assert.equal(await toggle.getAttribute('aria-label'), 'Play');
    assert.equal(await figure.evaluate(c => c.width), 2 * await figure.evaluate(c => c.clientWidth));
    const results = await page.evaluate(() => {
      const tiles = Array.from(document.querySelectorAll('#reel button'));
      return tiles.map(b => {
        b.scrollIntoView({ block: 'center' });
        const thumb = b.querySelector('canvas'), rect = thumb.getBoundingClientRect();
        // a painted canvas hidden under the tile's fill would also pass a pixel-only check.
        const visible = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === thumb;
        b.click();
        const canvas = document.getElementById('figure');
        const selected = document.getElementById('example-move').value;
        const hash = () => {
          const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
          let n = 0;
          for (let i = 3; i < pixels.length; i += 28) n = Math.imul(n, 31) + pixels[i] | 0;
          return n;
        };
        const before = hash();
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        const after = hash();
        return {
          visible, selected, matches: document.querySelector('posable-player').move.move.id === selected,
          active: b.ariaPressed === 'true', changes: !!before && !!after && before !== after,
        };
      });
    });
    assert.equal(new Set(results.map(r => r.selected)).size, 6);
    assert.ok(results.every(r => r.visible && r.matches && r.active && r.changes), JSON.stringify(results));
    await figure.press('Home');
    await toggle.click();
    const start = await slider.inputValue();
    await page.waitForFunction(value => document.querySelector('#scrub').value !== value, start);
    await slider.press('Home');
    assert.equal(await toggle.getAttribute('aria-label'), 'Play');
    assert.equal(await slider.inputValue(), '0');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    assert.equal(await toggle.getAttribute('aria-label'), 'Play');
  }, phone);
});

test('the saved script plays the copied move and angle from a folder with only those two files', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-sampler-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  await inStaticPage('index.html', async page => {
    await page.selectOption('#example-move', 'bird-dog');
    await page.locator('#figure').scrollIntoViewIfNeeded();
    const box = await page.locator('#figure').boundingBox();
    await page.mouse.move(box.x + box.width * .7, box.y + box.height * .5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5, { steps: 4 });
    await page.mouse.up();
    const angle = await page.getAttribute('#figure', 'aria-valuenow');
    assert.ok(Number(angle) > 60 && Number(angle) < 70);
    await page.waitForFunction(a => document.querySelector('posable-player').getAttribute('turn') === a, angle);
    assert.match(await page.getAttribute('#open', 'href'), /custom%2Fbird-dog&turn=/);

    // capture the copy without touching the host clipboard.
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copied = text; } },
    }));
    await page.click('#copy');
    const html = await page.evaluate(() => window.copied);
    assert.equal(html, await page.textContent('#snippet'));
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('a[download]')]);
    assert.equal(download.suggestedFilename(), 'posable-sampler.js');
    const file = join(dir, download.suggestedFilename());
    await download.saveAs(file);
    const script = readFileSync(file, 'utf8');
    assert.ok(script.endsWith(readFileSync(join(ROOT, 'dist/posable.js'), 'utf8')));
    assert.match(script, /third-party notice for the move data/);
    const target = join(dir, 'index.html');
    writeFileSync(target, '<!doctype html><meta charset="utf-8">' + html);
    await page.goto(pathToFileURL(target).href);
    assert.deepEqual(await page.evaluate(() => {
      const el = document.querySelector('posable-player');
      const m = el.player.getSolved().move;
      return [m.id, m.category, el.getAttribute('turn'), el.look, el.player.getCanvas().width > 0, POSABLE_MOVES.moves.length];
    }), ['bird-dog', 'custom', angle, 'round', true, 6]);
  }, phone);
});

test('a clipboard denial selects the snippet and the library link opens the actual exercise', async () => {
  await inStaticPage('index.html', async page => {
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.getByRole('button', { name: 'Seated press' }).click();
    await page.locator('#angle').click();
    await page.click('#copy');
    assert.equal(await page.evaluate(() => window.getSelection().toString()), await page.textContent('#snippet'));
    assert.match(await page.getAttribute('#open', 'href'), /seated-press&turn=90/);
    await page.click('#open');
    await page.waitForLoadState('load');
    assert.equal(await page.inputValue('#turn'), '90');
    assert.equal(await page.textContent('#move-title'), 'Seated dumbbell press');
    await page.getByRole('link', { name: 'Posable home' }).click();
    assert.match(page.url(), /pages\/index\.html$/);
  }, { reducedMotion: 'reduce' });
});

test('the preview, downloads and style comparison follow the selected exercise', async () => {
  const html = await inStaticPage('index.html', async page => {
    await page.selectOption('#example-move', 'seated-press');
    await page.click('#angle');
    await page.selectOption('#speed', '0.5');
    await page.selectOption('#look', 'blocky');
    await page.selectOption('#palette', 'forest');
    const snippet = await page.textContent('#snippet');
    assert.match(snippet, /move="seated-press" turn="90" look="blocky" palette="forest" speed="0.5"/);
    const save = async selector => {
      const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
      return file.createReadStream();
    };
    const png = await buffer(await save('#save-pose'));
    assert.equal(png.readUInt32BE(16), 1600);
    assert.equal(png.readUInt32BE(20), 1200);
    const html = await text(await save('#save-page'));
    await page.getByRole('link', { name: 'Customize' }).click();
    await page.waitForSelector('.tile');
    assert.equal(await page.inputValue('#exercise'), 'strength/seated-press');
    await page.click('#figures');
    await page.click('#palettes');
    await page.locator('.tile').first().click();
    await page.waitForSelector('#move-title:not(:empty)');
    assert.equal(await page.inputValue('#speed'), '0.5');
    assert.equal(await page.inputValue('#turn'), '90');
    assert.equal(await page.textContent('#move-title'), 'Seated dumbbell press');
    return html;
  }, phone);
  await inHTML(html, async page => {
    const player = page.locator('posable-player');
    assert.equal(await player.getAttribute('look'), 'blocky');
    assert.equal(await player.getAttribute('palette'), 'forest');
    assert.equal(await player.getAttribute('speed'), '0.5');
    assert.equal(await player.getAttribute('turn'), '90');
    assert.equal(await player.evaluate(el => el.player.getSolved().move.id), 'seated-press');
  }, phone);
});
