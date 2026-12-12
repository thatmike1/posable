import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  const { categories } = JSON.parse(readFileSync(join(ROOT, 'moves/desk-break-source.json')));
  const exercises = categories.flatMap(group => group.exercises);
  const entry = join(ROOT, 'dist/esm/index.js').replaceAll('\\', '/');
  const source = [
    `import type { Move, DeskBreakMove } from ${JSON.stringify(entry)};`,
    ...exercises.map((ex, i) => `const original${i}: DeskBreakMove = ${JSON.stringify(ex)};`),
    ...moves.map((m, i) => `const move${i}: Move = ${JSON.stringify(m)};`),
  ].join('\n');
  writeFileSync(join(dir, 'catalog.mts'), source);
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({
    extends: join(ROOT, 'test/types/node/tsconfig.json'),
    include: ['catalog.mts'],
  }));
  compile(dir);
  console.log(`Types checked for the browser, Node, ${moves.length} moves and ${exercises.length} originals`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
