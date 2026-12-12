#!/usr/bin/env node
// count diagnostic lines and affected moves separately, at normal playback speed.
import { parseArgs } from 'node:util';
import { normalizeMove } from '../dist/esm/move.js';
import { BAKE_FPS, solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';
import { frameRate, loadLibrary } from './library.mjs';

const flag = { type: 'boolean' };
const { values } = parseArgs({ options: { json: flag, details: flag, strict: flag, fps: { type: 'string' }, help: flag } });
if (values.help) {
  console.log('node cli/audit.mjs [--fps 30] [--strict] [--json | --details]');
  process.exit(0);
}
let fps;
try {
  fps = frameRate(values.fps) ?? BAKE_FPS;
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
const reports = loadLibrary().moves.map((move) => ({
  category: move.category,
  ...checkSolvedMove(solveMove(normalizeMove(move), { fps })),
}));

const summary = { moves: reports.length, failed: 0, warned: 0, errors: 0, warnings: 0, clean: 0 };
const byCode = {};
for (const report of reports) {
  if (!report.ok) summary.failed++;
  if (report.warnings.length) summary.warned++;
  if (report.ok && !report.warnings.length) summary.clean++;
  const seen = new Set();
  for (const severity of ['errors', 'warnings']) {
    for (const { code, message } of report[severity]) {
      summary[severity]++;
      byCode[code] ??= { moves: 0, errors: 0, warnings: 0 };
      byCode[code][severity]++;
      if (!seen.has(code)) byCode[code].moves++;
      seen.add(code);
      if (values.details && !values.json) console.log(`${report.category}/${report.moveId} [${code}] ${message}`);
    }
  }
}

if (values.json) console.log(JSON.stringify({ summary, fps, byCode, reports }, null, 2));
else {
  console.log(`${summary.moves} moves, ${summary.clean} clean. ${summary.errors} errors on ${summary.failed} moves, ${summary.warnings} warnings on ${summary.warned} moves.`);
  for (const [code, counts] of Object.entries(byCode)) {
    console.log(`  ${code}: ${counts.errors} errors, ${counts.warnings} warnings (${counts.moves} moves)`);
  }
}
if (summary.failed || (values.strict && summary.warned)) process.exitCode = 1;
