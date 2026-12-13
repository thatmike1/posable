// keep the interactive examples out of the embeddable player.
import { build } from 'esbuild';
import { compile } from './compiler.mjs';
import { ROOT, byId, loadLibrary } from './library.mjs';
import { catalogParts } from './catalog.mjs';

const library = loadLibrary();
const moves = [
  'cardio-low-impact/high-knee-march',
  'yoga/reverse-warrior-gentle',
  'strength/seated-press',
  'custom/bird-dog',
  'cardio-low-impact/skater-step-no-hop',
  'dance/dance-dab',
].map(id => byId(library.moves, id));

// include the data once. the page reads the JSON and can save the same data with the player.
const categories = library.categories.filter(c => moves.some(m => m.category === c.id));
const sample = catalogParts({ moves, categories, attribution: library.attribution });

compile('pages/tsconfig.json');
await build({
  absWorkingDir: ROOT, entryPoints: ['pages/src/landing.ts'], outdir: 'dist',
  bundle: true, format: 'iife', platform: 'browser', target: 'es2020', minify: true,
  define: { LIBRARY_SIZE: String(library.moves.length), SAMPLER: JSON.stringify(sample) },
});
