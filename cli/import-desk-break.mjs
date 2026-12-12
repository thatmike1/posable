#!/usr/bin/env node
// import Desk Break's exercise JSON library (MIT License, Shlomy Reshef).

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from './library.mjs';
import { applyOverrides } from './overrides.mjs';
import { normalizeMove } from '../dist/esm/move.js';

const { values, positionals } = parseArgs({ options: { out: { type: 'string' } }, allowPositionals: true });
const DEFAULT_DIR = path.join(ROOT, 'moves', 'desk-break');
const OUT_DIR = values.out ? path.resolve(values.out) : DEFAULT_DIR;

const ATTRIBUTION = {
  source: 'desk-break',
  upstream: 'https://github.com/shlomorsh/desk-break',
  license: 'MIT',
  copyright: 'Copyright (c) 2026 Shlomy Reshef (parametric.co.il)',
};

const [inputArg] = positionals;
if (positionals.length > 1 || values.out === '' || inputArg === '') {
  console.error('Usage: node cli/import-desk-break.mjs [desk-break-repo-or-exercises-dir] [--out dir]');
  process.exit(2);
}

// keep the original poses and English fields for offline edits. a field
// removed from an override must fall back to the original, never the last build.
const source = path.join(ROOT, 'moves', 'desk-break-source.json');
const fields = ['id', 'en', 'beat', 'linear', 'once', 'seated', 'view', 'bpm', 'amount_en', 'steps_en', 'keys'];

function readSource(input) {
  if (!input) return JSON.parse(fs.readFileSync(source, 'utf8')).categories;
  const dir = path.join(input, 'library', 'exercises');
  const root = fs.existsSync(dir) ? dir : input;
  if (fs.existsSync(OUT_DIR) && fs.realpathSync(root) === fs.realpathSync(OUT_DIR)) {
    throw new Error('Choose an output directory separate from the source exercises.');
  }
  return fs.readdirSync(root).filter(name => name.endsWith('.json')).sort().map(file => {
    const { category, exercises } = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    if (!Array.isArray(exercises)) throw new Error('Missing exercises in ' + file);
    const id = category?.id || path.basename(file, '.json');
    return {
      category: { id, en: category?.en || id },
      exercises: exercises.map((ex, index) => {
        if (!ex || typeof ex !== 'object') throw new Error(`Invalid exercise at index ${index} in ${file}`);
        return Object.fromEntries(fields.filter(key => Object.hasOwn(ex, key)).map(key => [key, ex[key]]));
      }),
    };
  });
}

// one record per line keeps upstream changes easy to review.
function snapshot(categories) {
  const groups = categories.map(({ category, exercises }) => {
    const rows = exercises.map(ex => '      ' + JSON.stringify(ex));
    return '    { "category": ' + JSON.stringify(category) + ', "exercises": [\n' + rows.join(',\n') + '\n    ] }';
  });
  return '{\n  "attribution": ' + JSON.stringify(ATTRIBUTION) + ',\n  "categories": [\n' + groups.join(',\n') + '\n  ]\n}\n';
}

const live = OUT_DIR === DEFAULT_DIR || (fs.existsSync(OUT_DIR) && fs.existsSync(DEFAULT_DIR)
  && fs.realpathSync(OUT_DIR) === fs.realpathSync(DEFAULT_DIR));
if (inputArg && values.out && live) {
  throw new Error('Choose a preview directory outside the library, or omit --out to update the source too.');
}
const categories = readSource(inputArg);
if (!categories?.length) throw new Error('No categories in ' + (inputArg || source));

const outputs = new Map();

// local changes that survive a re-import (review #9): merged over each converted move by id
const OVERRIDES = JSON.parse(fs.readFileSync(path.join(ROOT, 'moves', 'desk-break-overrides.json'), 'utf8'));
const catalogCategories = [];
const catalogMoves = [];
const seenIds = new Set();

for (const raw of categories) {
  const catId = raw.category.id;
  if (typeof catId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(catId) || catId === 'catalog' || outputs.has(catId)) {
    throw new Error(`Invalid or duplicate category id "${catId}"`);
  }
  if (!Array.isArray(raw.exercises)) throw new Error(`Missing exercises in ${catId}`);
  const catName = raw.category?.en || catId;
  const converted = [];

  for (const ex of raw.exercises) {
    if (typeof ex.id !== 'string' || !ex.id) throw new Error(`Missing exercise id in ${catId}`);
    if (seenIds.has(ex.id)) {
      throw new Error(`Duplicate Desk Break move id "${ex.id}"`);
    }
    seenIds.add(ex.id);
    if (!Array.isArray(ex.keys) || !ex.keys.length) throw new Error(`Missing keys for "${ex.id}"`);

    // keep the compact keys in the Posable move shape
    const move = applyOverrides({
      id: ex.id,
      name: ex.en || ex.id,
      category: catId,
      source: 'desk-break',
      beat: ex.beat,
      ...(ex.linear ? { linear: true } : {}),
      ...(ex.once ? { loop: false } : {}),
      ...(ex.seated ? { seated: true } : {}),
      ...(ex.view ? { view: ex.view } : {}),
      ...(ex.bpm ? { bpm: ex.bpm } : {}),
      ...(ex.amount_en ? { amount: ex.amount_en } : {}),
      ...(ex.steps_en ? { steps: ex.steps_en } : {}),
      poses: ex.keys,
    }, Object.hasOwn(OVERRIDES, ex.id) ? OVERRIDES[ex.id] : undefined);

    // check the final move after applying local edits
    const norm = normalizeMove(move);
    if (norm.schemaErrors.length > 0) {
      throw new Error(`Schema error importing "${ex.id}": ${norm.schemaErrors.join('; ')}`);
    }

    converted.push(move);
    catalogMoves.push({
      id: move.id,
      name: move.name,
      category: catId,
      view: move.view || 'full',
      seated: Boolean(move.seated),
      poseCount: move.poses.length,
      file: `${catId}.json`,
    });
  }

  outputs.set(catId, { attribution: ATTRIBUTION, category: { id: catId, name: catName }, moves: converted });

  catalogCategories.push({ id: catId, name: catName, count: converted.length, file: `${catId}.json` });
}

// a bad category must not overwrite previously checked moves from any other category.
outputs.set('catalog', {
  attribution: ATTRIBUTION, totalMoves: catalogMoves.length, categories: catalogCategories, moves: catalogMoves,
});
if (live) {
  const missing = Object.keys(OVERRIDES).filter(id => !id.startsWith('_') && !seenIds.has(id));
  if (missing.length) throw new Error('No matching exercise for ' + missing.join(', ') + '. Preview a partial import with --out.');
  if (inputArg) fs.writeFileSync(source, snapshot(categories));
}
fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [id, data] of outputs) {
  // keep angles and lists of joint names on one line. only match simple
  // tokens between real newlines, never spaces or escapes inside a label.
  const json = JSON.stringify(data, null, 2).replace(
    /\[\n(?: +(?:-?\d[\d.e+-]*|"[\w-]+"),?\n)+ +\]/g,
    list => list.replace(/\s+/g, '').replaceAll(',', ', '),
  );
  fs.writeFileSync(path.join(OUT_DIR, `${id}.json`), json + '\n', 'utf8');
}

console.log(`Imported ${catalogMoves.length} Desk Break moves across ${catalogCategories.length} categories into ${path.relative(ROOT, OUT_DIR)}/`);
