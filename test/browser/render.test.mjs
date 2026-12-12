import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { ROOT } from '../../cli/library.mjs';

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
  render(file, '--size', '160x120', '--time', String(time), '--out', second);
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
