import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { text, buffer } from 'node:stream/consumers';
import { inStaticPage, inHTML } from './fixture.mjs';

const source = readFileSync(new URL('../../dist/posable.js', import.meta.url), 'utf8');
const mobile = { viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' };
async function download(page, selector, name, read = text) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  assert.equal(file.suggestedFilename(), name);
  return read(await file.createReadStream());
}

test('the library can save the exact player, a standalone move, a pose PNG and an embed for a custom page', async () => {
  const { html, snippet } = await inStaticPage('demo.html?move=toe-raise&turn=2', async page => {
    await page.click('[data-look=round]');
    await page.selectOption('#pal-select', 'aubergine');
    await page.selectOption('#view', 'side');
    await page.selectOption('#speed', '0.5');
    await page.locator('#turn').press('ArrowRight');
    await page.click('#export summary');
    const box = page.locator('#snippet');
    await page.waitForFunction(() => document.getElementById('snippet').value);
    const snippet = await box.inputValue();
    assert.match(snippet, /look="round" palette="aubergine" view="side" turn="1" speed="0.5"/);
    assert.ok(snippet.includes('Permission is hereby granted'));
    assert.equal(await download(page, '#save-script', 'posable.js'), source);
    const html = await download(page, '#save-page', 'toe-raise.html');
    assert.ok(html.includes(source));
    assert.ok(!html.includes('chair-neck-nod'));
    const png = await download(page, '#save-pose', 'toe-raise.png', buffer);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), 1600);
    assert.equal(png.readUInt32BE(20), 1200);
    assert.ok(await page.evaluate(async data => {
      const expected = document.createElement('canvas'), shown = document.createElement('canvas');
      const solved = Posable.solveMove(Posable.normalizeMove(POSABLE_MOVES.moves.find(m => m.id === 'toe-raise')));
      Posable.renderFrameToCanvas(expected, solved, {
        width: 1600, height: 1200, dpr: 1, look: 'round', palette: 'aubergine', view: 'side',
        time: solved.poseTimes[solved.move.definingPose].time, azimuthOffsetDeg: 1,
      });
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'image/png' }));
      shown.width = image.width;
      shown.height = image.height;
      shown.getContext('2d').drawImage(image, 0, 0);
      return expected.toDataURL() === shown.toDataURL();
    }, png.toString('base64')));
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }));
    await page.click('#copy');
    await page.waitForFunction(() => document.querySelector('#export-status').textContent.includes('selected'));
    assert.equal(await box.evaluate(e => e.selectionEnd - e.selectionStart), snippet.length);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    await page.reload();
    assert.equal(await page.locator('#turn').inputValue(), '1');
    assert.equal(await page.locator('#speed').inputValue(), '0.5');
    await page.click('#reset');
    await page.reload();
    assert.equal(await page.locator('#turn').inputValue(), '0');
    return { html, snippet };
  }, mobile);
  const inline = '<!doctype html><meta charset="utf-8">' + snippet.replace('<script src="posable.js"></script>', () => '<script>' + source + '</script>');
  for (const contents of [html, inline]) {
    await inHTML(contents, async page => {
      const state = await page.locator('posable-player').evaluate(el => [
        el.move.id, el.look, el.palette, el.view, el.getAttribute('turn'), el.getAttribute('speed'),
        el.player.isPlaying(), el.player.getSolved().move.poses.length, el.player.getCanvas().width > 0,
      ]);
      assert.deepEqual(state, ['toe-raise', 'round', 'aubergine', 'side', '1', '0.5', false, 2, true]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    }, mobile);
  }
});

test('exported local notes, quotes and closing tags are data in both the snippet and offline file', async () => {
  const name = `Mike's "Q&A" &amp; </title></script><img src=x onerror=window.got=true>`;
  const raw = { id: 'my-local', name, poses: [{ label: name }], steps: ['!Watch only. ' + name, name] };
  const pageData = await inStaticPage('demo.html', async page => {
    await page.click('#export summary');
    await page.locator('#file').setInputFiles({
      name: 'local.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)),
    });
    await page.waitForFunction(title => document.querySelector('h1').textContent === title, name);
    const html = await download(page, '#save-page', 'my-local.html');
    await page.selectOption('#pal-select', 'forest');
    const snippet = await page.locator('#snippet').inputValue();
    assert.ok(snippet.includes('palette="forest"'));
    return [html, '<!doctype html><meta charset="utf-8"><script>' + source + '</script>\n' + snippet.slice(snippet.indexOf('\n') + 1)];
  });
  for (const content of pageData) {
    await inHTML(content, async page => {
      assert.equal(await page.locator('img').count(), 0);
      assert.equal(await page.locator('script').count(), 1);
      assert.match(await page.locator('body').textContent(), /Watch only/);
      assert.equal(await page.locator('.fp-pose-tag').textContent(), name);
      assert.ok(await page.evaluate(() => !window.got));
    }, mobile);
  }
});
