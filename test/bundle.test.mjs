import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// the bundle concatenates every module into one scope, so two modules declaring the same
// top-level name only fail here, never in the module tests
test('the built classic bundle loads and exposes the public API', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'cli/build-bundle.mjs')], { stdio: 'pipe' });
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'dist/posable.js'), 'utf8'), sandbox);
  const api = sandbox.Posable;
  for (const name of ['mountPlayer', 'renderFrameToCanvas', 'solveMove', 'normalizeMove', 'registerPalette', 'registerFace', 'listFaces']) {
    assert.equal(typeof api[name], 'function', name);
  }
  assert.deepEqual([...api.listFaces()], ['smiley', 'dot', 'none']);
  // a module missing from the build list only fails once code reaches it, so solve and check a
  // move with arms near the body and contacts on the floor inside the bundle too
  for (const file of ['moves/custom/neck-side-stretch-hand.json', 'moves/custom/bird-dog.json']) {
    const move = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    const report = api.checkSolvedMove(api.solveMove(api.normalizeMove(move)));
    assert.equal(report.ok, true, `${file}: ${JSON.stringify(report.errors)}`);
  }
});
