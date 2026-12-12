#!/usr/bin/env node
// the vendor script runs this file directly from the consuming project's directory.
import { compile } from './compiler.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { ROOT, byId, loadLibrary } from './library.mjs';
import { catalogScript, deskBreakNotice } from './catalog.mjs';

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
compile('tsconfig.json');

// file:// cannot reliably fetch adjacent scripts as text. the move library can
// opt in to copying this exact classic script for its standalone HTML download.
const banner = `/* posable v${pkg.version} • zero-dependency browser player */`;
const prefix = banner + '\n;(';
const suffix = ')();\n';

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
  banner: { js: `${prefix}function posableScript(){
${deskBreakNotice('joint layout and pose conventions')}` },
  footer: { js: `if(typeof globalThis!=="undefined")globalThis.Posable=Posable;if(typeof window!=="undefined")window.Posable=Posable;
if(typeof document!=="undefined"&&document?.currentScript?.hasAttribute?.("data-posable-source"))document.currentScript.posableSource=${JSON.stringify(prefix)}+posableScript+${JSON.stringify(suffix)};
}${suffix.trimEnd()}` },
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

// a single file can be copied to a phone with no sibling scripts or server.
// use the same classic script, one timer move and the working development page.
const devicePage = readFileSync(join(ROOT, 'test/device.html'), 'utf8');
const sample = catalogScript({
  moves: [byId(data.moves, 'custom/bird-dog')],
  categories: data.categories.filter(c => c.id === 'custom'),
});
const scripts = outputFiles[0].text + sample;
const marker = /<!-- begin device scripts -->[\s\S]*?<!-- end device scripts -->/;
if (!marker.test(devicePage) || /<\/script|<!--/i.test(scripts)) throw new Error('Cannot inline device check');
emit('device.html', devicePage.replace(marker, () => '<script>' + scripts + '</script>'));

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

const helper = await build({
  absWorkingDir: ROOT, entryPoints: ['cli/routine.mjs'], bundle: true, write: false,
  format: 'iife', globalName: 'PosableRoutine', platform: 'browser', target: 'es2020', minify: true,
});
emit('demo-tools.js', helper.outputFiles[0].text);
