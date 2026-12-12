import test from 'node:test';
import assert from 'node:assert/strict';
import { text } from 'node:stream/consumers';
import { inStaticPage } from './fixture.mjs';

const phone = { viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' };
const file = (name, data) => ({
  name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
});
const image = page => page.locator('canvas').evaluate(c => c.toDataURL());

test('find either bird dog on a phone, turn it and reopen the same variant and angle', async () => {
  await inStaticPage('demo.html?move=bird-dog&palette=sandstone&look=round', async page => {
    const current = page.locator('.move-item[aria-current="true"]');
    assert.equal(await current.getAttribute('data-id'), 'custom/bird-dog');
    assert.equal(await page.locator('.fp-btn').first().textContent(), 'Play');
    assert.equal(await page.locator('#pal-select').inputValue(), 'sandstone');
    assert.equal(await page.locator('[data-look=round]').getAttribute('aria-pressed'), 'true');
    await page.click('#browse');
    const input = page.locator('#search-input');
    await input.fill('bird dog');
    assert.deepEqual(await page.locator('.move-item').evaluateAll(nodes => nodes.slice(0, 2).map(b => b.dataset.id)), [
      'custom/bird-dog', 'floor-lying/bird-dog',
    ]);
    await page.locator('[data-id="floor-lying/bird-dog"]').click();
    assert.equal(await page.locator('#browse').getAttribute('aria-expanded'), 'false');
    assert.equal(await current.getAttribute('data-id'), 'floor-lying/bird-dog');
    assert.match(page.url(), /#move=floor-lying%2Fbird-dog/);
    await page.selectOption('#view', 'side');
    assert.match(await page.textContent('#move-sub'), /Side view/);
    const start = await image(page);
    const box = await page.locator('canvas').boundingBox();
    await page.mouse.move(box.x + 180, box.y + 105);
    await page.mouse.down();
    await page.mouse.move(box.x + 110, box.y + 105, { steps: 3 });
    await page.mouse.up();
    const angle = await page.locator('#turn').inputValue();
    assert.ok(Number(angle) > 40);
    const turned = await image(page);
    assert.ok(turned !== start);
    await page.reload();
    assert.equal(await current.getAttribute('data-id'), 'floor-lying/bird-dog');
    assert.equal(await page.locator('#turn').inputValue(), angle);
    assert.ok(await image(page) === turned);
    await page.click('#reset');
    assert.ok(await image(page) === start);
    await page.click('#browse');
    await input.fill('nothingmatches');
    assert.ok(await page.isVisible('#empty'));
    await page.click('#clear');
    await page.selectOption('#cat-select', 'custom');
    await page.click('#next');
    assert.match(await page.textContent('#lib-count'), /^11–/);
    await page.click('#previous');
    await input.fill('glute-bridge');
    await input.press('Enter');
    assert.equal(await current.getAttribute('data-id'), 'custom/glute-bridge');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }, phone);
});

test('open a move as data, jump to a fault and preserve the preview on bad input', async () => {
  await inStaticPage('demo.html', async page => {
    const name = '<img src=x onerror="window.injected=true">';
    const raw = {
      id: 'my-move', name, steps: [name], beat: 1, loop: false,
      poses: [{ via: [{ label: 'Reach', elbow: [-30, 0, 0] }] }, { label: name, elbow: [90, 0, 0], hold: 0.5 }],
    };
    const input = page.locator('#file');
    await input.setInputFiles(file('first.json', raw));
    await page.waitForSelector('#findings');
    assert.equal(await page.textContent('h1'), name);
    assert.equal(await page.textContent('#steps-list'), name);
    assert.equal(await page.locator('.move-item[aria-current=true]').count(), 0);
    assert.ok(await page.evaluate(() => !window.injected && !document.querySelector('main img')));
    await page.click('#findings');
    await page.locator('#diagnostics button').first().click();
    assert.equal(await page.locator('.fp-btn').first().textContent(), 'Play');
    assert.equal(await page.locator('.fp-time').textContent(), '1.0s');
    await page.click('#timing summary');
    assert.equal(await page.locator('#moments button').count(), 3);
    await page.locator('#moments button').nth(1).click();
    assert.equal(await page.locator('.fp-time').textContent(), '0.5s');
    assert.equal(await page.locator('.fp-pose-tag').textContent(), 'Reach');
    const screenshot = await image(page);
    await input.setInputFiles(file('invalid.json', { poses: [{ contacts: ['wrong'] }] }));
    await page.waitForSelector('#problem');
    assert.match(await page.textContent('#problem'), /invalid\.json.*wrong/);
    assert.ok(await image(page) === screenshot);
    assert.equal(await page.textContent('h1'), name);
    const data = await page.evaluate(() => JSON.parse(document.querySelector('#json').textContent));
    assert.deepEqual(data, raw);
  });
});

test('a saved Desk Break exercise keeps its notice and opens as one local move', async () => {
  await inStaticPage('demo.html?move=funny-cartwheel', async page => {
    assert.match(await page.textContent('#watch'), /Watch only/);
    await page.click('#data summary');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
    assert.equal(download.suggestedFilename(), 'funny-cartwheel.json');
    const raw = JSON.parse(await text(await download.createReadStream()));
    assert.equal(raw.id, 'funny-cartwheel');
    assert.match(raw.attribution.notice, /Copyright \(c\) 2026 Shlomy Reshef/);
    assert.match(raw.attribution.notice, /Permission is hereby granted/);
    await page.locator('#file').setInputFiles(file('from-disk.json', raw));
    await page.waitForFunction(() => document.getElementById('move-sub').textContent.includes('from-disk.json'));
    assert.equal(await page.textContent('#check-pill'), 'Move check passed');
    assert.equal(await page.locator('#moments button').count(), 19);
    assert.match(await page.textContent('#watch'), /Watch only/);
  });
});

test('search finds a weight by equipment and a supported move by its furniture', async () => {
  await inStaticPage('demo.html', async page => {
    const search = page.locator('#search-input');
    await page.selectOption('#cat-select', 'strength');
    await search.fill('dumbbell');
    const ids = await page.locator('.move-item').evaluateAll(nodes => nodes.map(n => n.dataset.id));
    assert.deepEqual(ids, ['strength/hammer-curl', 'strength/seated-press', 'strength/supported-row']);
    await search.fill('chair-back');
    await search.press('Enter');
    assert.equal(await page.locator('.move-item[aria-current="true"]').getAttribute('data-id'), 'strength/supported-row');
    assert.match(page.url(), /#move=strength%2Fsupported-row/);
  }, { viewport: { width: 1280, height: 880 }, reducedMotion: 'reduce' });
});

test('the close-up of the standing tilt can be shared and switched back to the full exercise', async () => {
  await inStaticPage('demo.html?move=standing-pelvic-tilt&view=focus&look=round&palette=sandstone', async page => {
    const close = await image(page);
    assert.equal(await page.inputValue('#view'), 'focus');
    assert.match(await page.textContent('#move-sub'), /Close-up/);
    await page.selectOption('#view', 'auto');
    assert.ok(await image(page) !== close);
    await page.selectOption('#view', 'focus');
    assert.match(page.url(), /view=focus/);
    assert.ok(await image(page) === close);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }, phone);
});

test('the player keeps meaningful cues while the pose list indexes unnamed waypoints', async () => {
  await inStaticPage('demo.html?move=upward-salute-gentle', async page => {
    await page.click('#timing summary');
    const moments = page.locator('#moments button');
    const cue = page.locator('.fp-pose-tag');
    assert.equal(await moments.count(), 8);
    for (const [i, label] of [[1, 'Stand tall'], [3, 'Reach up'], [5, 'Reach up'], [7, 'Stand tall']]) {
      await moments.nth(i).click();
      assert.equal(await cue.textContent(), label);
      assert.ok((await page.locator('canvas').getAttribute('aria-label')).endsWith(', ' + label));
    }
    assert.match(await moments.nth(6).textContent(), /\[1\] via \[1\]/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // a supplied name that happens to look like a placeholder is still a cue.
    await page.locator('#file').setInputFiles(file('named.json', {
      beat: 1, poses: [{ label: 'Sit', hold: 1, via: [{ label: 'Via 1' }, {}, { label: 'Up' }] }, { label: 'Back' }],
    }));
    await page.waitForFunction(() => document.getElementById('move-sub').textContent.includes('named.json'));
    await moments.nth(1).click();
    assert.equal(await cue.textContent(), 'Via 1');
    await moments.nth(3).click();
    assert.equal(await cue.textContent(), 'Up');
  }, phone);
});

test('find an exercise from a cue and open the same result as the command line', async () => {
  await inStaticPage('demo.html', async page => {
    await page.click('#browse');
    const box = page.locator('#search-input');
    await box.fill('hands behind one knee');
    const first = page.locator('.move-item').first();
    assert.equal(await first.getAttribute('data-id'), 'custom/single-knee-hug-behind-knee');
    assert.match(await first.locator('.match').textContent(), /hands behind one knee/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await box.press('Enter');
    assert.match(page.url(), /#move=custom%2Fsingle-knee-hug-behind-knee/);
    assert.equal(await page.locator('#browse').getAttribute('aria-expanded'), 'false');
  }, phone);
});
