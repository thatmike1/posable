import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inBrowser } from './browser.mjs';
import { ROOT } from './library.mjs';

// measure from the end of each hold. the last motion of a loop goes back to pose 0.
export function sampleSchedule(solved, inspectTime) {
  const { poseTimes, duration, move } = solved;
  const primary = [];
  const secondary = [];
  for (const [i, pose] of poseTimes.entries()) {
    const label = pose.label === `Pose ${i + 1}` ? `Pose [${i}]` : `[${i}] · ${pose.label}`;
    const item = { time: pose.time, label, pose: i };
    primary.push(item);
    secondary.push(item);
    const next = (i + 1) % poseTimes.length;
    if ((!pose.via && poseTimes.length === 1) || (!next && !move.loop)) continue;
    const end = next ? poseTimes[next].time : duration;
    let start = pose.holdEnd;
    for (const [j, point] of (pose.via ?? []).entries()) {
      const { time } = point;
      const label = `[${i}] via [${j}]` + (point.autoLabel ? '' : ' · ' + point.label);
      const via = { time, label, from: i, via: j, to: next };
      primary.push({ time: (start + time) / 2, label: 'Into · ' + label, from: i, to: next }, via);
      secondary.push(via);
      start = time;
    }
    primary.push({
      time: (start + end) / 2,
      label: `Between [${i}] and [${next}]${next ? '' : ' · return'}`,
      from: i, to: next,
    });
  }
  if (inspectTime !== undefined) {
    for (const row of [primary, secondary]) {
      const index = row.findIndex(item => Math.abs(item.time - inspectTime) < 1e-5);
      if (index >= 0) row[index] = { ...row[index], inspect: true };
      else {
        row.push({ time: inspectTime, label: solved.sampleAt(inspectTime).label, inspect: true });
        row.sort((a, b) => a.time - b.time);
      }
    }
  }
  return { primary, secondary };
}

const sheet = `<!doctype html>
<meta charset="utf-8">
<style>
* { box-sizing: border-box }
body { margin: 0; padding: 18px; background: #fff; color: #24202b; font: 14px/1.35 system-ui, sans-serif }
header { display: flex; align-items: baseline; gap: 16px; justify-content: space-between }
h1 { margin: 0; font-size: 19px; overflow-wrap: anywhere }
h2 { font-size: 15px; margin: 18px 0 8px; border-top: 1px solid #d5ced4; padding-top: 9px }
strong { flex: none; font-weight: 650 }
p { margin: 4px 0; overflow-wrap: anywhere; color: #554f58 }
section { display: grid; grid-template-columns: repeat(var(--columns),240px); gap: 12px }
figure { margin: 0; min-width: 0 }
figure.inspect canvas { outline: 3px solid #944667; outline-offset: 1px }
figure.inspect figcaption { color: #773455; font-weight: 650 }
figcaption { display: flex; gap: 6px; justify-content: space-between; padding-top: 4px; font-size: 12px }
time { flex: none; color: #554f58; font-variant-numeric: tabular-nums }
span { overflow-wrap: anywhere }
canvas { display: block; width: 240px; height: 180px }
</style>
<header><h1></h1><strong></strong></header>
<p></p>
`;

export async function renderSheet({ raw, solved, report, look, palette, time, output, primaryView, secondaryView }) {
  const schedule = sampleSchedule(solved, time);
  const columns = Math.min(5, Math.max(2, schedule.primary.length));
  mkdirSync(dirname(output), { recursive: true });
  await inBrowser(async (context) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 36 + columns * 240 + (columns - 1) * 12, height: 320 });
    await page.setContent(sheet);
    await page.addScriptTag({ path: join(ROOT, 'dist/posable.js') });
    await page.evaluate(({ raw, fps, report, look, palette, schedule, primaryView, secondaryView, columns }) => {
      const solved = Posable.solveMove(Posable.normalizeMove(raw), { fps });
      const heading = document.querySelector('h1');
      heading.textContent = solved.move.name;
      const status = document.querySelector('strong');
      status.style.color = !report.ok ? '#ae173f' : report.warnings.length ? '#815107' : '#166432';
      status.textContent = `${report.ok ? 'PASS' : 'FAIL'} · ${report.errors.length} errors · ${report.warnings.length} warnings`;
      document.querySelector('p').textContent =
        `${solved.move.id} · ${look} · ${fps} Hz · ${report.duration}s · stretch ${report.metrics.maxBoneStretchCm} cm · lowest point ${report.metrics.lowestFloorCm} cm`;
      document.body.style.setProperty('--columns', columns);
      for (const [title, view, items] of [
        ['Poses and transitions', primaryView, schedule.primary],
        ['Depth check', secondaryView, schedule.secondary],
      ]) {
        const h = document.createElement('h2');
        const angles = items === schedule.primary && solved.move.camera;
        h.textContent = title + ' · ' + view;
        if (angles) h.textContent += ` · ${angles.azimDeg}° around, ${angles.elevDeg}° up`;
        const grid = document.createElement('section');
        document.body.append(h, grid);
        for (const item of items) {
          const tile = document.createElement('figure');
          const canvas = document.createElement('canvas');
          Posable.renderFrameToCanvas(canvas, solved, {
            time: item.time, look, palette, view: angles ? 'auto' : view, width: 240, height: 180, dpr: 2,
          });
          const caption = document.createElement('figcaption');
          const label = document.createElement('span');
          const time = document.createElement('time');
          if (item.inspect) tile.className = 'inspect';
          label.textContent = (item.inspect ? 'Inspect · ' : '') + item.label;
          time.textContent = item.time.toFixed(2) + 's';
          caption.append(label, time);
          tile.append(canvas, caption);
          grid.append(tile);
        }
      }
    }, { raw, fps: solved.fps, report, look, palette, schedule, primaryView, secondaryView, columns });
    await page.screenshot({ path: output, type: 'png', fullPage: true });
  });
  return { ...schedule, primaryView, secondaryView };
}
