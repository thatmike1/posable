#!/usr/bin/env node
// render the real classic player at exact times. no wall clock, display, server or audio.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { parseArgs } from 'node:util';
import { DEFAULT_LOOK } from '../dist/esm/looks/index.js';
import { inBrowser } from './browser.mjs';
import { ROOT, byId, frameRate, loadLibrary, loadMove, sampleTime } from './library.mjs';

const usage = `node cli/render.mjs <[category/]id | file.json> [--id id] --out <file.mp4|file.png>
node cli/render.mjs --all [--strict] [--look both] [--fps 12] [--json]
node cli/render.mjs <[category/]id | file.json> --strict [--look both] [--json]
  --time seconds   still time, defaulting to the defining pose
  --pose index     still at this zero-based pose instead
  --via index      select a zero-based waypoint after --pose
  --look name      round, blocky or both (default: ${DEFAULT_LOOK}, both for playback checks)
  --palette name   e.g. sandstone
  --view name      auto (default) or a preset. repeat to see several angles side by side
  --size WxH       even pixels per figure, default 480x360 (240x180 for --all)
  --fps N          frames per second, default 24 (12 for --all)
  --before source  show a library id or move file on the left, or use a built checkout for the same id
  --strict         check playback without saving, exit 1 if any selected look stays still
  --json           print a machine-readable report`;

function options() {
  const string = { type: 'string' }, flag = { type: 'boolean' };
  const { values: args, positionals } = parseArgs({
    options: { id: string, look: string, view: { type: 'string', multiple: true }, palette: string, size: string,
      time: string, pose: string, via: string, fps: string, out: string, before: string, all: flag, strict: flag, json: flag, help: flag },
    allowPositionals: true,
  });
  if (args.help) return null;
  const checkPlayback = args.all || args.strict;
  if ((args.all ? positionals.length || args.id : positionals.length !== 1) ||
      (checkPlayback ? args.out || args.before : !args.out)) {
    throw new Error(usage);
  }
  const [key] = positionals;
  if (args.before === '') throw new Error('--before needs a library id, move file or built checkout');
  const ext = checkPlayback ? '' : extname(args.out).toLowerCase();
  if (!checkPlayback && !['.png', '.mp4'].includes(ext)) throw new Error('Use .png or .mp4 for --out');
  if ((args.time !== undefined || args.pose !== undefined || args.via !== undefined) && ext !== '.png') {
    throw new Error('--time, --pose and --via need .png output');
  }
  const size = args.size ?? (checkPlayback ? '240x180' : '480x360');
  const [width, height] = size.split('x').map(Number);
  if (!/^\d+x\d+$/.test(size) || [width, height].some((v) => v < 32 || v > 4096 || v % 2)) {
    throw new Error('--size needs even dimensions between 32 and 4096');
  }
  const fps = frameRate(args.fps) ?? (checkPlayback ? 12 : 24);
  const look = args.look ?? (checkPlayback ? 'both' : DEFAULT_LOOK);
  if (!['blocky', 'round', 'both'].includes(look)) throw new Error('Unknown look: ' + look);
  const moves = args.all ? loadLibrary().moves : [loadMove(key, args.id)];
  const views = args.view ?? ['auto'];
  const columns = views.length * (args.before ? 2 : 1);
  if (width * columns > 8192) throw new Error('Output exceeds 8192 pixels across. Use a smaller --size or fewer views');
  let before, baseline;
  if (args.before) {
    if (existsSync(args.before) && statSync(args.before).isDirectory()) {
      baseline = resolve(args.before);
      const { id, category } = moves[0];
      if (!id) throw new Error('Comparing with a checkout needs an id on the draft move');
      before = byId(loadLibrary(baseline).moves, category ? `${category}/${id}` : id);
    } else {
      before = loadMove(args.before);
      if (!before || typeof before !== 'object') throw new Error('--before must name a move');
    }
  }
  return { ...args, checkPlayback, moves, before, baseline, ext, fps, width, height, views, columns,
    looks: look === 'both' ? ['blocky', 'round'] : [look] };
}

