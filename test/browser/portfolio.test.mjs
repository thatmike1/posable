import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../cli/library.mjs';
import { inHTML, inStaticPage } from './fixture.mjs';

const phone = { viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' };
const frame = page => page.locator('canvas').evaluate(canvas => canvas.toDataURL());

function portfolioModule() {
  const dir = mkdtempSync(join(tmpdir(), 'posable-patch-'));
  try {
    const patch = execFileSync(process.execPath, ['cli/portfolio.mjs'], { cwd: ROOT });
    // the new files can be applied on their own, without the portfolio checkout.
    execFileSync('git', ['apply', '--whitespace=error-all', '--include=src/components/windows/posable-*',
      '--include=public/posable-notice.txt', '-'], { cwd: dir, input: patch });
    const text = readFileSync(join(dir, 'public/posable-notice.txt'), 'utf8');
    assert.ok(text.includes(readFileSync(join(ROOT, 'LICENSE'), 'utf8').trimEnd()));
    assert.match(text, /Shlomy Reshef/);
    const script = readFileSync(join(dir, 'src/components/windows/posable-dance.js'));
    assert.ok(script.includes(text.trim()));
    return 'data:text/javascript;base64,' + script.toString('base64');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the offline preview and the isolated portfolio module draw the same pose without host dependencies', async () => {
  const { start, raised, turned, width } = await inStaticPage('portfolio.html', async page => {
    const start = await frame(page);
    const width = await page.locator('canvas').evaluate(el => el.clientWidth);
    const hand = page.locator('.hand').first();
    await hand.press('ArrowUp');
    const raised = await frame(page);
    assert.ok(raised !== start);
    await page.getByRole('slider').press('PageUp');
    const turned = await frame(page);
    assert.ok(turned !== raised);
    assert.equal(await page.getByText('explore posable').getAttribute('href'), 'index.html');
    assert.equal(await page.getByRole('link', { name: 'the source' }).getAttribute('href'), 'https://github.com/thatmike1/posable');
    for (const w of [320, 900, 1280, 2560]) {
      await page.setViewportSize({ width: w, height: 800 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const button = await page.locator('.reset').boundingBox();
      assert.ok(button.x >= 0 && button.x + button.width <= w);
    }
    return { start, raised, turned, width };
  }, phone);

  await inHTML(`<!doctype html><meta charset="utf-8"><div id="host" style="width:${width}px"></div>
    <script type="module">
      import { mount } from "${portfolioModule()}";
      const host = document.querySelector('#host');
      window.detach = mount(host);
      window.attach = () => window.detach = mount(host);
    </script>`, async page => {
    assert.ok(await page.evaluate(() =>
      !window.Posable && !window.POSABLE_MOVES && !customElements.get('posable-player')));
    assert.ok(await frame(page) === start);
    await page.locator('.hand').first().press('ArrowUp');
    assert.ok(await frame(page) === raised);
    await page.getByRole('slider').press('PageUp');
    assert.ok(await frame(page) === turned);
    await page.locator('.play').click();
    await page.waitForFunction(png => document.querySelector('#host').shadowRoot
      .querySelector('canvas').toDataURL() !== png, turned, { timeout: 3000 });
    const stopped = await page.evaluate(async () => {
      const root = document.querySelector('#host').shadowRoot;
      const canvas = root.querySelector('canvas');
      const before = canvas.toDataURL();
      window.detach();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return !root.childElementCount && before === canvas.toDataURL();
    });
    assert.ok(stopped);
    await page.evaluate(() => { window.attach(); });
    assert.ok(await frame(page) === start);
  }, phone);
});
