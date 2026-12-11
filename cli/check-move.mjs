#!/usr/bin/env node
// Agent-first check command: validates a move JSON, runs physical & contact checks,
// and renders a labelled multi-angle contact sheet PNG using headless Chromium.
//
// Usage:
//   node cli/check-move.mjs <move.json> [--id <move-id>] [--look blocky|round] [--out <file.png>] [--json]

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { normalizeMove } from '../src/move.js';
import { solveMove } from '../src/solver.js';
import { checkSolvedMove } from '../src/check.js';
import { defaultViewFor, secondaryViewFor } from '../src/camera.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { file: null, id: null, look: 'blocky', palette: null, out: null, json: false, noSheet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--id') args.id = argv[++i];
    else if (a === '--look') args.look = argv[++i];
    else if (a === '--palette') args.palette = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--json') args.json = true;
    else if (a === '--no-sheet') args.noSheet = true;
    else if (!a.startsWith('-')) args.file = a;
  }
  return args;
}

function loadRawMove(filePath, moveId) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  // Support single move file OR category file with `exercises` / `moves` array
  const list = Array.isArray(raw.exercises) ? raw.exercises : Array.isArray(raw.moves) ? raw.moves : null;
  if (list) {
    if (!moveId) {
      throw new Error(`File "${filePath}" contains ${list.length} moves; pass --id <move-id>`);
    }
    const found = list.find((m) => m.id === moveId);
    if (!found) {
      throw new Error(`Move id "${moveId}" not found in "${filePath}"`);
    }
    return found;
  }
  return raw;
}

function findChromium() {
  const candidates = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', 'chromium'];
  for (const c of candidates) {
    if (c.startsWith('/') && fs.existsSync(c)) return c;
  }
  return 'chromium';
}

function buildSampleSchedule(solved) {
  // Primary row: every pose + midpoint between consecutive poses (capped at 10 tiles for readability)
  const poses = solved.poseTimes;
  const primary = [];
  for (let i = 0; i < poses.length; i++) {
    primary.push({ time: poses[i].time, tag: `${poses[i].label} (${poses[i].time.toFixed(2)}s)` });
    if (i < poses.length - 1) {
      const midT = (poses[i].holdEnd + poses[i + 1].time) * 0.5;
      if (midT - poses[i].time > 0.12) {
        primary.push({ time: midT, tag: `mid ${i + 1}->${i + 2} (${midT.toFixed(2)}s)` });
      }
    }
  }
  // Keep at most 10 primary frames (always include all key poses first)
  const primaryTrimmed = primary.length <= 10
    ? primary
    : poses.map((p) => ({ time: p.time, tag: `${p.label} (${p.time.toFixed(2)}s)` })).slice(0, 10);

  // Secondary angle row: up to 4 key poses to reveal depth flaws
  const step = Math.max(1, Math.floor(poses.length / 4));
  const secondary = [];
  for (let i = 0; i < poses.length && secondary.length < 4; i += step) {
    secondary.push({ time: poses[i].time, tag: `${poses[i].label} (${poses[i].time.toFixed(2)}s)` });
  }
  return { primary: primaryTrimmed, secondary };
}

