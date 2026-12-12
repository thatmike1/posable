#!/usr/bin/env node
// search offline. require an exact id for a copy so a typo cannot select a different exercise.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, extname } from 'node:path';
import { parseArgs } from 'node:util';
import { byId, loadLibrary, moveJSON } from './library.mjs';
import { deskBreakAttribution } from './catalog.mjs';
import { createSearch } from './search.mjs';

const usage = `node cli/find.mjs [words...] [--category id] [--limit n] [--json]
node cli/find.mjs [category/]id --out draft.json
  search names, IDs, supports, equipment and movement cues
  list up to ten results in text or all results in JSON
  use an exact ID for a copy, including the original ID and attribution`;

function find() {
  const flag = { type: 'boolean' }, string = { type: 'string' };
  const { positionals, values: { category, out, limit, json, help } } = parseArgs({
    allowPositionals: true,
    options: { category: string, out: string, limit: string, json: flag, help: flag },
  });
  if (help) return console.log(usage);
  const library = loadLibrary();
  if (out !== undefined) {
    if (extname(out) !== '.json' || positionals.length !== 1 || limit !== undefined || category !== undefined || json) {
      throw new Error(usage);
    }
    const original = byId(library.moves, positionals[0]);
    const data = original.source === 'desk-break'
      ? { ...original, attribution: deskBreakAttribution(library.attribution) } : original;
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, moveJSON(data), { flag: 'wx' });
    return console.log(original.category + '/' + original.id + ' copied to ' + out);
  }
  if (category !== undefined && !library.categories.some(c => c.id === category)) {
    throw new Error('Choose a category from ' + library.categories.map(c => c.id).join(', '));
  }
  const count = limit === undefined ? (json ? library.moves.length : 10) : Number(limit);
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('--limit must be a positive integer');
  const hits = createSearch(library.moves)(positionals.join(' '), category);
  const results = hits.slice(0, count).map(({ move, cue }) => ({
    key: move.category + '/' + move.id, name: move.name, poseCount: move.poses.length,
    support: move.support ?? (move.seated ? 'chair' : undefined), equipment: move.equipment, cue,
  }));
  if (json) return console.log(JSON.stringify({ total: hits.length, results }, null, 2));
  for (const { key, name, cue } of results) {
    console.log(key + ' · ' + name);
    if (cue) console.log('  ' + cue);
  }
  if (!hits.length) console.log('No matching moves.');
  else if (hits.length > count) console.log('Showing ' + count + ' of ' + hits.length + ' moves. Use --limit for more.');
}

try {
  find();
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output exists. Choose a new file for the draft.' : error.message);
  process.exitCode = 2;
}
