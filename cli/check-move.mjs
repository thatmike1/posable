#!/usr/bin/env node
// check the same build the sheet will draw, including when invoked outside the repository.
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, frameRate, loadMove, sampleTime } from './library.mjs';

const usage = 'node cli/check-move.mjs <[category/]id | file.json> [--id id] [--pose index | --time seconds] [--fps 30] [--look blocky|round] [--palette id] [--out file.png] [--no-sheet] [--json]';

async function main() {
  const string = { type: 'string' }, flag = { type: 'boolean' };
  const { positionals, values: args } = parseArgs({
    options: { id: string, pose: string, time: string, fps: string, look: string, palette: string, out: string, json: flag, 'no-sheet': flag, help: flag },
    allowPositionals: true,
  });
  if (args.help) return console.log(usage);
  if (positionals.length !== 1) throw new Error(usage);
  if (args.out && args['no-sheet']) throw new Error('Choose --out or --no-sheet');
  const fps = frameRate(args.fps);
  const raw = loadMove(positionals[0], args.id);
  if (!args['no-sheet']) {
    execFileSync(process.execPath, [join(ROOT, 'cli/build-bundle.mjs')], { stdio: 'pipe' });
  }
  const api = await import('../dist/esm/index.js');
  const move = api.normalizeMove(raw);
  const look = args.look ?? api.DEFAULT_LOOK;
  if (!api.listLooks().some((l) => l.id === look)) throw new Error('Unknown look: ' + look);
  if (args.palette && !api.getPalette(args.palette)) throw new Error('Unknown palette: ' + args.palette);
  const solved = api.solveMove(move, { fps });
  const report = api.checkSolvedMove(solved);
  const time = sampleTime(args, solved);
  const sample = time === undefined ? undefined
    : (await import('../dist/esm/author.js')).measure(solved.sampleAt(time));
  let contactSheet = null;
  let schedule;
  if (!args['no-sheet']) {
    const { renderSheet } = await import('./sheet.mjs');
    const stem = move.id.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 100);
    contactSheet = args.out ? resolve(args.out) : join(ROOT, '.check', `${stem}-${look}.png`);
    const primaryView = api.defaultViewFor(solved);
    schedule = await renderSheet({
      raw, solved, report, look, time, palette: args.palette, output: contactSheet,
      primaryView, secondaryView: api.secondaryViewFor(primaryView),
    });
  }
  if (args.json) {
    console.log(JSON.stringify({ ...report, fps: solved.fps, poseTimes: solved.poseTimes, contactSheet, schedule, sample }, null, 2));
  } else {
    const m = report.metrics;
    console.log(`[${report.ok ? 'PASS' : 'FAIL'}] ${move.name} (${move.id}) — ${report.duration}s, ${report.poseCount} poses`);
    console.log(`  metrics: stretch=${m.maxBoneStretchCm}cm, floorMin=${m.lowestFloorCm}cm, maxJump=${m.maxStepJumpDeg}°, loopSeam=${m.loopSeamDeg}°/${m.loopSeamCm}cm`);
    console.log(`  path at ${solved.fps} Hz: largest step ${m.maxStepCm}cm, velocity change ${m.maxVelocityChange}m/s, wrist correction ${m.maxArmCorrectionCm}cm`);
    for (const [bone, { maxSlideCm, maxLiftCm }] of Object.entries(m.contacts)) {
      console.log(`  contact ${bone}: maxSlide=${maxSlideCm}cm, maxLift=${maxLiftCm}cm`);
    }
    if (sample) {
      console.log(`  At ${sample.time.toFixed(3)}s · ${sample.label} · world metres [x, y, z]`);
      console.log('  Planted: ' + (sample.planted.join(', ') || 'none'));
      for (const [part, xyz] of Object.entries(sample.points)) {
        const lowest = sample.lowestY[part];
        const clearance = lowest === undefined ? '' : '   lowest y ' + lowest.toFixed(4);
        console.log('    ' + part.padEnd(10) + xyz.map(v => v.toFixed(4).padStart(9)).join('') + clearance);
      }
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
