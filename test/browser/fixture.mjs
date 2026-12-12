import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../../cli/library.mjs';
import { inBrowser } from '../../cli/browser.mjs';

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
