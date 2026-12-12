#!/usr/bin/env node
// count diagnostic lines and affected moves separately, at normal playback speed.
import { parseArgs } from 'node:util';
import { normalizeMove } from '../dist/esm/move.js';
import { BAKE_FPS, solveMove } from '../dist/esm/solver.js';
import { playbackFrames, trackFeet } from '../dist/esm/author.js';
import { checkSolvedMove } from '../dist/esm/check.js';
import { frameRate, loadLibrary, stepCount } from './library.mjs';

const flag = { type: 'boolean' };
const { values } = parseArgs({ options: { json: flag, details: flag, footwork: flag, strict: flag, fps: { type: 'string' }, substeps: { type: 'string' }, help: flag } });
if (values.help) {
  console.log('node cli/audit.mjs [--fps 30] [--substeps n] [--strict] [--footwork] [--json | --details]');
  process.exit(0);
}
let fps, substeps;
const reports = [];
let checkedFrames = 0;
try {
  fps = frameRate(values.fps) ?? BAKE_FPS;
  substeps = stepCount(values.substeps);
  for (const move of loadLibrary().moves) {
    const solved = solveMove(normalizeMove(move), { fps });
    const frames = playbackFrames(solved, { substeps });
    const result = { category: move.category, checkedFrames: frames.length, ...checkSolvedMove({ ...solved, frames }) };
    if (values.footwork) result.footwork = trackFeet(frames);
    checkedFrames += frames.length;
    reports.push(result);
  }
} catch (error) {
  console.error(error.message);
  process.exit(2);
}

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

if (values.json) console.log(JSON.stringify({ summary, fps, substeps, checkedFrames, byCode, reports }, null, 2));
else {
  console.log(`${summary.moves} moves, ${summary.clean} clean. ${summary.errors} errors on ${summary.failed} moves, ${summary.warnings} warnings on ${summary.warned} moves.`);
  if (substeps > 1) console.log(`Checked ${checkedFrames} samples at ${fps} Hz with ${substeps} substeps per interval.`);
  if (values.footwork) {
    // one row per move. a large number on a moonwalk is a good sign.
    const rows = reports.map(({ category, moveId, footwork }) => {
      const l = footwork.footL.maxSlide, r = footwork.footR.maxSlide;
      const left = (l?.travel ?? 0) >= (r?.travel ?? 0);
      return { id: category + '/' + moveId, foot: left ? 'footL' : 'footR', ...(left ? l : r) };
    }).filter(row => row.travel > 0.001).sort((a, b) => b.travel - a.travel);
    console.log('Most travel during one floor contact · measurements only, some slides are deliberate');
    for (const row of rows.slice(0, 10)) {
      console.log(`  ${row.id} · ${row.foot} · ${(row.travel * 100).toFixed(2)} cm from ${row.start.toFixed(3)}s to ${row.end.toFixed(3)}s`);
    }
  }
  for (const [code, counts] of Object.entries(byCode)) {
    console.log(`  ${code}: ${counts.errors} errors, ${counts.warnings} warnings (${counts.moves} moves)`);
  }
}
if (summary.failed || (values.strict && summary.warned)) process.exitCode = 1;