function renderContactSheetPng(moveObj, solved, report, lookId, paletteId, outPath) {
  // always rebuild: a sheet drawn from a stale dist shows the old look, not the source being checked
  const bundlePath = path.join(ROOT, 'dist', 'figure-player.js');
  execFileSync(process.execPath, [path.join(ROOT, 'cli', 'build-bundle.mjs')], { stdio: 'pipe' });
  const bundleCode = fs.readFileSync(bundlePath, 'utf8');
  const schedule = buildSampleSchedule(solved);
  const primaryView = defaultViewFor(solved);
  const secondaryView = secondaryViewFor(primaryView);

  const cols = Math.min(5, Math.max(2, schedule.primary.length));
  const primaryRows = Math.ceil(schedule.primary.length / cols);
  const cellW = 240;
  const cellH = 180;
  const gap = 12;
  const pad = 20;
  const headerH = 74;
  const secHeaderH = 32;
  const totalW = pad * 2 + cols * cellW + (cols - 1) * gap;
  const totalH =
    pad * 2 +
    headerH +
    primaryRows * (cellH + 26 + gap) +
    secHeaderH +
    (cellH + 26) +
    24;

  const statusColor = report.ok ? '#117a3b' : '#c62828';
  const statusText = report.ok
    ? `PASS · ${report.warnings.length} warning(s)`
    : `FAIL · ${report.errors.length} error(s), ${report.warnings.length} warning(s)`;

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: ${totalW}px;
    background: #ffffff;
    color: #1a1f28;
    font-family: system-ui, -apple-system, sans-serif;
    padding: ${pad}px;
  }
  .hdr {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 14px;
    padding-bottom: 10px;
    border-bottom: 1px solid #e2e8f0;
  }
  .title { font-size: 18px; font-weight: 700; }
  .meta { font-size: 12px; color: #525d6d; margin-top: 3px; }
  .badge {
    font-size: 12px;
    font-weight: 700;
    color: ${statusColor};
    background: ${report.ok ? '#e8f5ee' : '#fdecea'};
    padding: 4px 10px;
    border-radius: 999px;
  }
  .section { font-size: 12px; font-weight: 600; color: #475569; margin: 10px 0 8px; text-transform: uppercase; letter-spacing: 0.04em; }
  .grid {
    display: grid;
    grid-template-columns: repeat(${cols}, ${cellW}px);
    gap: ${gap}px;
  }
  .tile { display: flex; flex-direction: column; gap: 4px; }
  .tile canvas { width: ${cellW}px; height: ${cellH}px; border-radius: 8px; border: 1px solid #e2e8f0; display: block; }
  .cap { font-size: 11px; color: #334155; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="title">${escapeHtml(solved.move.name)} <span style="font-weight:400;color:#64748b">(${escapeHtml(solved.move.id)})</span></div>
      <div class="meta">look: ${escapeHtml(lookId)} · primary view: ${escapeHtml(primaryView)} · duration: ${report.duration}s · stretch: ${report.metrics.maxBoneStretchCm} cm · floor min: ${report.metrics.lowestFloorCm} cm</div>
    </div>
    <div class="badge">${escapeHtml(statusText)}</div>
  </div>
  <div class="section">Primary view (${escapeHtml(primaryView)}) — key poses & midpoints</div>
  <div class="grid" id="primary"></div>
  <div class="section">Depth check view (${escapeHtml(secondaryView)})</div>
  <div class="grid" id="secondary"></div>
  <script>${bundleCode}</script>
  <script>
    const rawMove = ${JSON.stringify(moveObj)};
    const schedule = ${JSON.stringify(schedule)};
    const solved = FigurePlayer.solveMove(FigurePlayer.normalizeMove(rawMove));
    function fill(containerId, items, viewName) {
      const el = document.getElementById(containerId);
      for (const item of items) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        const c = document.createElement('canvas');
        FigurePlayer.renderFrameToCanvas(c, solved, {
          time: item.time,
          look: ${JSON.stringify(lookId)},
          palette: ${JSON.stringify(paletteId)},
          view: viewName,
          width: ${cellW},
          height: ${cellH},
          dpr: 2,
        });
        const cap = document.createElement('div');
        cap.className = 'cap';
        cap.textContent = item.tag;
        tile.append(c, cap);
        el.appendChild(tile);
      }
    }
    fill('primary', schedule.primary, ${JSON.stringify(primaryView)});
    fill('secondary', schedule.secondary, ${JSON.stringify(secondaryView)});
  </script>
</body>
</html>`;

  const tmpDir = fs.mkdtempSync(path.join('/tmp', 'fp-sheet-'));
  const htmlPath = path.join(tmpDir, 'sheet.html');
  const profileDir = path.join(tmpDir, 'chrome');
  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  try {
    execFileSync(
      findChromium(),
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        `--user-data-dir=${profileDir}`,
        `--window-size=${totalW},${totalH}`,
        '--hide-scrollbars',
        `--screenshot=${outPath}`,
        `file://${htmlPath}`,
      ],
      {
        env: { ...process.env, TMPDIR: '/tmp', XDG_RUNTIME_DIR: '/tmp' },
        stdio: 'pipe',
      }
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const args = parseArgs(process.argv.slice(2));
if (!args.file) {
  console.error('Usage: node cli/check-move.mjs <move.json> [--id <move-id>] [--look blocky|round] [--out <sheet.png>] [--json]');
  process.exit(2);
}

const resolvedFile = path.resolve(args.file);
const rawMove = loadRawMove(resolvedFile, args.id);
const normalized = normalizeMove(rawMove);
const solved = solveMove(normalized);
const report = checkSolvedMove(solved);

let sheetPath = null;
if (!args.noSheet) {
  sheetPath = args.out
    ? path.resolve(args.out)
    : path.join(ROOT, '.check', `${normalized.id}-${args.look}.png`);
  renderContactSheetPng(rawMove, solved, report, args.look, args.palette, sheetPath);
}

if (args.json) {
  console.log(JSON.stringify({ ...report, contactSheet: sheetPath }, null, 2));
} else {
  const status = report.ok ? 'PASS' : 'FAIL';
  console.log(`[${status}] ${normalized.name} (${normalized.id}) — ${report.duration}s, ${report.poseCount} poses`);
  console.log(`  metrics: stretch=${report.metrics.maxBoneStretchCm}cm, floorMin=${report.metrics.lowestFloorCm}cm, maxJump=${report.metrics.maxStepJumpDeg}°, loopSeam=${report.metrics.loopSeamDeg}°`);
  if (Object.keys(report.metrics.contacts).length > 0) {
    for (const [bone, m] of Object.entries(report.metrics.contacts)) {
      console.log(`  contact ${bone}: maxSlide=${m.maxSlideCm}cm, maxLift=${m.maxLiftCm}cm`);
    }
  }
  for (const e of report.errors) {
    console.log(`  ERROR [${e.code}]: ${e.message}`);
  }
  for (const w of report.warnings) {
    console.log(`  WARN  [${w.code}]: ${w.message}`);
  }
  if (sheetPath) {
    console.log(`  contact sheet: ${sheetPath}`);
  }
}

process.exit(report.ok ? 0 : 1);
