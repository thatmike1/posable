import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { VIEW_PRESETS, defaultViewFor } from '../dist/esm/camera.js';
import { DEFAULT_LOOK, PALETTES, blockyLook, getLook, getPalette, listLooks, listPalettes, roundLook } from '../dist/esm/looks/index.js';
import { m3MulVec, v3Add, v3Dist, v3Lerp } from '../dist/esm/math.js';
import { normalizeMove } from '../dist/esm/move.js';
import { solveMove } from '../dist/esm/solver.js';
import { checkSolvedMove } from '../dist/esm/check.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('floor camera preset is side-on and auto-selected for unannotated floor moves', () => {
  assert.ok(VIEW_PRESETS.floor.azimDeg >= 70 && VIEW_PRESETS.floor.azimDeg <= 80);
  assert.ok(VIEW_PRESETS.floor.elevDeg >= 12 && VIEW_PRESETS.floor.elevDeg <= 18);

  const lowMove = normalizeMove({
    id: 'unannotated-floor',
    name: 'Unannotated lying pose',
    beat: 1.0,
    poses: [{ hips: [-90, 0, 0], leg: [-45, 0, 0], knee: [95, 0, 0] }],
  });
  assert.equal(defaultViewFor(solveMove(lowMove)), 'floor');

  const standMove = normalizeMove({
    id: 'unannotated-stand',
    name: 'Standing pose',
    beat: 1.0,
    poses: [{ leg: [0, 0, 8] }],
  });
  assert.equal(defaultViewFor(solveMove(standMove)), 'full');
});

test('palettes live as data on the two existing looks with current defaults preserved', () => {
  assert.deepEqual(listLooks().map((l) => l.id), ['blocky', 'round']);
  assert.equal(DEFAULT_LOOK, 'round');
  assert.equal(getLook(), roundLook);
  assert.equal(getLook('unknown'), roundLook);
  assert.equal(getLook('blocky'), blockyLook);
  assert.equal(blockyLook.palette.id, 'warm');
  assert.equal(roundLook.palette.id, 'sage');

  const ids = listPalettes().map((p) => p.id);
  for (const expected of ['warm', 'sage', 'aubergine', 'forest', 'ink', 'graphite', 'linen', 'sandstone']) {
    assert.ok(ids.includes(expected), `Missing palette "${expected}"`);
    const p = getPalette(expected);
    assert.equal(p, PALETTES[expected]);
    assert.ok(p.bgTop && p.bgBottom && p.outline && p.nearSide && p.farSide && p.accentNear);
  }
});

test('single knee to chest and double knee hug clasp the upper shin cleanly with zero checker issues', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'moves/desk-break/floor-lying.json'), 'utf8'));

  const single = data.moves.find((m) => m.id === 'knee-to-chest-single');
  const solvedSingle = solveMove(normalizeMove(single));
  const reportSingle = checkSolvedMove(solvedSingle);
  assert.equal(reportSingle.ok, true, JSON.stringify(reportSingle.errors));
  assert.equal(reportSingle.warnings.length, 0, JSON.stringify(reportSingle.warnings));

  // the shin and hand radii plus a little skin give an 11 cm limit.
  // reaching the far shoulder forward makes the same limit work on both sides.
  const f1 = solvedSingle.sampleAt(solvedSingle.poseTimes[1].time);
  const shinL = v3Lerp(f1.fk.worldPos.kneeL, f1.fk.worldPos.footL, 0.24);
  const palmL = v3Add(f1.fk.worldPos.handL, m3MulVec(f1.fk.worldRot.handL, [0, -0.055, 0]));
  const palmR = v3Add(f1.fk.worldPos.handR, m3MulVec(f1.fk.worldRot.handR, [0, -0.055, 0]));
  assert.ok(v3Dist(palmL, shinL) < 0.11, `palmL too far from shinL: ${v3Dist(palmL, shinL).toFixed(3)}m`);
  assert.ok(v3Dist(palmR, shinL) < 0.11, `palmR too far from shinL: ${v3Dist(palmR, shinL).toFixed(3)}m`);

  // pose 3 hugs the right shin
  const f3 = solvedSingle.sampleAt(solvedSingle.poseTimes[3].time);
  const shinR = v3Lerp(f3.fk.worldPos.kneeR, f3.fk.worldPos.footR, 0.24);
  const palmL3 = v3Add(f3.fk.worldPos.handL, m3MulVec(f3.fk.worldRot.handL, [0, -0.055, 0]));
  const palmR3 = v3Add(f3.fk.worldPos.handR, m3MulVec(f3.fk.worldRot.handR, [0, -0.055, 0]));
  assert.ok(v3Dist(palmL3, shinR) < 0.11, `palmL too far from shinR: ${v3Dist(palmL3, shinR).toFixed(3)}m`);
  assert.ok(v3Dist(palmR3, shinR) < 0.11, `palmR too far from shinR: ${v3Dist(palmR3, shinR).toFixed(3)}m`);

  const dbl = data.moves.find((m) => m.id === 'knees-to-chest-hug');
  const double = solveMove(normalizeMove(dbl));
  const reportDbl = checkSolvedMove(double);
  assert.equal(reportDbl.ok, true, JSON.stringify(reportDbl.errors));
  assert.equal(reportDbl.warnings.length, 0, JSON.stringify(reportDbl.warnings));
  for (const pose of double.poseTimes.slice(1)) {
    const { worldPos: p, worldRot: r } = double.sampleAt(pose.time).fk;
    for (const side of ['L', 'R']) {
      const shin = v3Lerp(p['knee' + side], p['foot' + side], 0.24);
      const palm = v3Add(p['hand' + side], m3MulVec(r['hand' + side], [0, -0.055, 0]));
      assert.ok(v3Dist(palm, shin) < 0.11);
    }
  }
});
