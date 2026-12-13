import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { ROOT } from '../cli/library.mjs';
import * as engine from '../dist/esm/index.js';
import { pointOn } from 'posable/author';
import { v3Dist } from '../dist/esm/math.js';
import { PALM } from '../dist/esm/support.js';

// compile the same TypeScript entry on Node versions without built-in type stripping.
const { outputFiles } = await build({
  absWorkingDir: ROOT, entryPoints: ['pages/src/choreography.ts'],
  bundle: true, format: 'esm', platform: 'node', write: false,
});
const { step, poses, poseArms, sides, dance, constrain, target } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

test('the dancers mirror a visitor’s pose on the halfway point and come home on the loop', () => {
  for (const pose of poses) {
    for (const side of sides) {
      const other = side === 'R' ? 'L' : 'R';
      for (const [phase, expected] of [[0, pose[side]], [.5, pose[other]], [1, pose[side]]]) {
        const [x, y] = dance(pose, phase)[side];
        assert.ok(Math.hypot(x - expected[0], y - expected[1]) < 1e-8);
      }
    }
  }
});

test('the hands meet their targets and the feet stay planted, including drags past the edge', () => {
  const song = engine.solveMove(engine.normalizeMove(step));
  const { errors, warnings } = engine.checkSolvedMove(song);
  assert.deepEqual([...errors, ...warnings], []);
  const starts = [...poses];
  for (const x of [-10, .2, 10]) for (const y of [-10, 0, 10]) {
    starts.push({ L: constrain(x, y), R: constrain(x, -y) });
  }
  for (const start of starts) for (let i = 0; i <= 32; ++i) {
    const t = i / 32, body = song.sampleAt(t * song.duration), arms = dance(start, t);
    const fk = poseArms(engine, body, arms);
    for (const side of sides) {
      const hand = 'hand' + side, foot = 'foot' + side;
      // the ring sits in the middle of the hand. PALM also includes a surface offset.
      const grip = pointOn(fk, hand, [0, PALM[1], 0]);
      assert.ok(v3Dist(target(body, side, arms[side]), grip) < 1e-6);
      assert.ok(v3Dist(song.frames[0].fk.worldPos[foot], fk.worldPos[foot]) < .001);
      assert.deepEqual(body.fk.worldPos[foot], fk.worldPos[foot]);
    }
  }
});
