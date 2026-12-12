import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { ROOT } from './library.mjs';

// resolve from the project, even in a workspace or when a vendor script runs elsewhere.
const tsPackage = createRequire(import.meta.url).resolve('typescript/package.json');
const compiler = join(dirname(tsPackage), JSON.parse(readFileSync(tsPackage, 'utf8')).bin.tsc);

export function compile(project) {
  execFileSync(process.execPath, [compiler, '-p', project], { cwd: ROOT, stdio: 'inherit' });
}
