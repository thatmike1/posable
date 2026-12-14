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

test('both stages turn by mouse, touch and keyboard without losing the pose or pausing the dance', async () => {
  for (const file of ['portfolio.html', 'index.html#dance']) {
    await inStaticPage(file, async page => {
      const stage = page.locator('[data-dance]');
      await stage.scrollIntoViewIfNeeded();
      const canvas = stage.getByRole('slider');
      const hand = stage.locator('[data-side=R]');
      const angle = async () => Number(await canvas.getAttribute('aria-valuenow'));
      const start = await pixels(stage);
      const box = await canvas.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height * .7;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - box.width / 6, y, { steps: 4 });
      await page.mouse.up();
      assert.ok(Math.abs(await angle() - 55) <= 2);
      assert.ok(await pixels(stage) !== start);
      await canvas.press('Home');
      assert.ok(await pixels(stage) === start);

      // from behind, the same hand is now on the visitor's right.
      await canvas.press('End');
      assert.equal(await angle(), 180);
      assert.equal(await hand.getAttribute('aria-label'), 'Move the hand on your right');
      const [u, v] = await centre(hand);
      await page.mouse.move(u, v);
      await page.mouse.down();
      await page.mouse.move(u + 6, v - 12, { steps: 3 });
      await page.mouse.up();
      const [a, b] = await centre(hand);
      assert.ok(Math.hypot(a - u - 6, b - v + 12) < 1.5);
      assert.equal(await angle(), 180);
      await canvas.press('Home');
      assert.ok(await pixels(stage) !== start);

      const play = stage.locator('.play');
      await play.tap();
      const session = await page.context().newCDPSession(page);
      const touch = (type, dx) => session.send('Input.dispatchTouchEvent', {
        type, touchPoints: dx === undefined ? [] : [{ x: x + dx, y }],
      });
      await touch('touchStart', 0);
      for (const dx of [10, 25, 45, 70]) await touch('touchMove', dx);
      // release at rest so Chromium does not treat the next tap as stopping a fling.
      await afterFrames(page, 8);
      await touch('touchEnd');
      await session.detach();
      assert.ok(await angle() < -45);
      assert.equal(await play.getAttribute('aria-label'), 'Pause');
      await play.tap();
      assert.ok(await hand.isEnabled());
      await stage.locator('.reset').tap();
      assert.equal(await angle(), 0);
      assert.ok(await pixels(stage) === start);
    }, phone);
  }
});
