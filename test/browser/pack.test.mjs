import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../../cli/library.mjs';
import { inStaticPage, inHTML } from './fixture.mjs';

function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'posable-html-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  return {
    file: name => join(cwd, name),
    pack: (...args) => execFileSync(process.execPath, [join(ROOT, 'cli/pack.mjs'), ...args], { cwd }),
  };
}

test('standalone exercise page keeps the whole routine offline and treats local labels as text', async t => {
  const { file, pack } = workspace(t);
  const title = 'Amélie & Leon’s <desk> "set" 🍃';
  const id = 'a&b"><img src="missing">';
  const name = "O'Hara </title></script><script>window.got = 1</script><!--";
  writeFileSync(file('text.json'), JSON.stringify({ id, name, amount: 'Once & twice', steps: [name],
    ['__proto__']: { bad: true }, poses: [{ label: 'Rest' }, { neck: [5, 0, 0], label: name }] }));
  pack('bird-dog', 'floor-lying/bird-dog', 'text.json', 'funny-backflip',
    '--out', 'set.html', '--palette', 'sandstone', '--look', 'round', '--title', title);
  await inStaticPage(pathToFileURL(file('set.html')), async page => {
    assert.equal(await page.title(), title);
    assert.equal(await page.locator('img').count(), 0);
    assert.equal(await page.locator('script').count(), 1);
    assert.equal(await page.locator('h2').nth(2).textContent(), name);
    assert.equal(await page.locator('article').nth(2).locator('li').textContent(), name);
    assert.match(await page.locator('.watch').textContent(), /^Watch only/);
    const results = await page.evaluate(() => {
      const players = Array.from(document.querySelectorAll('posable-player'));
      return {
        all: players.every(el => el.palette === 'sandstone' && el.look === 'round' &&
          !el.player.isPlaying() && el.player.getCanvas().width > 0),
        ids: players.map(el => el.move.category + '/' + el.move.id),
        safe: !window.got && !players[2].move.bad,
        mobile: document.documentElement.scrollWidth <= 360,
      };
    });
    assert.deepEqual(results, { all: true, safe: true, mobile: true,
      ids: ['custom/bird-dog', 'floor-lying/bird-dog', 'local/' + id, 'funny/funny-backflip'] });
    await page.locator('nav a').nth(2).click();
    assert.match(page.url(), /#move-3$/);
    const local = page.locator('article').nth(2);
    assert.equal(await local.locator('.fp-pose-tag').textContent(), name);
    await local.getByRole('button', { name: 'Play' }).click();
    assert.equal(await local.locator('posable-player').evaluate(el => el.player.isPlaying()), true);
  }, { reducedMotion: 'reduce', viewport: { width: 360, height: 800 } });
});

test('one packed script is enough to mount a player and select either duplicate ID', async t => {
  const { file, pack } = workspace(t);
  pack('floor-lying/bird-dog', 'bird-dog', '--out', 'poses.js');
  const js = pathToFileURL(file('poses.js')).href;
  await inHTML(`<!doctype html><meta charset="utf-8"><script src="${js}"></script>
    <posable-player move="bird-dog"></posable-player>
    <posable-player move="floor-lying/bird-dog"></posable-player>`, async page => {
    assert.deepEqual(await page.locator('posable-player').evaluateAll(elements => elements.map(
      el => [el.player.getSolved().move.category, el.player.isPlaying()])), [['custom', true], ['floor-lying', true]]);
  });
});
