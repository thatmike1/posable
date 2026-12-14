// keep the interactive examples out of the embeddable player.
import { build } from 'esbuild';
import { compile } from './compiler.mjs';
import { ROOT, byId, loadLibrary } from './library.mjs';
import { catalogParts, deskBreakNotice, projectNotice } from './catalog.mjs';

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
const browser = {
  absWorkingDir: ROOT, outdir: 'dist', banner: { js: projectNotice },
  loader: { '.css': 'text' }, bundle: true, format: 'iife', platform: 'browser', target: 'es2020', minify: true,
};
await build({
  ...browser, entryPoints: ['pages/src/toy.ts'],
  banner: { js: projectNotice + '\n' + deskBreakNotice('joint layout and pose conventions') },
});
await build({
  ...browser, entryPoints: ['pages/src/landing.ts'],
  define: { LIBRARY_SIZE: String(library.moves.length), SAMPLER: JSON.stringify(sample) },
});
