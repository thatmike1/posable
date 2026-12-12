#!/usr/bin/env node
// the vendor script runs this file directly from the consuming project's directory.
import { compile } from './compiler.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { ROOT, loadLibrary } from './library.mjs';
import { catalogScript, deskBreakNotice } from './catalog.mjs';

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
compile('tsconfig.json');

const { outputFiles } = await build({
  absWorkingDir: ROOT,
  entryPoints: ['src/index.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'Posable',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  banner: { js: `/* posable v${pkg.version} • zero-dependency browser player */
${deskBreakNotice('joint layout and pose conventions')}
;(function(){` },
  footer: { js: 'if(typeof globalThis!=="undefined")globalThis.Posable=Posable;if(typeof window!=="undefined")window.Posable=Posable;})();' },
});

function emit(name, text) {
  writeFileSync(join(ROOT, 'dist', name), text);
  if (name.endsWith('.js')) {
    console.log(`dist/${name}: ${Buffer.byteLength(text)} bytes raw, ${gzipSync(text).length} gzip`);
  }
}

emit('posable.js', outputFiles[0].text);
emit('posable.d.ts', `declare global {
  var Posable: typeof import('./esm/index.js');
}
export {};
`);

const data = loadLibrary();
emit('demo-moves.js', catalogScript(data));
emit('demo-moves.d.ts', `import type { Attribution, Move } from './esm/index.js';
declare global {
  var POSABLE_MOVES: {
    attribution: Attribution;
    categories: { id: string; name: string }[];
    moves: (Move & { id: string; name: string; category: string })[];
  };
}
`);
console.log(`${data.moves.length} moves, ${data.categories.length} categories`);
