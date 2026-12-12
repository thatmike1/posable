import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../../cli/library.mjs';
import { inBrowser } from '../../cli/browser.mjs';

export async function inStaticPage(file, testFn, options = {}) {
  const url = new URL(file, pathToFileURL(join(ROOT, 'pages', 'index.html')));
  return inBrowser(async context => {
    const page = await context.newPage();
    const failures = [];
    page.on('request', request => {
      if (!/^(file|data|blob):/.test(request.url())) failures.push(request.url());
    });
    page.on('requestfailed', request => failures.push(request.url()));
    page.on('console', message => {
      if (message.type() === 'error') failures.push(message.text());
    });
    await page.goto(url.href);
    await page.evaluate(() => document.fonts.ready);
    await testFn(page);
    assert.deepEqual(failures, []);
  }, options);
}

export async function inPlayerPage(testFn, { body = '', head = '', reducedMotion, contextOptions } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'posable-element-'));
  const html = join(dir, 'index.html');
  const js = pathToFileURL(join(ROOT, 'dist/posable.js')).href;
  try {
    writeFileSync(html, `<!doctype html><meta charset="utf-8">${head}<body>${body}<script src="${js}"></script>`);
    return await inBrowser(async (context) => {
      const page = await context.newPage();
      if (reducedMotion) await page.emulateMedia({ reducedMotion });
      await page.goto(pathToFileURL(html).href);
      return await testFn(page);
    }, contextOptions);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
