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
    const result = await testFn(page);
    assert.deepEqual(failures, []);
    return result;
  }, options);
}

export async function inHTML(content, testFn, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'posable-element-'));
  const html = join(dir, 'index.html');
  try {
    writeFileSync(html, content);
    return await inStaticPage(pathToFileURL(html), testFn, options);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function inPlayerPage(testFn, { body = '', head = '', reducedMotion, contextOptions } = {}) {
  const js = pathToFileURL(join(ROOT, 'dist/posable.js')).href;
  return inHTML(`<!doctype html><meta charset="utf-8">${head}<body>${body}<script src="${js}"></script>`,
    testFn, { reducedMotion, ...contextOptions });
}
