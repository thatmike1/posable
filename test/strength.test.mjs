import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSolvedMove, normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { v3Dist } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, 'strength/' + id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const drift = (s, point) => trackPoint(s.frames, point).distance.max.metres;

test('all five strength moves keep the shoes still and pass the checker at different rates', () => {
  const strength = moves.filter(m => m.category === 'strength');
  assert.equal(strength.length, 5);
  for (const raw of strength) for (const fps of [15, 30, 60]) {
    const s = solveMove(normalizeMove(raw), { fps });
    const report = checkSolvedMove(s);
    assert.deepEqual([...report.errors, ...report.warnings], [], raw.id + ' at ' + fps);
    for (const point of ['toeL', 'toeR', 'heelL', 'heelR']) assert.ok(drift(s, point) < 0.001, raw.id);
  }
});

test('the hammer curl keeps the elbows in place and the two palms facing each other', () => {
  const s = solve('hammer-curl');
  assert.ok(drift(s, 'elbowL') < 0.001 && drift(s, 'elbowR') < 0.001);
  assert.ok(key(s, 1).propL[1] > key(s, 0).propL[1] + 0.48);
  for (const frame of s.frames) {
    assert.ok(frame.fk.worldRot.handL[2] > 0.9 && frame.fk.worldRot.handR[2] < -0.9);
  }
});

test('the seated press raises both weights over the head without lifting off the chair', () => {
  const s = solve('seated-press'), low = key(s, 0), high = key(s, 1);
  assert.equal(s.move.support, 'chair');
  assert.ok(drift(s, 'hips') < 0.001);
  for (const side of ['L', 'R']) {
    const end = high['prop' + side];
    assert.ok(end[1] > high.head[1] + 0.28);
    assert.ok(end[1] > low['prop' + side][1] + 0.3);
    assert.ok(Math.abs(end[0]) < Math.abs(low['prop' + side][0]) - 0.14);
  }
});

test('the supported row lifts on the left while the right palm stays on the rail', () => {
  const s = solve('supported-row'), down = key(s, 0), up = key(s, 1);
  assert.ok(Math.abs(down.palmR[1] - 1.05) < 0.001 && drift(s, 'palmR') < 0.001);
  assert.ok(drift(s, 'head') < 0.001);
  assert.ok(up.elbowL[2] < down.elbowL[2] - 0.19 && up.prop[1] > down.prop[1] + 0.27);
  for (const f of s.frames) assert.equal(f.props[0].heldBy, 'handL');
});

test('the squat takes the ball down with the chest and keeps each palm on its surface', () => {
  const s = solve('ball-squat');
  assert.ok(key(s, 0).hips[1] - key(s, 1).hips[1] > 0.2);
  assert.ok(key(s, 0).prop[1] - key(s, 1).prop[1] > 0.39);
  for (const f of s.frames) {
    const { prop, palmL, palmR } = measure(f).points;
    for (const p of [palmL, palmR]) assert.ok(Math.abs(v3Dist(prop, p) - 0.105) < 0.002);
  }
});

test('the band widens at shoulder height while the feet and hips stay in place', () => {
  const s = solve('band-pull-apart');
  const range = trackPoint(s.frames, 'propL', 'propR').distance;
  assert.ok(range.min.metres > 0.48 && range.min.metres < 0.7 && range.max.metres > 1.48);
  assert.ok(drift(s, 'hips') < 0.001);
  for (const f of s.frames) {
    const { propL, propR, armL } = measure(f).points;
    assert.ok(Math.abs(propL[1] - armL[1]) < 0.065 && Math.abs(propR[1] - armL[1]) < 0.065);
  }
});
