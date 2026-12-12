#!/usr/bin/env node
// check the same build the sheet will draw, including when invoked outside the repository.
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, frameRate, loadMove, sampleTime, stepCount } from './library.mjs';

const usage = `node cli/check-move.mjs <[category/]id | file.json> [--id id] [--pose index [--via index] | --time seconds]
  [--fps 30] [--look blocky|round] [--palette id] [--out file.png] [--no-sheet] [--json]
  --strict         fail on warnings too
  --substeps n     split each baked interval into n steps to check playback between frames
  --footwork       measure each shoe's lift and travel on the floor
  --track point    measure a point over the full move, e.g. toeL
  --track p,q      measure p relative to q, e.g. palmL,kneeL
  --track p,a,b    measure p relative to segment a to b, e.g. palmL,kneeL,legL
  --track a,b,c,d  measure the gap between segments a to b and c to d`;

async function main() {
  const string = { type: 'string' }, flag = { type: 'boolean' };
  const { positionals, values: args } = parseArgs({
    options: { id: string, pose: string, via: string, time: string, fps: string, substeps: string, look: string, palette: string, out: string,
      track: { type: 'string', multiple: true }, footwork: flag, strict: flag, json: flag, 'no-sheet': flag, help: flag },
    allowPositionals: true,
  });
  if (args.help) return console.log(usage);
  if (positionals.length !== 1) throw new Error(usage);
  if (args.out && args['no-sheet']) throw new Error('Choose --out or --no-sheet');
  const fps = frameRate(args.fps);
  const substeps = stepCount(args.substeps);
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
  const { measure, playbackFrames, trackPoint, trackGap, trackFeet } = await import('../dist/esm/author.js');
  const frames = playbackFrames(solved, { substeps });
  const report = api.checkSolvedMove({ ...solved, frames });
  if (args.strict && report.warnings.length) report.ok = false;
  const time = sampleTime(args, solved);
  const footwork = args.footwork ? trackFeet(frames) : undefined;
  const sample = time === undefined ? undefined : measure(solved.sampleAt(time));
  const tracks = args.track?.map(spec => {
    const names = spec.split(',').map(p => p.trim());
    if (names.some(p => !p) || names.length > 4) throw new Error('--track needs one to four point names');
    if (names.length === 4) return trackGap(frames, names.slice(0, 2), names.slice(2));
    return trackPoint(frames, names[0], names.length === 3 ? names.slice(1) : names[1]);
  });
  let contactSheet = null;
  let schedule;
  if (!args['no-sheet']) {
    const { renderSheet } = await import('./sheet.mjs');
    const stem = move.id.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 100);
    contactSheet = args.out ? resolve(args.out) : join(ROOT, '.check', `${stem}-${look}.png`);
    const primaryView = api.defaultViewFor(solved);
    schedule = await renderSheet({
      raw, solved, report, look, time, palette: args.palette, output: contactSheet,
      primaryView, secondaryView: api.secondaryViewFor(primaryView, move.camera),
    });
  }
  if (args.json) {
    console.log(JSON.stringify({ ...report, fps: solved.fps, substeps, checkedFrames: frames.length, poseTimes: solved.poseTimes, contactSheet, schedule, sample, tracks, footwork }, null, 2));
  } else {
    const m = report.metrics;
    console.log(`[${report.ok ? 'PASS' : 'FAIL'}] ${move.name} (${move.id}) — ${report.duration}s, ${report.poseCount} poses`);
    console.log(`  metrics: stretch=${m.maxBoneStretchCm}cm, floorMin=${m.lowestFloorCm}cm, maxJump=${m.maxStepJumpDeg}°, loopSeam=${m.loopSeamDeg}°/${m.loopSeamCm}cm`);
    const detail = substeps > 1 ? `, ${substeps} substeps, ${frames.length} samples` : '';
    console.log(`  path at ${solved.fps} Hz${detail}: largest step ${m.maxStepCm}cm, velocity change ${m.maxVelocityChange}m/s, wrist correction ${m.maxArmCorrectionCm}cm`);
    for (const [bone, { maxSlideCm, maxLiftCm }] of Object.entries(m.contacts)) {
      console.log(`  contact ${bone}: maxSlide=${maxSlideCm}cm, maxLift=${maxLiftCm}cm`);
    }
    const mark = m => `${(m.metres * 100).toFixed(2)} cm at ${m.time.toFixed(3)}s`;
    if (footwork) {
      console.log('  Footwork · measurements only, including undeclared steps');
      for (const foot of ['footL', 'footR']) {
        const { maxSlide, maxLift } = footwork[foot];
        const slide = maxSlide
          ? `${(maxSlide.travel * 100).toFixed(2)} cm on the floor from ${maxSlide.start.toFixed(3)}s to ${maxSlide.end.toFixed(3)}s`
          : 'no floor contact';
        console.log(`    ${foot} · peak lift ${mark(maxLift)} · ${slide}`);
      }
      console.log(`    ${footwork.offFloor} samples with both feet off the floor`);
      if (footwork.maxGap) console.log(`    largest balance gap from the soles alone · ${mark(footwork.maxGap)}`);
    }
    for (const t of tracks ?? []) {
      if (t.segments) {
        console.log(`  gap between ${t.segments.map(pair => pair.join(' to ')).join(' and ')}`);
        console.log(`    distance: ${mark(t.distance.min)} to ${mark(t.distance.max)}`);
        continue;
      }
      const relative = Array.isArray(t.relativeTo) ? t.relativeTo.join(' to ') : t.relativeTo;
      const label = relative ? `${t.point} relative to ${relative}` : `${t.point} in world space`;
      console.log(`  ${label} · path ${(t.travel * 100).toFixed(2)} cm`);
      for (const axis of ['x', 'y', 'z', 'distance']) {
        const key = !relative && axis === 'distance' ? 'drift' : axis;
        console.log(`    ${key}: ${mark(t[axis].min)} to ${mark(t[axis].max)}`);
      }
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
