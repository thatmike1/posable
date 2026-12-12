// headless tools share a fresh sandboxed Chromium with networking and sound off.
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

export async function inBrowser(run, contextOptions = {}) {
  const home = mkdtempSync(join(tmpdir(), 'posable-'));
  const executablePath = process.env.POSABLE_CHROME ||
    ['/usr/bin/chromium', '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome'].find(existsSync);
  let browser;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      chromiumSandbox: true,
      args: ['--disable-gpu', '--mute-audio'],
      env: { ...process.env, HOME: home, XDG_CACHE_HOME: home, XDG_CONFIG_HOME: home, TMPDIR: home },
    });
    const context = await browser.newContext({ ...contextOptions, offline: true });
    const errors = [];
    context.on('page', (page) => page.on('pageerror', (err) => errors.push(err)));
    const result = await run(context);
    if (errors.length) throw new AggregateError(errors, errors.map((e) => e.message).join('\n'));
    return result;
  } finally {
    await browser?.close();
    rmSync(home, { force: true, recursive: true });
  }
}
