#!/usr/bin/env node
// Zero-dependency deterministic bundler: compiles src/*.js into a single-file
// classic script `dist/posable.js` that works from file:// with no server.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Ordered dependency graph (topological)
const MODULE_FILES = [
  'src/math.js',
  'src/figure.js',
  'src/body.js',
  'src/move.js',
  'src/solver.js',
  'src/camera.js',
  'src/check.js',
  'src/looks/primitives.js',
  'src/looks/faces.js',
  'src/looks/blocky.js',
  'src/looks/round.js',
  'src/looks/index.js',
  'src/player.js',
];

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s*\{[\s\S]*?\};?\s*$/gm, '')
    .replace(/^export\s+(const|let|var|function|class)\s+/gm, '$1 ')
    // Strip pure comment lines and blank lines for lean static bundle weight
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\/\*\*[\s\S]*?\*\//g, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/^[ \t]+/gm, ' ');
}

const chunks = [];
for (const rel of MODULE_FILES) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  const raw = fs.readFileSync(abs, 'utf8');
  chunks.push(`// --- ${rel} ---\n${stripModuleSyntax(raw).trim()}`);
}

const exportedApi = `
  return {
    BONE_NAMES,
    BONE_OFFSETS,
    BONE_PARENTS,
    FIGURE_HEIGHT,
    JOINT_LIMITS,
    REST_JOINTS,
    SEAT_HEIGHT,
    SEGMENT_LENGTHS,
    DEFAULT_REST_POSE,
    BAKE_FPS,
    VIEW_PRESETS,
    evaluateFK,
    figureBounds,
    expandPose,
    normalizeMove,
    solveMove,
    solveTwoBoneIK,
    checkSolvedMove,
    createCamera,
    defaultViewFor,
    secondaryViewFor,
    DEFAULT_LOOK,
    PALETTES,
    PALETTE_KEYS,
    getPalette,
    listPalettes,
    registerPalette,
    DEFAULT_FACE,
    getFace,
    listFaces,
    registerFace,
    registerLook,
    getLook,
    listLooks,
    mountPlayer,
    renderFrameToCanvas,
  };
`;

const bundle = `/* posable v0.1.0 — zero-dependency static browser bundle (MIT) */
(function (global) {
  'use strict';

${chunks.join('\n\n')}

${exportedApi}
})(typeof window !== 'undefined' ? window : globalThis);
`;

// Attach cleanly to global.Posable
const finalCode = bundle.replace(
  '/* posable v0.1.0 — zero-dependency static browser bundle (MIT) */\n(function (global) {',
  '/* posable v0.1.0 — zero-dependency static browser bundle (MIT) */\nvar Posable = (function (global) {'
).replace(
  '})(typeof window !== \'undefined\' ? window : globalThis);',
  '})(typeof window !== \'undefined\' ? window : globalThis);\nif (typeof window !== \'undefined\') window.Posable = Posable;\nif (typeof globalThis !== \'undefined\') globalThis.Posable = Posable;'
);

const distDir = path.join(ROOT, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const outFile = path.join(distDir, 'posable.js');
fs.writeFileSync(outFile, finalCode, 'utf8');

const rawBytes = Buffer.byteLength(finalCode, 'utf8');
const gzBytes = zlib.gzipSync(finalCode).length;
console.log(`Built ${path.relative(ROOT, outFile)}: ${(rawBytes / 1024).toFixed(1)} KB raw / ${(gzBytes / 1024).toFixed(1)} KB gzip`);

// Also build static file:// data bundle for pages/demo.html (3 custom + 435 Desk Break moves)
const customDir = path.join(ROOT, 'moves', 'custom');
const dbDir = path.join(ROOT, 'moves', 'desk-break');
if (fs.existsSync(customDir) && fs.existsSync(path.join(dbDir, 'catalog.json'))) {
  const customMoves = fs
    .readdirSync(customDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(customDir, f), 'utf8')));

  const catalog = JSON.parse(fs.readFileSync(path.join(dbDir, 'catalog.json'), 'utf8'));
  const deskBreakMoves = [];
  for (const cat of catalog.categories) {
    const d = JSON.parse(fs.readFileSync(path.join(dbDir, cat.file), 'utf8'));
    for (const m of d.moves) deskBreakMoves.push(m);
  }

  const payload = {
    attribution: catalog.attribution,
    categories: [{ id: 'custom', name: 'Custom (Mike’s stretching)' }, ...catalog.categories.map((c) => ({ id: c.id, name: c.name }))],
    moves: [...customMoves.map((m) => ({ ...m, category: 'custom' })), ...deskBreakMoves],
  };
  const dataJs = `/* Generated move library bundle for static file:// demo pages */\nwindow.POSABLE_MOVES = ${JSON.stringify(payload)};\n`;
  const dataOut = path.join(distDir, 'demo-moves.js');
  fs.writeFileSync(dataOut, dataJs, 'utf8');
  const dRaw = Buffer.byteLength(dataJs, 'utf8');
  const dGz = zlib.gzipSync(dataJs).length;
  console.log(`Built ${path.relative(ROOT, dataOut)} (${payload.moves.length} moves): ${(dRaw / 1024).toFixed(1)} KB raw / ${(dGz / 1024).toFixed(1)} KB gzip`);
}
