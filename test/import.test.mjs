import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT, loadLibrary, readMove } from '../cli/library.mjs';
import { applyOverrides } from '../cli/overrides.mjs';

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

test('copy and mirror expand earlier poses before the final numbered edits', () => {
  const first = {
    armL: [-130, 0, 15], pos: [0.07, 0, 0], label: 'Left', contacts: ['footR'],
    focus: ['armL'], via: [{ armL: [-44, 0, 20], fingersL: { index: 'hook' } }],
  };
  const input = {
    poses: [first, { copy: 0, hold: 1 }, { mirror: 1, label: 'Right' }, { copy: 2, via: null }],
    poseChanges: { all: { hold: 2 }, 0: { label: 'Start' }, 3: { hold: null } },
  };
  const { poses } = applyOverrides({ id: 'alternate' }, input);
  assert.deepEqual(poses[0], { ...first, label: 'Start', hold: 2 });
  assert.deepEqual(poses[1], { ...first, hold: 2 });
  const right = { armR: first.armL, pos: [-0.07, 0, 0], label: 'Right', contacts: ['footL'], focus: ['armR'] };
  assert.deepEqual(poses[2], {
    ...right, hold: 2, via: [{ armR: [-44, 0, 20], fingersR: { index: 'hook' } }],
  });
  assert.deepEqual(poses[3], right);
  poses[1].via[0].armL[0]++;
  assert.equal(poses[0].via[0].armL[0], -44);
  assert.equal(poses[2].via[0].armR[0], -44);
});

test('references cannot cycle, look ahead or reinterpret the original upstream poses', () => {
  const move = { id: 'point', poses: [{}, { copy: 0 }] };
  assert.deepEqual(applyOverrides(move), move);
  for (const reference of [{ copy: 1 }, { copy: -1 }, { copy: null }, { mirror: '0' },
    { mirror: 3 }, { mirror: 0.5 }, { mirror: 0, copy: 0 }]) {
    assert.throws(() => applyOverrides(move, { poses: [{}, reference] }), /point.*pose 1.*earlier/);
  }
});

test('every replacement sequence agrees with the fully expanded move in the catalog', () => {
  const overrides = JSON.parse(readFileSync(join(ROOT, 'moves/desk-break-overrides.json')));
  const imported = loadLibrary().moves.filter(m => m.source === 'desk-break');
  for (const [id, entry] of Object.entries(overrides)) {
    if (id.startsWith('_')) continue;
    const move = imported.find(m => m.id === id);
    assert.ok(move, 'missing ' + id);
    if (entry.poses) assert.deepEqual(applyOverrides({ id }, entry).poses, move.poses, id);
  }
});

test('joint triples stay on one line without changing small values or strings', t => {
  const f = fixture(t);
  const keys = [{ arm: [-4.25, 1e-8, 0], label: 'Keep [0, 1, 2]\n  and "quotes".', contacts: ['footL', 'footR'] }];
  const steps = ['A, B', '[\n  1,\n  2\n]', 'a  b'];
  f.add('angles', 'test', [{ id: 'plain', keys, steps_en: steps }]);
  f.run();
  const text = readFileSync(join(f.out, 'test.json'), 'utf8');
  assert.ok(text.includes('"arm": [-4.25, 1e-8, 0]'));
  assert.ok(text.includes('"contacts": ["footL", "footR"]'));
  const [move] = JSON.parse(text).moves;
  assert.deepEqual(move.poses, keys);
  assert.deepEqual(move.steps, steps);
});

test('a return retraces earlier waypoints independently of the endpoints, timing and later edits', () => {
  const waypoints = [{ pos: [-0.08, 0, 0] }, { kneeL: [60, 0, 0], contacts: ['footR'] }];
  const reverse = { reverse: 0 };
  const entry = {
    poses: [
      { label: 'Stand', transition: 3, via: waypoints },
      { label: 'Lift', transition: 2, via: reverse },
      { mirror: 1, label: 'Other' },
      { copy: 0, via: { reverse: 2 } },
    ],
    poseChanges: { 0: { via: null } },
  };
  const { poses } = applyOverrides({ id: 'toe' }, entry);
  assert.deepEqual(poses[0], { label: 'Stand', transition: 3 });
  assert.deepEqual(poses[1], { label: 'Lift', transition: 2, via: [...waypoints].reverse() });
  assert.deepEqual(poses[3].via, [{ pos: [0.08, 0, 0] }, { kneeR: [60, 0, 0], contacts: ['footL'] }]);
  assert.deepEqual(entry.poses[1].via, { reverse: 0 });
  poses[1].via[0].kneeL[0]++;
  assert.equal(waypoints[1].kneeL[0], 60);
  assert.equal(poses[2].via[0].kneeR[0], 60);
});

