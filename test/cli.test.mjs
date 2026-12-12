import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT, frameRate, loadMove, sampleTime } from '../cli/library.mjs';
import { normalizeMove, solveMove } from 'posable';
import { measure } from 'posable/author';

function check(cwd, status, ...args) {
  const cmd = join(ROOT, 'cli/check-move.mjs');
  const result = spawnSync(process.execPath, [cmd, ...args, '--json', '--no-sheet'], { encoding: 'utf8', cwd });
  assert.equal(result.status, status, result.stderr + result.stdout.slice(0, 240));
  return JSON.parse(result.stdout);
}

test('the command locates library entries from elsewhere and measures at the chosen bake rate', () => {
  const raw = loadMove('custom/bird-dog');
  const solved = solveMove(normalizeMove(raw), { fps: 60 });
  for (const [option, value, t] of [['--time', '2.71', 2.71], ['--pose', '2', solved.poseTimes[2].time]]) {
    const report = check(tmpdir(), 0, 'bird-dog', option, value, '--fps', '60');
    assert.equal(report.contactSheet, null);
    assert.deepEqual(report.poseTimes, solved.poseTimes);
    assert.deepEqual(report.sample, JSON.parse(JSON.stringify(measure(solved.sampleAt(t)))));
  }
  assert.equal(loadMove('floor-lying/bird-dog').category, 'floor-lying');
});

test('invalid inputs have a JSON error, move failures still include the measurements', t => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-cli-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  writeFileSync(join(dir, 'bad.json'), JSON.stringify({ poses: [{ leg: [0, 105, 0] }], contacts: [] }));
  const report = check(dir, 1, 'bad.json', '--pose', '0');
  assert.equal(report.ok, false);
  assert.ok(report.errors.some(x => x.code === 'joint-limit'));
  assert.ok(report.sample.points.heelL.every(Number.isFinite));
  assert.match(check(dir, 2, 'bad.json', '--time', '4').error, /--time/);
  assert.match(check(dir, 2, 'missing-id').error, /Unknown move/);
  assert.match(check(dir, 2, 'bird-dog', '--pose', '99').error, /--pose/);
});

test('a pose index is unambiguous and a frame rate is bounded', () => {
  const solved = { poseTimes: [{ time: 0 }, { time: 0.3 }], duration: 1 };
  assert.equal(sampleTime({ pose: '1' }, solved), 0.3);
  assert.throws(() => sampleTime({ time: '0.5', pose: '0' }, solved), /Choose/);
  assert.throws(() => sampleTime({ time: ' ' }, solved), /--time/);
  assert.throws(() => sampleTime({ pose: '0.5' }, solved), /--pose/);
  assert.equal(frameRate('15'), 15);
  for (const value of ['0', 'NaN', '121', '1.25']) assert.throws(() => frameRate(value), /--fps/);
});
