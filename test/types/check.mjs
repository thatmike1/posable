import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compile } from '../../cli/compiler.mjs';
import { ROOT, loadLibrary } from '../../cli/library.mjs';

compile('test/types');
compile('test/types/node');

// a Move declaration should describe every actual object in the catalog.
const dir = mkdtempSync(join(tmpdir(), 'posable-types-'));
try {
  const { moves } = loadLibrary();
  const entry = join(ROOT, 'dist/esm/index.js').replaceAll('\\', '/');
  const source = [
    `import type { Move } from ${JSON.stringify(entry)};`,
    ...moves.map((m, i) => `const move${i}: Move = ${JSON.stringify(m)};`),
  ].join('\n');
  writeFileSync(join(dir, 'catalog.mts'), source);
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({
    extends: join(ROOT, 'test/types/node/tsconfig.json'),
    include: ['catalog.mts'],
  }));
  compile(dir);
  console.log(`Types checked for the browser, Node and ${moves.length} moves`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
