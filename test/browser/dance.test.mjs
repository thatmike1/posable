import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inStaticPage } from './fixture.mjs';

const phone = { viewport: { width: 360, height: 800 }, reducedMotion: 'reduce', hasTouch: true };
const afterFrames = (page, n = 4) => page.evaluate(count => new Promise(resolve => {
  const tick = () => --count === 0 ? resolve() : requestAnimationFrame(tick);
  requestAnimationFrame(tick);
}), n);
const pixels = stage => stage.locator('canvas').evaluate(canvas => canvas.toDataURL());
const centre = async button => {
  const { x, y, width, height } = await button.boundingBox();
  assert.ok(width >= 44 && height >= 44);
  return [x + width / 2, y + height / 2];
};

test('a drag follows the pointer, keeps the other arm still and does not end in a tap', async () => {
  await inStaticPage('index.html#dance', async page => {
    const stage = page.locator('[data-dance]');
    const left = stage.getByRole('button', { name: 'Move the hand on your left' });
    const right = stage.getByRole('button', { name: 'Move the hand on your right' });
    const r = await centre(right), [x, y] = await centre(left);
    assert.ok(x < r[0]);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 9, y - 32, { steps: 4 });
    await page.mouse.up();
    const [u, v] = await centre(left);
    assert.ok(Math.hypot(x - 9 - u, y - 32 - v) < 1.5);
    assert.deepEqual(await centre(right), r);
    await left.tap();
    assert.ok(Math.abs((await centre(left))[1] - v) > 10);
    await left.press('Home');
    assert.deepEqual(await centre(left), [x, y]);
    await right.press('ArrowDown');
    assert.ok((await centre(right))[1] > r[1]);
    await right.press('Enter');
    assert.ok((await centre(right))[1] > r[1] + 15);
    await stage.locator('.reset').tap();
    assert.deepEqual(await centre(right), r);
    assert.deepEqual(await centre(left), [x, y]);
  }, phone);
});

test('the dance waits for a press, pauses offscreen and respects a live reduced-motion change', async () => {
  await inStaticPage('index.html#dance', async page => {
    const stage = page.locator('[data-dance]');
    const start = await pixels(stage);
    const play = stage.locator('.play'), grip = stage.locator('.hand').first();
    await afterFrames(page);
    assert.equal(await pixels(stage) === start, true);
    await stage.locator('.shuffle').tap();
    const shuffled = await pixels(stage);
    assert.ok(shuffled !== start);
    const width = await play.evaluate(el => el.offsetWidth);
    await play.tap();
    assert.equal(await play.getAttribute('aria-label'), 'Pause');
    assert.ok(await grip.isDisabled());
    assert.equal(await play.evaluate(el => el.offsetWidth), width);
    await afterFrames(page, 8);
    assert.ok(await pixels(stage) !== shuffled);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await afterFrames(page);
    const away = await pixels(stage);
    await afterFrames(page, 6);
    assert.ok(await pixels(stage) === away);
    await stage.scrollIntoViewIfNeeded();
    await afterFrames(page, 6);
    assert.ok(await pixels(stage) !== away);
    await play.tap();
    assert.ok(await grip.isEnabled());
    assert.equal(await play.evaluate(el => el.offsetWidth), width);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await play.tap();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stage.getByRole('button', { name: 'Dance', exact: true }).waitFor({ timeout: 3000 });
    await stage.locator('.reset').tap();
    assert.ok(await pixels(stage) === start);
  }, phone);
});
