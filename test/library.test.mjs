import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ROOT, byId, loadLibrary, readMove } from '../cli/library.mjs';

test('category-qualified ids select imported variants without hiding custom moves', () => {
  const { moves } = loadLibrary();
  assert.equal(new Set(moves.map((m) => m.category + '/' + m.id)).size, moves.length);
  assert.equal(byId(moves, 'bird-dog').category, 'custom');
  const file = join(ROOT, 'moves/desk-break/floor-lying.json');
  assert.deepEqual(byId(moves, 'floor-lying/bird-dog'), readMove(file, 'bird-dog'));
  assert.throws(() => readMove(file), /--id/);
  assert.throws(() => byId(moves, 'no-such-move'), /Unknown move/);
});
