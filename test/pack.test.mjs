import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from '../cli/library.mjs';

function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'posable-pack-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  return {
    file: name => join(cwd, name),
    pack(status, ...args) {
      const result = spawnSync(process.execPath, [join(ROOT, 'cli/pack.mjs'), ...args], { cwd, encoding: 'utf8' });
      assert.equal(result.status, status, result.stderr);
      return result;
    },
  };
}

test('standalone and data-only packs keep just the requested moves, categories and notices', t => {
  const { file, pack } = workspace(t);
  const items = ['floor-lying/bird-dog', 'custom/bird-dog', join(ROOT, 'examples/finger-roll.json')];
  for (const dataOnly of [false, true]) {
    const filename = dataOnly ? 'data.js' : 'set/with-player.js';
    pack(0, ...items, '--out', filename, '--strict', ...(dataOnly ? ['--data-only'] : []));
    const text = readFileSync(file(filename), 'utf8');
    const window = {};
    vm.runInNewContext(text, { window });
    const data = window.POSABLE_MOVES;
    assert.equal(typeof window.Posable, dataOnly ? 'undefined' : 'object');
    assert.ok(text.includes(data.attribution.notice));
    assert.equal(text.split(readFileSync(join(ROOT, 'LICENSE'), 'utf8').trimEnd()).length, 2);
    assert.match(data.attribution.notice, /Shlomy Reshef/);
    assert.deepEqual(Array.from(data.categories, m => m.id), ['floor-lying', 'custom', 'local']);
    assert.deepEqual(Array.from(data.moves, m => m.category + '/' + m.id),
      ['floor-lying/bird-dog', 'custom/bird-dog', 'local/finger-roll']);
    assert.ok(!text.includes('chair-neck-nod'));
    if (!dataOnly) for (const m of data.moves) {
      const p = window.Posable;
      assert.ok(p.checkSolvedMove(p.solveMove(p.normalizeMove(m))).ok);
    }
  }
});

test('legacy JSON gets a stable filename id and literal data survives script and object syntax', t => {
  const { file, pack } = workspace(t);
  const key = "Mike's reach";
  const name = "O'Hara & <text>\n\u2028</script><script>window.got = 1</script>";
  const specimen = { en: name, keys: [{}, { arm: [-90, 0, 0] }], once: true, ['__proto__']: {x: 4} };
  writeFileSync(file(key + '.json'), JSON.stringify(specimen));
  pack(0, key + '.json', '--out', 'move.js', '--data-only');
  const js = readFileSync(file('move.js'), 'utf8');
  assert.doesNotMatch(js, /<\/script/i);
  const window = {};
  vm.runInNewContext(js, { window });
  const [entry] = window.POSABLE_MOVES.moves;
  assert.equal(entry.id, key);
  assert.equal(entry.name, name);
  assert.equal(entry.loop, false);
  assert.equal(entry.poses.length, 2);
  assert.ok(Object.hasOwn(entry, '__proto__'));
  assert.equal(entry.x, undefined);
  assert.equal(window.got, undefined);
  assert.equal(window.POSABLE_MOVES.attribution, undefined);
});

test('invalid inputs and checker failures leave existing files intact', t => {
  const { file, pack } = workspace(t);
  for (const args of [
    ['bird-dog', 'custom/bird-dog'], ['bird-dog', '--look', 'round'], ['missing'],
  ]) pack(2, ...args, '--out', 'set.js');
  assert.ok(!existsSync(file('set.js')));
  for (const args of [['--palette', 'missing'], ['--data-only'], ['--look', 'undefined']]) {
    pack(2, 'bird-dog', '--out', 'routine.html', ...args);
  }
  writeFileSync(file('warning.json'), JSON.stringify({ poses: [{ leg: [0, 79, 0] }], contacts: [] }));
  writeFileSync(file('bad.json'), JSON.stringify({ poses: [{ neck: [110, 0, 0] }] }));
  writeFileSync(file('invalid.json'), JSON.stringify({ poses: [{}], loop: 'true' }));
  const args = ['--out', 'set.js'];
  writeFileSync(file('set.js'), 'older');
  pack(2, 'invalid.json', ...args, '--force');
  pack(2, 'bird-dog', ...args);
  pack(1, 'bad.json', ...args, '--force');
  pack(1, 'warning.json', ...args, '--force', '--strict');
  assert.equal(readFileSync(file('set.js'), 'utf8'), 'older');
  pack(0, 'warning.json', ...args, '--force');
  assert.match(readFileSync(file('set.js'), 'utf8'), /window.POSABLE_MOVES/);
});
