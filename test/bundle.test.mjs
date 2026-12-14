import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the built classic bundle loads and exposes the public API', () => {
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

test('both ES module entry points load and share their registries with the main entry', async () => {
  const posable = await import('posable');
  const looks = await import('posable/looks');
  assert.equal(posable.BAKE_FPS, 30);
  assert.equal(posable.getLook('round'), looks.roundLook);
  assert.equal(posable.listLooks()[0], looks.blockyLook);
  const context = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'dist/posable.js'), 'utf8'), context);
  assert.deepEqual(Object.keys(context.Posable).sort(), Object.keys(posable).sort());
});

test('the offline data script carries the complete Desk Break permission notice', () => {
  const data = fs.readFileSync(path.join(ROOT, 'dist/demo-moves.js'), 'utf8');
  const notices = fs.readFileSync(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  assert.ok(data.includes(notices.split('```text\n')[1].split('```')[0]));
  const window = {};
  vm.runInNewContext(data, { window });
  assert.equal(window.POSABLE_MOVES.moves.filter((m) => m.source === 'desk-break').length, 435);
  const player = fs.readFileSync(path.join(ROOT, 'dist/posable.js'), 'utf8');
  const licence = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8').trimEnd();
  for (const file of ['posable.js', 'demo-moves.js', 'demo-tools.js', 'toy.js', 'landing.js', 'device.html']) {
    assert.ok(fs.readFileSync(path.join(ROOT, 'dist', file), 'utf8').includes(licence), file);
  }
  assert.match(player, /joint layout and pose conventions derived from Desk Break/);
  assert.ok(player.includes(notices.split('```text\n')[1].split('```')[0]));
});

test('the classic script works alone, inside a wrapper and next to non-strict ES2020 code', () => {
  const bundle = fs.readFileSync(path.join(ROOT, 'dist/posable.js'), 'utf8');
  for (const code of [bundle, '(function(){' + bundle + '\n})();']) {
    const sandbox = { window: {} };
    vm.runInNewContext('Object.hasOwn = undefined', sandbox);
    vm.runInNewContext(code + '\nclassicNeighbour = 1;', sandbox);
    const api = sandbox.Posable;
    assert.equal(sandbox.window.Posable, api);
    assert.equal(api.getPalette('warm').id, 'warm');
    assert.equal(api.normalizeMove({ view: 'front', poses: [{}] }).view, 'front');
    assert.equal(api.getLook({}), api.getLook(api.DEFAULT_LOOK));
    assert.equal(api.getLook({ render: true }), api.getLook(api.DEFAULT_LOOK));
  }
});
