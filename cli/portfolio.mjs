#!/usr/bin/env node
// emit one patch to stdout. nothing here opens or changes a portfolio checkout.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { deskBreakNotice } from './catalog.mjs';
import { ROOT } from './library.mjs';

const read = file => readFileSync(join(ROOT, 'portfolio', file), 'utf8');
const notice = deskBreakNotice('joint layout and pose conventions');
const { outputFiles } = await build({
  absWorkingDir: ROOT, entryPoints: ['pages/src/portfolio.ts'], write: false,
  bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2020',
  loader: { '.css': 'text' },
  banner: { js: notice.replace('/*', '/*!') },
});

function addition(path, text) {
  const lines = text.trimEnd().split('\n');
  return [
    'diff --git a/' + path + ' b/' + path,
    'new file mode 100644',
    '--- /dev/null',
    '+++ b/' + path,
    '@@ -0,0 +1,' + lines.length + ' @@',
    ...lines.map(line => '+' + line),
    '',
  ].join('\n');
}

// the host strips bundle comments, so include the notice with its static assets too.
process.stdout.write(read('board.patch') +
  addition('public/posable-notice.txt', notice.slice(3, -2)) +
  addition('src/components/windows/posable-window.tsx', read('posable-window.tsx')) +
  addition('src/components/windows/posable-dance.d.ts', 'export function mount(host: HTMLElement): () => void;') +
  addition('src/components/windows/posable-dance.js', outputFiles[0].text));
