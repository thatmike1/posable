import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../../cli/library.mjs';
import { inHTML, inPlayerPage } from './fixture.mjs';

const base = '<!doctype html><meta charset="utf-8"><base href="' + pathToFileURL(ROOT).href + '">';

test('both quick embeds from the README work offline as written', async () => {
  const section = readFileSync(new URL('../../README.md', import.meta.url), 'utf8')
    .split('## Quick embed')[1].split('\n## ')[0];
  const examples = Array.from(section.matchAll(/```html\n([^]*?)```/g), m => m[1]);
  assert.equal(examples.length, 2);
  for (const [i, html] of examples.entries()) {
    await inHTML(base + html, async page => {
      const shown = await page.locator('posable-player').evaluate(el => {
        const c = el.player.getCanvas();
        return [el.move.id ?? el.move.name, el.move.category, el.player.isPlaying(),
          c.width > 0 && c.getContext('2d').getImageData(10, 10, 1, 1).data[3]];
      });
      assert.deepEqual(shown, i ? ['Reach', undefined, true, 255] : ['bird-dog', 'custom', true, 255]);
    });
  }
});

test('IDs resolve in either script order and a malformed change clears stale content', async () => {
  await inHTML(base + `
    <script src="dist/posable.js"></script>
    <posable-player move="floor-lying/bird-dog" paused></posable-player>
    <script src="dist/demo-moves.js"></script>
  `, async page => {
    const samples = await page.locator('posable-player').evaluate(el => {
      const set = key => el.setAttribute('move', key);
      const original = el.move.category;
      set('bird-dog');
      const preferred = el.player.getSolved().move.category;
      el.player.stepPose(1);
      const unknown = '<img src=x onerror=alert()>';
      const failures = [];
      for (const input of [unknown, '{', '{"poses":[]}', '{"poses":[{"leg":[90]}]}']) {
        set(input);
        const c = el.player.getCanvas();
        failures.push([!el.move, !el.player.getSolved(), !el.player.isPlaying(), el.querySelector('input').disabled,
          el.querySelector('input').value, c.getContext('2d').getImageData(10, 10, 1, 1).data[3],
          !!el.querySelector('.fp-pose-tag').textContent && !el.querySelector('img')]);
      }
      el.move = { id: 'my-move', poses: [{}] };
      el.remove();
      document.body.append(el);
      const resumed = el.move.id;
      set('{"poses":[{}],"id":"json"}');
      const inline = el.player.getSolved().move.id;
      el.removeAttribute('move');
      return { original, preferred, failures, resumed, inline, final: el.player.getSolved() };
    });
    assert.deepEqual(samples, { original: 'floor-lying', preferred: 'custom',
      failures: Array(4).fill([true, true, true, true, '0', 0, true]),
      resumed: 'my-move', inline: 'json', final: null });
  });
});

test('turn and speed work on first connection and after a change', async () => {
  await inPlayerPage(async page => {
    const states = await page.locator('posable-player').evaluate(el => {
      const first = el.player.getTime();
      const image = () => el.player.getCanvas().toDataURL();
      const turned = image();
      el.removeAttribute('turn');
      const front = image();
      el.setAttribute('turn', '37');
      const same = image() === turned;
      el.setAttribute('turn', 'nan');
      const reset = front === image();
      el.removeAttribute('paused');
      const playing = el.player.isPlaying();
      el.setAttribute('speed', '0');
      return [first, front !== turned, same, reset, playing, el.player.isPlaying()];
    });
    assert.deepEqual(states, [1.2, true, true, true, true, false]);
  }, { body: `<posable-player move='{"loop":false,"poses":[{},{"arm":[-110,0,0]}]}' turn="37" paused speed="-1"></posable-player>` });
});

test('deferred scripts can supply the catalog after the element upgrades', async () => {
  const script = name => '<script defer src="dist/' + name + '.js"></script>';
  const engine = script('posable'), data = script('demo-moves');
  const player = '<posable-player move="custom/bird-dog" paused></posable-player>';
  for (const setup of [engine + data, data + engine]) {
    await inHTML(base + setup + player, async page => {
      const result = await page.locator('posable-player').evaluate(el =>
        [el.move?.id, el.player.getSolved()?.move.category, el.player.isPlaying()]);
      assert.deepEqual(result, ['bird-dog', 'custom', false]);
    });
  }
});
