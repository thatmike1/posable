import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFK, normalizeMove, solveMove } from 'posable';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';
import { paint, span } from '../dist/esm/looks/depth.js';
import { at, bevel, chest, ellipses, fitShirt, shirtFit, shoe } from '../dist/esm/looks/solids.js';

const point = (x, y, depth) => ({ x, y, depth, scale: 100 / depth });
function layer(name, a, b = a) {
  return {
    depth: (a.depth + b.depth) / 2,
    span: span(a, b, 0.045),
    draw: list => list.push(name),
  };
}
function order(...parts) {
  const result = [];
  paint(result, parts);
  return result;
}

test('the part in front at the crossing stays visible even when its centre is farther away', () => {
  const arm = layer('arm', point(0, 0, 4), point(100, 0, 2));
  const leg = x => layer('leg', point(x, -50, 2.65), point(x, 50, 2.65));
  // at x = 60 the perspective-correct depth is 2.5 m. linear interpolation
  // would give 2.8 m and hide the arm. the other end should disappear.
  assert.deepEqual(order(arm, leg(60)), ['leg', 'arm']);
  assert.deepEqual(order(leg(60), arm), ['leg', 'arm']);
  assert.deepEqual(order(leg(12), arm), ['arm', 'leg']);
  assert.deepEqual(order(leg(120), arm), ['arm', 'leg']);
  const hand = layer('hand', point(88, 0, 2.6));
  assert.deepEqual(order(arm, hand), ['hand', 'arm']);
});

test('the collar covers the base of the neck as the head tips forward', () => {
  const neck = { ...layer('neck', point(0, 0, 2)), joint: 'neck' };
  const top = { ...layer('top', point(0, 0, 2.3)), joint: 'chest' };
  const head = { ...layer('head', point(0, 0, 2.1)), joint: 'head' };
  assert.deepEqual(order(head, top, neck), ['neck', 'top', 'head']);
});

test('a shrug raises the matching shoulder of the shirt without moving its hem', () => {
  const mesh = bevel(chest);
  const twist = { spine: [30, 45, 10] };
  assert.equal(fitShirt(evaluateFK({}), mesh), mesh);
  const bent = fitShirt(evaluateFK({ rotDeg: twist }), mesh);
  const raised = evaluateFK({ rotDeg: twist, posOffsets: { armL: [0, 0.052, 0] } });
  const result = fitShirt(raised, mesh);
  const maxY = (m, sign) => Math.max(...m.verts.filter(([x]) => x * sign > 0.2).map(p => p[1]));
  assert.ok(Math.abs(maxY(result, 1) - maxY(bent, 1) - 0.052) < 1e-8);
  assert.ok(Math.abs(maxY(result, -1) - maxY(bent, -1)) < 1e-8);
  assert.deepEqual(result.verts.slice(0, 8), mesh.verts.slice(0, 8));
  for (const { n } of result.faces) assert.ok(Math.abs(v3Dist(n, [0, 0, 0]) - 1) < 1e-9);
});

test('the middle of the shirt can round or arch while the hem and shoulders stay put', () => {
  for (const pitch of [-35, 35]) {
    const fit = shirtFit(evaluateFK({ rotDeg: { spine: [pitch, 0, 0] } }));
    assert.ok(fit([0, 0.18, 0])[2] * Math.sign(pitch) < -0.035);
    for (const p of [[0, 0, 0], [0.205, 0.36, 0], [-0.205, 0.36, 0]]) assert.ok(v3Dist(fit(p), p) < 1e-10);
  }
  const raw = byId(loadLibrary().moves, 'floor-knees-to-chest-rock-back');
  const vertices = [...bevel(chest).verts, ...ellipses(chest).flat()];
  for (const { fk } of solveMove(normalizeMove(raw)).frames) {
    const fit = shirtFit(fk);
    for (const v of vertices) assert.ok(at(fk, 'spine', fit ? fit(v) : v)[1] > -1e-8);
  }
});

test('both soles reach the heel and toe pivot points at floor level', () => {
  for (const vertices of [bevel(shoe).verts, ellipses(shoe).flat()]) {
    const min = Math.min(...vertices.map(p => p[1]));
    assert.equal(min, -0.08);
    const sole = vertices.filter(p => p[1] === min).map(p => p[2]);
    assert.ok(Math.abs(Math.min(...sole) + 0.045) < 1e-9);
    assert.ok(Math.abs(Math.max(...sole) - 0.155) < 1e-9);
  }
});