// keep the previous video until the last frame has been encoded. a sibling
// temporary directory keeps the final rename on the same filesystem.
async function encode(file, fps, frames) {
  const scratch = mkdtempSync(join(dirname(resolve(file)), '.posable-'));
  try {
    const output = join(scratch, 'cycle.mp4');
    await encodeCycle(output, fps, frames);
    renameSync(output, file);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

async function encodeCycle(file, fps, frames) {
  const child = spawn('ffmpeg', [
    '-v', 'error', '-nostdin', '-y', '-f', 'image2pipe', '-framerate', String(fps),
    '-c:v', 'png', '-i', '-', '-an', '-c:v', 'libx264', '-threads', '2',
    '-pix_fmt', 'yuv420p', '-crf', '16', '-movflags', '+faststart', resolve(file),
  ], { stdio: ['pipe', 'ignore', 'inherit'] });
  const result = once(child, 'close');
  try {
    const [[code]] = await Promise.all([result, pipeline(frames, child.stdin)]);
    if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  } finally {
    if (child.exitCode === null) child.kill();
  }
}

// evaluated inside Chromium. all move data crosses the boundary as values.
function prepare({ raw, before, looks, width, height, palette, views, fps, checkPlayback }) {
  const pairs = before ? [[window.before ?? Posable, before], [Posable, raw]] : [[Posable, raw]];
  const output = document.createElement('canvas');
  output.width = width * pairs.length * views.length;
  output.height = height * looks.length;
  const ctx = output.getContext('2d');
  const tile = document.createElement('canvas');
  const inputs = pairs.map(([api, move]) => {
    if (palette && !api.getPalette(palette)) throw new Error('Unknown palette: ' + palette);
    for (const view of views) {
      if (view !== 'auto' && !Object.hasOwn(api.VIEW_PRESETS, view)) throw new Error('Unknown view: ' + view);
    }
    const normalized = api.normalizeMove(move);
    if (normalized.schemaErrors.length) throw new Error(normalized.schemaErrors.join('\n'));
    return { api, solved: api.solveMove(normalized) };
  });
  const columns = views.flatMap(view => inputs.map(input => ({
    ...input, view: view === 'auto' ? undefined : view,
  })));
  const { solved } = inputs.at(-1);
  const duration = solved.duration;
  const draw = (t) => {
    for (const [i, { api, solved: s, view }] of columns.entries()) {
      for (const [j, look] of looks.entries()) {
        const frame = api.renderFrameToCanvas(tile, s, {
          time: t * s.duration / duration, look, palette, view, width, height, dpr: 1,
        });
        if (!Object.values(frame.fk.worldPos).every((p) => p.every(Number.isFinite))) {
          throw new Error(`non-finite joint at ${t}s`);
        }
        ctx.drawImage(tile, i * width, j * height);
      }
    }
  };
  const count = Math.max(2, Math.round(duration * fps));
  const at = (i) => i * duration / (solved.move.loop ? count : count - 1);
  if (checkPlayback) {
    // sample scaled pixels throughout playback so a frozen or missing look is visible in the report.
    const thumb = document.createElement('canvas');
    thumb.width = 48 * views.length;
    thumb.height = 36 * looks.length;
    const small = thumb.getContext('2d', { willReadFrequently: true });
    const seen = looks.map(() => new Set());
    for (let i = 0; i < count; i++) {
      draw(at(i));
      small.drawImage(output, 0, 0, thumb.width, thumb.height);
      for (const [row, hashes] of seen.entries()) {
        const bytes = small.getImageData(0, row * 36, thumb.width, 36).data;
        let hash = 0;
        for (const b of bytes) hash = Math.imul(hash ^ b, 16777619);
        hashes.add(hash);
      }
    }
    return { count, distinct: seen.map((s) => s.size) };
  }
  window.png = (i, time) => {
    draw(time ?? at(i));
    return output.toDataURL('image/png').split(',')[1];
  };
  return { count, duration, poseTimes: solved.poseTimes, defining: solved.poseTimes[solved.move.definingPose]?.time ?? 0 };
}

async function render(context, options) {
  const { moves, before, baseline, width, height, looks, palette, views, columns, fps, ext, out, checkPlayback } = options;
  const page = await context.newPage();
  if (baseline) {
    await page.addScriptTag({ path: resolve(baseline, 'dist/posable.js') });
    await page.evaluate(() => { window.before = window.Posable; });
  }
  await page.addScriptTag({ path: join(ROOT, 'dist/posable.js') });
  if (out) mkdirSync(dirname(resolve(out)), { recursive: true });
  const results = [];
  for (const raw of moves) {
    const info = await page.evaluate(prepare, { raw, before, looks, width, height, palette, views, fps, checkPlayback })
      .catch((error) => { throw new Error(`${raw.category || 'move'}/${raw.id}: ${error.message}`); });
    const png = async (i, t) => Buffer.from(await page.evaluate(([i, t]) => window.png(i, t), [i, t]), 'base64');
    const time = ext === '.png' ? sampleTime(options, info) ?? info.defining : undefined;
    if (ext === '.png') writeFileSync(out, await png(0, time));
    if (ext === '.mp4') {
      async function* frames() {
        for (let i = 0; i < info.count; i++) yield await png(i);
      }
      await encode(out, fps, frames());
    }
    results.push({ id: raw.id, category: raw.category, time, samples: ext === '.png' ? 1 : info.count, distinct: info.distinct });
  }
  const staticMoves = results.filter((m) => m.distinct?.includes(1))
    .map(m => (m.category ? m.category + '/' : '') + (m.id || '(untitled)'));
  if (options.strict && staticMoves.length) process.exitCode = 1;
  const samples = results.reduce((sum, r) => sum + r.samples, 0);
  const summary = `${moves.length} moves, ${samples} samples per look (${looks.join(', ')})`;
  if (options.json) console.log(JSON.stringify({ looks, views, samples, staticMoves, results }));
  else if (checkPlayback) console.log(`${summary}. Static in at least one look: ${staticMoves.join(', ') || 'none'}`);
  else console.log(`${out} · ${results[0].samples} frames · ${width * columns}x${height * looks.length}`);
}

try {
  const opts = options();
  if (opts) await inBrowser((context) => render(context, opts));
  else console.log(usage);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
