import test from 'node:test';
import assert from 'node:assert/strict';
import { inStaticPage } from './fixture.mjs';

const visiblePair = page => page.locator('section').first().locator('canvas')
  .evaluateAll(nodes => nodes.map(c => c.toDataURL()));

test('compare both looks on the same clock, pause, reset and follow the exact pose link', async () => {
  await inStaticPage('looks.html', async page => {
    assert.equal(await page.locator('canvas').count(), 16);
    assert.ok(await page.locator('#stills').isDisabled());
    await page.selectOption('#palette', 'sandstone');
    await page.selectOption('#camera', 'side');
    const original = await visiblePair(page);
    await page.click('#highlight');
    const neutral = await visiblePair(page);
    assert.ok(original.every((src, i) => src !== neutral[i]));
    await page.click('#highlight');
    assert.deepEqual(await visiblePair(page), original);
    await page.click('#play');
    await page.waitForFunction(pair => [...document.querySelectorAll('section:first-child canvas')]
      .every((c, i) => c.toDataURL() !== pair[i]), original);
    await page.click('#play');
    const paused = await visiblePair(page);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await visiblePair(page), paused);
    assert.ok(paused.every((src, i) => src !== original[i]));
    await page.click('#stills');
    assert.deepEqual(await visiblePair(page), original);
    await page.locator('.tile').nth(3).click();
    assert.equal(await page.locator('[aria-current=true]').getAttribute('data-id'), 'custom/bird-dog');
    assert.equal(await page.locator('#view').inputValue(), 'side');
    assert.equal(await page.locator('#pal-select').inputValue(), 'sandstone');
    assert.equal(await page.locator('[data-look=round]').getAttribute('aria-pressed'), 'true');
  }, { viewport: { width: 1280, height: 840 }, reducedMotion: 'reduce' });
});

test('phone palettes start with one exercise in each look and link to the right source', async () => {
  await inStaticPage('palettes.html', async page => {
    const count = () => page.locator('canvas').count();
    assert.equal(await count(), 16);
    const pairs = await page.evaluate(() => [...document.querySelectorAll('section')].map(section => {
      const tiles = [...section.querySelectorAll('a')];
      const options = tiles.map(a => new URL(a.href).searchParams);
      return {
        looks: options.map(o => o.get('look')),
        moves: options.map(o => o.get('move')),
        colours: options.map(o => o.get('palette')),
        adjacent: tiles[0].offsetTop === tiles[1].offsetTop && tiles[0].offsetLeft < tiles[1].offsetLeft,
      };
    }));
    assert.equal(new Set(pairs.flatMap(p => p.colours)).size, 8);
    for (const pair of pairs) {
      assert.deepEqual(pair.looks, ['blocky', 'round']);
      assert.deepEqual(pair.moves, ['custom/bird-dog', 'custom/bird-dog']);
      assert.ok(pair.adjacent && pair.colours[0] === pair.colours[1]);
    }
    await page.selectOption('#scheme', 'dark');
    assert.equal(await count(), 6);
    await page.selectOption('#exercise', '');
    assert.equal(await count(), 24);
    await page.selectOption('#scheme', 'defaults');
    assert.equal(await count(), 16);
    await page.selectOption('#exercise', 'custom/tendon-glides');
    assert.equal(await count(), 4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('.tile').last().click();
    assert.equal(await page.locator('[aria-current=true]').getAttribute('data-id'), 'custom/tendon-glides');
    assert.equal(await page.locator('#pal-select').inputValue(), 'sage');
  }, { viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' });
});
