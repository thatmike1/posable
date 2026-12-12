#!/usr/bin/env node
// import Desk Break's exercise JSON library (MIT License, Shlomy Reshef).

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from './library.mjs';
import { normalizeMove } from '../dist/esm/move.js';

const { values, positionals } = parseArgs({ options: { out: { type: 'string' } }, allowPositionals: true });
const OUT_DIR = values.out ? path.resolve(values.out) : path.join(ROOT, 'moves', 'desk-break');

const ATTRIBUTION = {
  source: 'desk-break',
  upstream: 'https://github.com/shlomorsh/desk-break',
  license: 'MIT',
  copyright: 'Copyright (c) 2026 Shlomy Reshef (parametric.co.il)',
};

const [inputArg] = positionals;
if (!inputArg || positionals.length !== 1) {
  console.error('Usage: node cli/import-desk-break.mjs <desk-break-repo-or-exercises-dir> [--out dir]');
  process.exit(2);
}

const resolvedInput = path.resolve(inputArg);
const exercisesDir = fs.existsSync(path.join(resolvedInput, 'library', 'exercises'))
  ? path.join(resolvedInput, 'library', 'exercises')
  : resolvedInput;

const files = fs
  .readdirSync(exercisesDir)
  .filter((f) => f.endsWith('.json'))
  .sort();

if (files.length === 0) {
  console.error(`No .json files found in ${exercisesDir}`);
  process.exit(1);
}

const outputs = new Map();

// local changes that survive a re-import (review #9): merged over each converted move by id
const OVERRIDES = JSON.parse(fs.readFileSync(path.join(ROOT, 'moves', 'desk-break-overrides.json'), 'utf8'));
const applyOverrides = (move) => {
  const { poseChanges, ...fields } = OVERRIDES[move.id] || {};
  for (const [k, v] of Object.entries(fields)) {
    if (!k.startsWith('_')) move[k] = v;
  }
  if (poseChanges) {
    for (const key of Object.keys(poseChanges)) {
      if (key !== 'all' && (!/^(0|[1-9]\d*)$/.test(key) || !move.poses[key])) {
        throw new Error(`Invalid override index ${key} for "${move.id}"`);
      }
    }
    move.poses = move.poses.map((pose, i) => {
      const next = { ...pose, ...poseChanges.all, ...poseChanges[i] };
      // null removes a now-obsolete side-specific angle or contact.
      for (const key of Object.keys(next)) if (next[key] === null) delete next[key];
      return next;
    });
  }
  return move;
};

const catalogCategories = [];
const catalogMoves = [];
const seenIds = new Set();

for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(exercisesDir, file), 'utf8'));
  const catId = raw.category?.id || path.basename(file, '.json');
  if (typeof catId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(catId) || catId === 'catalog' || outputs.has(catId)) {
    throw new Error(`Invalid or duplicate category id "${catId}" in ${file}`);
  }
  if (!Array.isArray(raw.exercises)) throw new Error(`Missing exercises in ${file}`);
  const catName = raw.category?.en || catId;
  const converted = [];

  for (const ex of raw.exercises) {
    if (typeof ex.id !== 'string' || !ex.id) throw new Error(`Missing exercise id in ${file}`);
    if (seenIds.has(ex.id)) {
      throw new Error(`Duplicate Desk Break move id "${ex.id}"`);
    }
    seenIds.add(ex.id);

    // keep the compact keys in the Posable move shape
    const move = {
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
    };
    applyOverrides(move);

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
fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [id, data] of outputs) {
  fs.writeFileSync(path.join(OUT_DIR, `${id}.json`), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

console.log(`Imported ${catalogMoves.length} Desk Break moves across ${catalogCategories.length} categories into ${path.relative(ROOT, OUT_DIR)}/`);
