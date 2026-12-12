#!/usr/bin/env node
// Imports Desk Break's exercise JSON library (MIT License, Shlomy Reshef)
// into normalized posable move files under moves/desk-break/.
//
// Usage:
//   node cli/import-desk-break.mjs <path-to-desk-break-repo-or-exercises-dir>

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeMove } from '../dist/esm/move.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'moves', 'desk-break');

const ATTRIBUTION = {
  source: 'desk-break',
  upstream: 'https://github.com/shlomorsh/desk-break',
  license: 'MIT',
  copyright: 'Copyright (c) 2026 Shlomy Reshef (parametric.co.il)',
};

const inputArg = process.argv[2];
if (!inputArg) {
  console.error('Usage: node cli/import-desk-break.mjs <desk-break-repo-dir>');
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

fs.mkdirSync(OUT_DIR, { recursive: true });

// local changes that survive a re-import (review #9): merged over each converted move by id
const OVERRIDES = JSON.parse(fs.readFileSync(path.join(ROOT, 'moves', 'desk-break-overrides.json'), 'utf8'));
const applyOverrides = (move) => {
  for (const [k, v] of Object.entries(OVERRIDES[move.id] || {})) {
    if (!k.startsWith('_')) move[k] = v;
  }
  return move;
};

const catalogCategories = [];
const catalogMoves = [];
const seenIds = new Set();

for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(exercisesDir, file), 'utf8'));
  const catId = raw.category?.id || path.basename(file, '.json');
  const catName = raw.category?.en || catId;
  const converted = [];

  for (const ex of raw.exercises || []) {
    if (seenIds.has(ex.id)) {
      throw new Error(`Duplicate Desk Break move id "${ex.id}"`);
    }
    seenIds.add(ex.id);

    // Keep original compact key format wrapped cleanly in posable move shape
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

    // Validate through normalizeMove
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

  const outFile = path.join(OUT_DIR, `${catId}.json`);
  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        attribution: ATTRIBUTION,
        category: { id: catId, name: catName },
        moves: converted,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  catalogCategories.push({ id: catId, name: catName, count: converted.length, file: `${catId}.json` });
}

fs.writeFileSync(
  path.join(OUT_DIR, 'catalog.json'),
  JSON.stringify(
    {
      attribution: ATTRIBUTION,
      totalMoves: catalogMoves.length,
      categories: catalogCategories,
      moves: catalogMoves,
    },
    null,
    2
  ) + '\n',
  'utf8'
);

console.log(`Imported ${catalogMoves.length} Desk Break moves across ${catalogCategories.length} categories into ${path.relative(ROOT, OUT_DIR)}/`);
