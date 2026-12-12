#!/usr/bin/env node
// use the checked-in player and move data so packing needs only Node.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkSolvedMove, listLooks, listPalettes, normalizeMove, solveMove } from '../dist/esm/index.js';
import { ROOT, byId, loadLibrary, readMove } from './library.mjs';
import { catalogScript } from './catalog.mjs';
import { routinePage } from './routine.mjs';

const usage = `node cli/pack.mjs <[category/]id or move.json> [...] --out file.js|file.html
  .js     classic player with the chosen moves, or just moves with --data-only
  .html   standalone page with controls and cues [--title text] [--look id] [--palette id]
  --strict  stop on checker warnings as well as errors
  --force   replace an existing output file`;

function load(key, moves) {
  const file = key.endsWith('.json');
  const raw = file ? readMove(key) : byId(moves, key);
  const move = normalizeMove(raw);
  if (move.schemaErrors.length) throw new Error(key + ' ' + move.schemaErrors[0]);
  if (!file) return { raw, move };
  const id = typeof raw.id === 'string' && raw.id.trim() || basename(key, '.json').trim();
  return { move, raw: { ...raw, id, category: move.category?.trim() || 'local', name: move.name,
    source: move.source, steps: move.steps, loop: move.loop, poses: raw.poses ?? raw.keys } };
}

function pack(keys, args) {
  const { out, look, palette, title, strict, force } = args;
  const extension = extname(out || '');
  if (!keys.length || !['.js', '.html'].includes(extension)) throw new Error(usage);
  const html = extension === '.html';
  if (!html && (look || palette || title)) throw new Error('--look, --palette and --title need HTML output');
  if (html && args['data-only']) throw new Error('--data-only needs .js output');
  if (look && !listLooks().some(l => l.id === look)) throw new Error('Unknown look ' + look);
  if (palette && !listPalettes().some(p => p.id === palette)) throw new Error('Unknown palette ' + palette);

  const library = loadLibrary();
  const categories = new Map();
  const seen = new Set();
  let failed = false;
  const moves = keys.map(key => {
    const { raw, move } = load(key, library.moves);
    const id = raw.category + '/' + raw.id;
    if (seen.has(id)) throw new Error('Duplicate move ' + id);
    if (!raw.id || id.startsWith('{') || /[\0\r]/.test(id)) throw new Error('Invalid move ID ' + key);
    seen.add(id);
    const report = checkSolvedMove(solveMove(move));
    for (const issue of [...report.errors, ...report.warnings]) {
      console.error(id + ' [' + issue.code + '] ' + issue.message);
    }
    if (!report.ok || (strict && report.warnings.length)) failed = true;
    const category = library.categories.find(c => c.id === raw.category);
    categories.set(raw.category, category || { id: raw.category, name: raw.category });
    return raw;
  });
  if (failed) {
    process.exitCode = 1;
    return;
  }
  let script = catalogScript({ moves, categories: [...categories.values()], attribution: library.attribution });
  if (!args['data-only']) script += readFileSync(join(ROOT, 'dist/posable.js'), 'utf8');
  if (html && /<\/script|<!--/i.test(script)) throw new Error('Unexpected HTML delimiter in script');
  const output = html ? routinePage(script, moves, args) : script;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, output, { flag: force ? 'w' : 'wx' });
  console.log(`${out} · ${moves.length} move${moves.length === 1 ? '' : 's'} · ${Buffer.byteLength(output)} bytes`);
}

try {
  const flag = { type: 'boolean' };
  const value = { type: 'string' };
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    out: value, look: value, palette: value, title: value, 'data-only': flag, strict: flag, force: flag, help: flag,
  } });
  if (values.help) console.log(usage);
  else pack(positionals, values);
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output exists. Choose another filename or use --force.' : error.message);
  process.exitCode = 2;
}
