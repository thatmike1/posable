import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, byId, loadLibrary, readMove } from '../cli/library.mjs';
import { createSearch } from '../cli/search.mjs';

const { moves } = loadLibrary();
const search = createSearch(moves);
const key = m => m.category + '/' + m.id;

function find(status, ...args) {
  const cmd = join(ROOT, 'cli/find.mjs');
  const r = spawnSync(process.execPath, [cmd, ...args], { encoding: 'utf8', cwd: tmpdir() });
  assert.equal(r.status, status, r.stderr + r.stdout.slice(0, 100));
  return status ? r.stderr : r.stdout;
}

test('every qualified ID finds its own entry first, even with repeated names', () => {
  for (const move of moves) assert.equal(search(key(move))[0]?.move, move, key(move));
  assert.deepEqual(search('bird dog').slice(0, 2).map(r => key(r.move)), ['custom/bird-dog', 'floor-lying/bird-dog']);
  assert.equal(search('glute_BRIDGE')[0].move.category, 'custom');
  assert.equal(search('chair back', 'strength')[0].move.id, 'supported-row');
  assert.equal(search('  ').length, moves.length);
});

test('find a cue, use its ID, restrict results and keep the total', () => {
  const result = JSON.parse(find(0, 'hands', 'behind', 'one', 'knee', '--json', '--limit', '1'));
  assert.equal(result.results[0].key, 'custom/single-knee-hug-behind-knee');
  assert.match(result.results[0].cue, /hands behind one knee/);
  assert.match(find(0, 'BOTH WEIGHTS OVERHEAD'), /Press both weights overhead in an arc/);
  const hits = JSON.parse(find(0, 'dumbbell', '--category', 'strength', '--limit', '1', '--json'));
  assert.equal(hits.total, 3);
  assert.equal(hits.results.length, 1);
  assert.match(hits.results[0].equipment, /dumbbell/);
  assert.match(find(2, '--category', 'nonexistent'), /strength/);
  assert.match(find(2, '--limit', '0'), /positive integer/);
  assert.deepEqual(JSON.parse(find(0, 'no_such_matching_name', '--json')), { total: 0, results: [] });
});

test('a draft is a full independent move with notices, never created by a partial name or over a previous draft', t => {
  const dir = mkdtempSync(join(tmpdir(), 'posable-find-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'work', 'draft.json');
  assert.match(find(2, 'bird dog', '--out', path), /Unknown move/);
  assert.equal(existsSync(path), false);
  assert.match(find(0, 'floor-lying/bird-dog', '--out', path), /floor-lying\/bird-dog/);
  const { attribution, ...original } = readMove(path);
  const notice = readFileSync(join(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8').split('```text\n')[1].split('```')[0].trim();
  assert.equal(attribution.notice, notice);
  assert.deepEqual(original, byId(moves, 'floor-lying/bird-dog'));
  const saved = readFileSync(path, 'utf8');
  assert.match(find(2, 'bird-dog', '--out', path), /exists/);
  assert.equal(readFileSync(path, 'utf8'), saved);
  const personal = join(dir, 'second.json');
  find(0, 'bird-dog', '--out', personal);
  assert.deepEqual(readMove(personal), byId(moves, 'custom/bird-dog'));
});
