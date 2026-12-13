import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { ROOT, byId, loadLibrary } from '../../cli/library.mjs';
import { inPlayerPage } from './fixture.mjs';

import { normalizeMove, solveMove } from 'posable';

const render = (...args) => execFileSync(process.execPath, [join(ROOT, 'cli/render.mjs'), ...args], { encoding: 'utf8' });
const scratch = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-render-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('a still compares two builds, both looks, and a specific sample', (t) => {
  const out = join(scratch(t), 'frame.png');
  render('bird-dog', '--size', '160x120', '--time', '0.5', '--before', ROOT, '--look', 'both', '--out', out);
  const bytes = readFileSync(out);
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
  assert.equal(bytes.readUInt32BE(16), 320);
  assert.equal(bytes.readUInt32BE(20), 240);
});

test('a move from disk encodes exactly one silent cycle with a frame clock', (t) => {
  const dir = scratch(t);
  const file = join(dir, 'raw.json');
  const out = join(dir, 'cycle.mp4');
  writeFileSync(file, JSON.stringify({ poses: [{}, { arm: [-90, 0, 0] }], beat: 0.5 }));
  const result = JSON.parse(render(file, '--size', '160x120', '--fps', '8', '--out', out, '--json'));
  assert.deepEqual(result.looks, ['round']);
  assert.equal(result.samples, 8);
  const { streams } = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=codec_type,nb_frames,duration', '-of', 'json', out,
  ]));
  assert.equal(streams.length, 1);
  assert.equal(streams[0].codec_type, 'video');
  assert.equal(+streams[0].nb_frames, 8);
  assert.equal(+streams[0].duration, 1);
});

test('the still for a pose matches the still for its exact time', (t) => {
  const dir = scratch(t);
  const file = join(ROOT, 'moves/custom/bird-dog.json');
  const time = solveMove(normalizeMove(JSON.parse(readFileSync(file, 'utf8')))).poseTimes[2].time;
  const first = join(dir, 'first.png'), second = join(dir, 'second.png');
  const { results } = JSON.parse(render('custom/bird-dog', '--size', '160x120', '--pose', '2', '--json', '--out', first));
  assert.equal(results[0].time, time);
  render(file, '--size', '160x120', '--look', 'round', '--time', String(time), '--out', second);
  assert.deepEqual(readFileSync(first), readFileSync(second));
});

test('a playback check reports a frozen pose in both looks and fails in strict mode', t => {
  const file = join(scratch(t), 'pose.json');
  writeFileSync(file, JSON.stringify({ id: 'still', poses: [{}], beat: 0.4 }));
  assert.throws(() => render(file, '--strict', '--json'), error => {
    assert.equal(error.status, 1);
    const report = JSON.parse(error.stdout);
    assert.deepEqual(report.looks, ['blocky', 'round']);
    assert.deepEqual(report.staticMoves, ['still']);
    assert.deepEqual(report.results[0].distinct, [1, 1]);
    return true;
  });
  const result = JSON.parse(render('toe-raise', '--strict', '--json'));
  assert.deepEqual(result.staticMoves, []);
  assert.ok(result.results[0].distinct.every(n => n > 1));
});

test('a failed encode preserves the previous video and cleans up the partial one', {
  skip: process.platform === 'win32',
}, t => {
  const dir = scratch(t);
  const out = join(dir, 'cycle.mp4');
  const move = join(dir, 'move.json');
  writeFileSync(out, 'previous');
  writeFileSync(move, JSON.stringify({ id: 'quick', poses: [{}], beat: 0.25 }));
  // simulate an encoder that fails after writing its first bytes.
  writeFileSync(join(dir, 'ffmpeg'), '#!/bin/sh\nfor file do :; done\nprintf partial > "$file"\ncat >/dev/null\nexit 9\n', { mode: 0o755 });
  assert.throws(() => execFileSync(process.execPath, [
    join(ROOT, 'cli/render.mjs'), move, '--fps', '8', '--size', '160x120', '--out', out,
  ], {
    env: { ...process.env, PATH: dir + delimiter + process.env.PATH },
    stdio: 'pipe',
  }), /ffmpeg exited with 9/);
  assert.equal(readFileSync(out, 'utf8'), 'previous');
  assert.deepEqual(readdirSync(dir).sort(), ['cycle.mp4', 'ffmpeg', 'move.json']);
});

