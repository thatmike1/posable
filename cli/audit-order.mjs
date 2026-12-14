#!/usr/bin/env node
// exercise both real layer builders and the real painter without rasterising
// millions of frames. run in its own Node process (registerHooks needs 22.15+).
import { registerHooks } from 'node:module';
import { loadLibrary } from './library.mjs';
import { LIMBS } from '../dist/esm/figure.js';

// intercept only the two looks' imports. never modify the build under test.
// this also works on older builds where a layer had no parent metadata.
const depth = new URL('../dist/esm/looks/depth.js', import.meta.url).href;
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './depth.js' && /\/looks\/(blocky|round)\.js$/.test(context.parentURL)) {
      const source = `
        export * from "${depth}";
        import { paint as original } from "${depth}";
        export function paint(ctx, parts, ...args) { ctx.record(parts, original, args); }
      `;
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
    }
    return next(specifier, context);
  },
});
const { solveMove, normalizeMove, createCamera, boundsForView, defaultViewFor, VIEW_PRESETS,
  roundLook, blockyLook } = await import('../dist/esm/index.js');
hook.deregister();

const noop = () => {};
const gradient = () => ({ addColorStop: noop });
globalThis.Path2D = class {
  addPath() {} moveTo() {} lineTo() {} bezierCurveTo() {} arc() {} closePath() {} rect() {}
};
const ctx = {
  save: noop, restore: noop, beginPath: noop, clip: noop, fill: noop, stroke: noop, fillRect: noop,
  translate: noop, scale: noop, createLinearGradient: gradient, createRadialGradient: gradient,
  record(parts, paint, args) {
    const order = [];
    for (const layer of parts) layer.draw = () => order.push(layer);
    paint(this, parts, ...args);
    this.order = order;
  },
};

function attachments(look, move, frame, camera) {
  const { fk, focus, planted } = frame;
  ctx.order = undefined;
  look.render(ctx, { width: camera.width, height: camera.height, dpr: 1, move, frame, fk,
    camera, focus, planted, seated: move.seated, face: null });
  const order = ctx.order;
  return LIMBS.map(({ upper, mid, kind }) => {
    const a = camera.project(fk.worldPos[upper]), b = camera.project(fk.worldPos[mid]);
    const child = order.findIndex(({ span }) => span && span.a.x === a.x && span.a.y === a.y &&
      span.b.x === b.x && span.b.y === b.y);
    const parent = order.findIndex(layer => layer.joint === (kind === 'leg' ? 'pelvis' : 'chest'));
    if (child < 0 || parent < 0) throw Error(`Missing ${upper} or its parent in ${move.id}`);
    return child > parent;
  });
}

const keys = process.argv.slice(2);
const moves = loadLibrary().moves.filter(m => !keys.length || keys.includes(m.id) || keys.includes(m.category + '/' + m.id));
if (!moves.length) throw Error('No matching moves');
let samples = 0, swaps = 0;
const failures = [];
for (const raw of moves) {
  const solved = solveMove(normalizeMove(raw));
  const auto = defaultViewFor(solved);
  for (const mode of ['auto', 'turn', ...Object.keys(VIEW_PRESETS)]) {
    const preset = mode !== 'auto' && mode !== 'turn';
    const view = preset ? mode : auto;
    if (view === 'hands') continue; // the isolated wrists have no shoulders or hips
    const angles = mode === 'focus' ? solved.move.camera ?? VIEW_PRESETS[auto] : preset ? undefined : solved.move.camera;
    const options = { width: 480, height: 360, view, angles, bounds: boundsForView(solved, view) };
    const fixed = createCamera(options);
    const tracks = [roundLook, blockyLook].map(look => ({ look, swaps: 0 }));
    for (const frame of solved.frames) {
      const camera = mode === 'turn'
        ? createCamera({ ...options, azimuthOffsetDeg: 360 * frame.time / solved.duration }) : fixed;
      for (const track of tracks) {
        const next = attachments(track.look, solved.move, frame, camera);
        track.first ??= next;
        track.swaps += next.filter((front, i) => track.last && front !== track.last[i]).length;
        track.last = next;
        samples++;
      }
    }
    for (const track of tracks) {
      if (solved.move.loop) track.swaps += track.first.filter((front, i) => front !== track.last[i]).length;
      swaps += track.swaps;
      if (track.swaps) failures.push({ move: raw.category + '/' + raw.id, mode, look: track.look.id, swaps: track.swaps });
    }
  }
}
console.log(`${moves.length} moves, ${samples} body frames, ${swaps} whole-limb order swaps.`);
if (swaps) {
  console.table(failures.sort((a, b) => b.swaps - a.swaps).slice(0, 20));
  process.exitCode = 1;
}
