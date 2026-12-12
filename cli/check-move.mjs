#!/usr/bin/env node
// check the same build the sheet will draw, including when invoked outside the repository.
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, readMove } from './library.mjs';

const usage = 'node cli/check-move.mjs <move.json> [--id id] [--look blocky|round] [--palette id] [--out file.png] [--no-sheet] [--json]';

async function main() {
  const string = { type: 'string' }, flag = { type: 'boolean' };
  const { positionals, values: args } = parseArgs({
    options: { id: string, look: string, palette: string, out: string, json: flag, 'no-sheet': flag, help: flag },
    allowPositionals: true,
  });
  if (args.help) return console.log(usage);
  if (positionals.length !== 1) throw new Error(usage);
  const raw = readMove(resolve(positionals[0]), args.id);
  if (!args['no-sheet']) {
    execFileSync(process.execPath, [join(ROOT, 'cli/build-bundle.mjs')], { stdio: 'pipe' });
  }
  const api = await import('../dist/esm/index.js');
  const move = api.normalizeMove(raw);
  const look = args.look ?? api.DEFAULT_LOOK;
  if (!api.listLooks().some((l) => l.id === look)) throw new Error('Unknown look: ' + look);
  if (args.palette && !api.getPalette(args.palette)) throw new Error('Unknown palette: ' + args.palette);
  const solved = api.solveMove(move);
  const report = api.checkSolvedMove(solved);
  let contactSheet = null;
  let schedule;
  if (!args['no-sheet']) {
    const { renderSheet } = await import('./sheet.mjs');
    const stem = move.id.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 100);
    contactSheet = args.out ? resolve(args.out) : join(ROOT, '.check', `${stem}-${look}.png`);
    const primaryView = api.defaultViewFor(solved);
    schedule = await renderSheet({
      raw, solved, report, look, palette: args.palette, output: contactSheet,
      primaryView, secondaryView: api.secondaryViewFor(primaryView),
    });
  }
  if (args.json) {
    console.log(JSON.stringify({ ...report, contactSheet, schedule }, null, 2));
  } else {
    const m = report.metrics;
    console.log(`[${report.ok ? 'PASS' : 'FAIL'}] ${move.name} (${move.id}) — ${report.duration}s, ${report.poseCount} poses`);
    console.log(`  metrics: stretch=${m.maxBoneStretchCm}cm, floorMin=${m.lowestFloorCm}cm, maxJump=${m.maxStepJumpDeg}°, loopSeam=${m.loopSeamDeg}°/${m.loopSeamCm}cm`);
    for (const [bone, { maxSlideCm, maxLiftCm }] of Object.entries(m.contacts)) {
      console.log(`  contact ${bone}: maxSlide=${maxSlideCm}cm, maxLift=${maxLiftCm}cm`);
    }
    for (const e of report.errors) console.log(`  ERROR [${e.code}]: ${e.message}`);
    for (const w of report.warnings) console.log(`  WARN  [${w.code}]: ${w.message}`);
    if (contactSheet) console.log(`  contact sheet: ${contactSheet}`);
  }
  process.exitCode = report.ok ? 0 : 1;
}

try {
  await main();
} catch (error) {
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ok: false, error: error.message }));
  else console.error(error.message);
  process.exitCode = 2;
}