test('reject invalid, missing, empty or future return paths at import', () => {
  for (const via of [{ reverse: -1 }, { reverse: 0 }, { reverse: 1 }, { reverse: 3 },
    { reverse: 4 }, { reverse: '2' }, { reverse: 2, other: 2 }, {}, 0, false]) {
    const poses = [{}, { via: [] }, { via: [{}] }, { via }, { via: [{}] }];
    assert.throws(() => applyOverrides({ id: 'toe' }, { poses }), /toe.*pose 3.*via\.reverse.*earlier/);
  }
});

test('offline regeneration from original poses and local overrides reproduces every file', t => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-offline-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const db = join(ROOT, 'moves', 'desk-break');
  execFileSync(process.execPath, [join(ROOT, 'cli/import-desk-break.mjs'), '--out', dir]);
  assert.deepEqual(readdirSync(dir).sort(), readdirSync(db).sort());
  for (const file of readdirSync(dir)) {
    assert.ok(readFileSync(join(dir, file)).equals(readFileSync(join(db, file))),
      file + ' is stale. Edit the override and run npm run import:desk-break');
  }
});

test('refreshing the saved source never bakes in an override or drops one on partial input', t => {
  // run in an isolated copy so the test cannot change the real library.
  const dir = mkdtempSync(join(tmpdir(), 'posable-refresh-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of ['package.json', 'cli/import-desk-break.mjs', 'cli/library.mjs', 'cli/overrides.mjs', 'dist/esm']) {
    cpSync(join(ROOT, file), join(dir, file), { recursive: true });
  }
  mkdirSync(join(dir, 'moves'));
  const upstream = join(dir, 'upstream');
  const input = join(upstream, 'library', 'exercises');
  mkdirSync(input, { recursive: true });
  const original = { id: 'nod', en: 'Nod', keys: [{ neck: [12, 0, 0] }] };
  const writeInput = exercise => writeFileSync(join(input, 'head.json'), JSON.stringify({
    category: { id: 'head', en: 'Head' }, exercises: [exercise],
  }));
  const run = (...args) => execFileSync(process.execPath, [join(dir, 'cli/import-desk-break.mjs'), ...args], { stdio: 'pipe' });
  const source = join(dir, 'moves/desk-break-source.json');
  const override = join(dir, 'moves/desk-break-overrides.json');
  const out = join(dir, 'moves/desk-break/head.json');
  const revised = [{ neck: [20, 0, 0] }];
  writeInput({ ...original, he: 'עוד' });
  assert.throws(() => run(upstream, '--out', input), /separate from the source/);
  writeFileSync(override, JSON.stringify({ nod: { poses: revised } }));
  run(upstream);
  const bytes = readFileSync(source);
  assert.throws(() => run(input, '--out', join(dir, 'moves/desk-break')), /preview directory outside/);
  assert.deepEqual(JSON.parse(bytes).categories[0].exercises, [original]);
  assert.deepEqual(readMove(out, 'nod').poses, revised);

  writeInput({ ...original, id: 'other' });
  assert.throws(() => run(upstream), /No matching exercise for nod/);
  const preview = join(dir, 'preview');
  run(input, '--out', preview);
  assert.equal(readMove(join(preview, 'head.json'), 'other').id, 'other');
  writeInput({ ...original, keys: [] });
  assert.throws(() => run(input), /Missing keys for "nod"/);
  assert.deepEqual(readFileSync(source), bytes);
  assert.deepEqual(readMove(out, 'nod').poses, revised);
  writeFileSync(override, '{}');
  run();
  assert.deepEqual(readMove(out, 'nod').poses, original.keys);
});
