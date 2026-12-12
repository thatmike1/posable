import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT, readMove } from '../cli/library.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'posable-import-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, 'converted');
  return {
    add(name, category, exercises) {
      writeFileSync(join(dir, name + '.json'), JSON.stringify({ category: { id: category }, exercises }));
    },
    run: () => execFileSync(process.execPath, [join(ROOT, 'cli/import-desk-break.mjs'), dir, '--out', out], { stdio: 'pipe' }),
    out,
  };
}

test('re-importing keeps the adapted knee grips, side focus and unrelated upstream poses', (t) => {
  const f = fixture(t);
  const ids = ['knee-to-chest-single', 'knees-to-chest-hug', 'other'];
  const keys = [{ arm: [-35, 0, -5] }];
  f.add('floor', 'floor-lying', ids.map((id) => ({ id, keys })));
  f.run();
  for (const id of ids.slice(0, 2)) {
    const imported = readMove(join(f.out, 'floor-lying.json'), id);
    const checkedIn = readMove(join(ROOT, 'moves/desk-break/floor-lying.json'), id);
    assert.deepEqual(imported.poses, checkedIn.poses);
    assert.notDeepEqual(imported.poses, keys);
  }
  assert.deepEqual(readMove(join(f.out, 'floor-lying.json'), 'other').poses, keys);
  assert.equal(JSON.parse(readFileSync(join(f.out, 'catalog.json'))).totalMoves, 3);
});

test('bad categories stop the import before writing even the valid files', (t) => {
  const f = fixture(t);
  f.add('a', 'good', [{ id: 'one', keys: [{}] }]);
  f.add('b', '../bad', []);
  assert.throws(f.run, /Invalid or duplicate category/);
  assert.throws(() => readFileSync(join(f.out, 'good.json')), { code: 'ENOENT' });
});

test('pose changes keep unrelated keys and reject drift in the original sequence', (t) => {
  const f = fixture(t);
  const id = 'squat-to-calf-raise';
  const original = { leg: [-35, 0, 4], hold: 0.6, arm: [-80, 0, 0] };
  f.add('legs', 'legs', [{ id, keys: [{}, original, {}, {}] }]);
  f.run();
  const imported = readMove(join(f.out, 'legs.json'), id);
  assert.deepEqual(imported.poses[1], { ...original, leg: [-35, 0, 0] });
  assert.equal(imported.poseChanges, undefined);
  f.add('legs', 'legs', [{ id, keys: [{}] }]);
  assert.throws(f.run, /Invalid override index 1/);
});