test('a draft plays beside a specific library variant from two angles at the same phase', async t => {
  const dir = scratch(t);
  const out = join(dir, 'compare.png');
  const input = join(dir, 'draft.json');
  const { moves } = loadLibrary();
  const original = byId(moves, 'floor-lying/bird-dog');
  const draft = { id: 'my-reach', beat: 1.5, poses: [{}, { armL: [-90, 0, 0] }] };
  writeFileSync(input, JSON.stringify(draft));
  const result = JSON.parse(render(input, '--before', 'floor-lying/bird-dog', '--view', 'auto', '--view', 'side',
    '--size', '160x120', '--time', '0.75', '--out', out, '--json'));
  assert.deepEqual(result.views, ['auto', 'side']);
  assert.equal(result.results[0].id, draft.id);
  const png = 'data:image/png;base64,' + readFileSync(out).toString('base64');
  await inPlayerPage(async page => {
    const matches = await page.evaluate(async ({ png, original, draft }) => {
      const screenshot = new Image();
      screenshot.src = png;
      await screenshot.decode();
      const whole = document.createElement('canvas'), tile = document.createElement('canvas');
      whole.width = screenshot.naturalWidth;
      whole.height = screenshot.naturalHeight;
      const ctx = whole.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(screenshot, 0, 0);
      const answers = [];
      for (const view of ['auto', 'side']) {
        for (const data of [original, draft]) {
          const s = Posable.solveMove(Posable.normalizeMove(data));
          Posable.renderFrameToCanvas(tile, s, { width: 160, height: 120, dpr: 1, view, time: s.duration / 4 });
          const actual = ctx.getImageData(160 * answers.length, 0, 160, 120).data;
          const expected = tile.getContext('2d').getImageData(0, 0, 160, 120).data;
          answers.push(actual.every((b, i) => b === expected[i]));
        }
      }
      return [whole.width, whole.height, ...answers];
    }, { png, original, draft });
    assert.deepEqual(matches, [640, 120, true, true, true, true]);
  });
});

test('a checkout looks up the same category and id as a file reference', t => {
  const dir = scratch(t);
  const file = join(dir, 'old.json'), out = join(dir, 'out.png'), reference = join(dir, 'reference.png');
  const { moves } = loadLibrary();
  writeFileSync(file, JSON.stringify(byId(moves, 'floor-lying/bird-dog')));
  const options = ['--size', '128x96', '--time', '0.5'];
  render(file, '--before', ROOT, ...options, '--out', out);
  render('floor-lying/bird-dog', '--before', file, ...options, '--out', reference);
  assert.ok(readFileSync(out).equals(readFileSync(reference)));
  writeFileSync(file, JSON.stringify({ poses: [{}] }));
  assert.throws(() => render(file, '--before', ROOT, '--out', out), /needs an id/);
});

test('rendering a waypoint by index matches the PNG drawn at its exact time', t => {
  const dir = scratch(t);
  const id = 'upward-salute-gentle';
  const solved = solveMove(normalizeMove(byId(loadLibrary().moves, id)));
  const time = solved.poseTimes[1].via[1].time;
  const first = join(dir, 'index.png'), second = join(dir, 'time.png');
  const data = JSON.parse(render(id, '--size', '160x120', '--pose', '1', '--via', '1', '--json', '--out', first));
  assert.equal(data.results[0].time, time);
  render(id, '--size', '160x120', '--time', String(time), '--out', second);
  assert.deepEqual(readFileSync(first), readFileSync(second));
});
