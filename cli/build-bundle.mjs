#!/usr/bin/env node
// the vendor script runs this file directly from the consuming project's directory.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { ROOT, loadLibrary } from './library.mjs';

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const compiler = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url));
execFileSync(process.execPath, [compiler, '-p', 'tsconfig.json'], { cwd: ROOT, stdio: 'inherit' });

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
  banner: { js: `/* posable v${pkg.version} • zero-dependency browser player */` },
  footer: { js: 'if(typeof window!=="undefined")window.Posable=Posable;' },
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
const notices = readFileSync(join(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8');
const notice = notices.match(/\x60{3}text\n([\s\S]*?)\x60{3}/)?.[1];
if (!notice) throw new Error('Missing Desk Break permission notice');
emit('demo-moves.js', `/* generated demo catalog. Desk Break data from ${data.attribution.upstream}\n\n${notice}*/\nwindow.POSABLE_MOVES = ${JSON.stringify(data)};\n`);
emit('demo-moves.d.ts', `import type { Move } from './esm/index.js';
declare global {
  var POSABLE_MOVES: {
    attribution: { source: string; upstream: string; license: string; copyright: string };
    categories: { id: string; name: string }[];
    moves: (Move & { id: string; name: string; category: string })[];
  };
}
`);
console.log(`${data.moves.length} moves, ${data.categories.length} categories`);
