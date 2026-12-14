import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../../cli/library.mjs';
import { inStaticPage } from './fixture.mjs';

test('the staged site plays offline and links only to local files and the public source', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-site-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const site = join(dir, 'site');
  execFileSync(process.execPath, ['cli/stage-site.mjs', site], { cwd: ROOT });
  for (const file of ['portfolio.html', 'dist/toy.js', 'src', 'dist/esm', 'AUTHORING.md']) {
    assert.ok(!existsSync(join(site, file)), file);
  }
  assert.ok(existsSync(join(site, 'assets/figtree-OFL.txt')));
  assert.equal(readFileSync(join(site, 'LICENSE.txt'), 'utf8'), readFileSync(join(ROOT, 'LICENSE'), 'utf8'));
  const root = pathToFileURL(site + '/');
  const repo = 'https://github.com/thatmike1/posable';
  const guide = repo + '/blob/main/AUTHORING.md';
  for (const name of ['index.html', 'demo.html', 'customize.html', 'docs.html', 'before-after.html', 'looks.html', 'palettes.html']) {
    await inStaticPage(new URL(name, root), async page => {
      await page.locator('canvas').first().waitFor({ state: 'attached', timeout: 5000 });
      const nav = page.locator('nav[aria-label=Main] a');
      assert.deepEqual((await nav.allTextContents()).map(s => s.trim()), ['Exercise library', 'Customize', 'Docs', 'GitHub']);
      assert.equal(await nav.last().getAttribute('href'), repo);
      assert.equal(await page.locator('[data-dance], #dance').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const links = await page.locator('a[href]').evaluateAll(nodes => nodes.map(a => a.href));
      for (const link of links) {
        if (link.startsWith('blob:') || link.startsWith('data:')) continue;
        if (link === repo || link === guide || link === repo + '#player-api') continue;
        assert.ok(link.startsWith(root.href) && existsSync(new URL(link)), link);
      }
      if (name === 'demo.html') {
        assert.ok(links.includes(guide));
        await page.locator('#export summary').click();
      }
      if (name === 'index.html' || name === 'demo.html') {
        assert.equal(await page.getByText('MIT licensed').getAttribute('href'), 'LICENSE.txt');
      }
    }, { viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' });
  }
});
