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

test('tracks report metres and seconds, with repeated --track measured over the same solve', () => {
  const heel = check(tmpdir(), 0, 'toe-raise', '--track', 'toeL', '--track', 'toeL, heelL', '--track', 'toeL,footL,kneeL');
  const [single, pair, segment] = heel.tracks;
  assert.equal(single.point, 'toeL');
  assert.equal(single.distance.min.metres, 0);
  assert.ok(single.y.max.metres > 0.09 && single.y.max.metres < 0.11);
  const atTop = check(tmpdir(), 0, 'toe-raise', '--time', String(single.y.max.time));
  assert.ok(Math.abs(atTop.sample.points.toeL[1] - single.y.max.metres) < 1e-7);
  assert.equal(pair.relativeTo, 'heelL');
  assert.ok(Math.abs(pair.distance.max.metres - 0.2) < 1e-6);
  assert.deepEqual(segment.relativeTo, ['footL', 'kneeL']);
  for (const bad of ['ankle', 'handL,', 'footL,footR,head,hips,neck']) {
    assert.match(check(tmpdir(), 2, 'toe-raise', '--track', bad).error, /point/);
  }
});

test('four points measure the gap between moving forearms, in metres and seconds', () => {
  const report = check(tmpdir(), 0, 'open-close-swings', '--track', 'elbowL, handL, elbowR, handR');
  const [gap] = report.tracks;
  assert.deepEqual(gap.segments, [['elbowL', 'handL'], ['elbowR', 'handR']]);
  assert.ok(gap.distance.min.metres > 0.09 && gap.distance.min.metres < 0.11);
  assert.ok(gap.distance.min.time > 0 && gap.distance.min.time < report.duration);
});

test('strict mode makes a warning fail the authoring command without changing its severity', t => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-warning-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  writeFileSync(join(dir, 'warn.json'), JSON.stringify({ poses: [{ leg: [0, 79, 0] }], contacts: [] }));
  const normal = check(dir, 0, 'warn.json');
  const strict = check(dir, 1, 'warn.json', '--strict');
  assert.equal(normal.ok, true);
  assert.equal(strict.ok, false);
  assert.deepEqual(strict.errors, []);
  assert.ok(strict.warnings.length > 0);
  assert.deepEqual(normal.warnings, strict.warnings);
});

test('optional footwork reports a deliberate glide without failing the strict check', () => {
  const glide = check(tmpdir(), 0, 'funny-moonwalk', '--strict', '--footwork');
  assert.ok(glide.footwork.footL.maxSlide.travel > 0.77);
  assert.equal(glide.footwork.offFloor, 0);
  assert.ok(glide.footwork.maxGap.time > 0);
  assert.equal(check(tmpdir(), 0, 'funny-moonwalk').footwork, undefined);
});
