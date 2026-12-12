import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT } from '../../cli/library.mjs';

test('the full sheet wraps the depth row and treats labels as plain text', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-sheet-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'input.json');
  const out = join(dir, 'sheet.png');
  const label = '</script> <a & b> '.repeat(5);
  writeFileSync(file, JSON.stringify({ name: label, camera: { azimDeg: 82, elevDeg: 9 }, poses: Array.from({ length: 8 }, () => ({ label })) }));
  const json = execFileSync(process.execPath, [join(ROOT, 'cli/check-move.mjs'), file, '--out', out, '--json',
    '--fps', '60', '--pose', '4']);
  const { ok, schedule, contactSheet, fps, sample } = JSON.parse(json);
  assert.ok(ok);
  assert.equal(contactSheet, out);
  assert.equal(fps, 60);
  assert.equal(sample.poseIndex, 4);
  assert.equal(schedule.primary.filter(x => x.inspect)[0].pose, 4);
  assert.equal(schedule.secondary.filter(x => x.inspect)[0].pose, 4);
  assert.equal(schedule.primaryView, 'full');
  assert.equal(schedule.secondaryView, 'front');
  assert.equal(schedule.primary.length, 16);
  assert.equal(schedule.secondary.length, 8);
  const png = readFileSync(out);
  assert.equal(png.readUInt32BE(16), 1284);
  assert.ok(png.readUInt32BE(20) > 6 * 180, 'four rows of poses and two rows of depth checks');
});
