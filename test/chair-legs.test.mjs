import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove } from 'posable';
import { measure, trackPoint } from 'posable/author';
import { byId, loadLibrary } from '../cli/library.mjs';
import { getWorldContactPoints } from '../dist/esm/figure.js';
import { m3ToEulerYZX } from '../dist/esm/math.js';

const { moves } = loadLibrary();
const solve = id => solveMove(normalizeMove(byId(moves, 'chair/' + id)));
const key = (s, i) => measure(s.sampleAt(s.poseTimes[i].time)).points;
const bend = (f, side) => m3ToEulerYZX(f.fk.localRot['knee' + side])[0];
const still = (frames, point) => assert.ok(trackPoint(frames, point).distance.max.metres < 0.001, point);

function eachLeg(s, inspect) {
  for (let i = 1; i < s.poseTimes.length; i += 2) {
    const [leg, support] = i === 1 ? ['L', 'R'] : ['R', 'L'];
    const first = s.poseTimes[i - 1].time, last = s.poseTimes[i + 1]?.time ?? s.duration;
    const turn = s.frames.filter(f => f.time >= first && f.time <= last);
    still(turn, 'heel' + support);
    still(turn, 'toe' + support);
    inspect(leg, key(s, i), turn, i);
  }
}

test('the seated extension straightens each knee for two seconds with toes up', () => {
  const s = solve('chair-knee-extension');
  for (const point of ['palmL', 'palmR', 'hips']) still(s.frames, point);
  eachLeg(s, (leg, p, turn, i) => {
    const { time, holdEnd } = s.poseTimes[i];
    assert.ok(Math.abs(holdEnd - time - 2) < 0.001);
    assert.ok(bend(s.sampleAt(time), leg) < 5);
    assert.ok(p['heel' + leg][1] > 0.38 && p['toe' + leg][1] > 0.56);
    assert.ok(trackPoint(turn, 'knee' + leg).distance.max.metres < 0.025);
  });
});

test('the seated straight-leg raise lifts from the floor, keeping the knee long throughout', () => {
  const s = solve('chair-straight-leg-raise'), start = key(s, 0), top = key(s, 1);
  assert.ok(Math.abs(start.heelL[1]) < 0.001 && start.toeL[1] > 0.16);
  assert.ok(top.heelL[1] > 0.14 && top.heelL[1] < 0.24);
  assert.ok(Math.abs(s.poseTimes[1].holdEnd - s.poseTimes[1].time - 2) < 0.001);
  for (const f of s.frames) assert.ok(bend(f, 'L') < 7);
  for (const point of ['palmL', 'palmR', 'heelR', 'toeR', 'hips']) still(s.frames, point);
});

test('the tapping shoe lifts clear before its heel lands ahead of the chair', () => {
  const s = solve('chair-heel-taps');
  eachLeg(s, (leg, p, turn) => {
    assert.ok(Math.abs(p['heel' + leg][1]) < 0.001);
    assert.ok(p['heel' + leg][2] > 0.64 && p['toe' + leg][1] > 0.12);
    assert.ok(trackPoint(turn, 'heel' + leg).y.max.metres > 0.035);
  });
});

test('the heel settles before the seated hamstring stretch and stays put through the fold', () => {
  const s = solve('chair-hamstring-stretch');
  eachLeg(s, (leg, p, turn, i) => {
    const first = s.poseTimes[i - 1].via.at(-1).time, last = s.poseTimes[i].via[0].time;
    const fold = turn.filter(f => f.time >= first && f.time <= last);
    still(fold, 'heel' + leg);
    assert.ok(Math.abs(p['heel' + leg][1]) < 0.001 && p['toe' + leg][1] > 0.17);
    assert.ok(p.head[2] > key(s, i - 1).head[2] + 0.2);
    for (const f of fold) assert.ok(bend(f, leg) < 12);
    assert.ok(trackPoint(turn, 'palm' + leg, ['leg' + leg, 'knee' + leg]).distance.max.metres < 0.095);
  });
});

test('the seated pedal travels around one centre with feet half a turn apart and the back on the chair', () => {
  const s = solve('chair-leg-pedal'), start = key(s, 0);
  for (const point of ['palmL', 'palmR', 'hips', 'head']) still(s.frames, point);
  const y = (start.footL[1] + start.footR[1]) / 2, z = (start.footL[2] + start.footR[2]) / 2;
  let previous, travel = 0;
  for (const f of s.frames) {
    const { footL, footR, palmL, palmR } = measure(f).points;
    for (const p of [palmL, palmR]) assert.ok(Math.abs(p[1] - 0.45) < 0.001 && Math.abs(p[0]) > 0.21);
    const back = Math.min(...getWorldContactPoints(f.fk, ['spine']).map(c => c.pos[2]));
    assert.ok(Math.abs(back + 0.294) < 0.005);
    assert.ok(Math.abs(footL[1] + footR[1] - 2 * y) < 0.003);
    assert.ok(Math.abs(footL[2] + footR[2] - 2 * z) < 0.003);
    const dy = footL[1] - y, dz = footL[2] - z;
    assert.ok(Math.abs(Math.hypot(dy, dz) - 0.108) < 0.003);
    if (previous) {
      const advance = Math.atan2(previous.y * dz - previous.z * dy, previous.y * dy + previous.z * dz);
      assert.ok(advance > 0 && advance < 0.25);
      travel += advance;
    }
    previous = { y: dy, z: dz };
  }
  assert.ok(Math.abs(travel - 2 * Math.PI) < 0.001);
});

test('both soles stay flat while the two knees open apart', () => {
  const s = solve('chair-knees-open-close');
  for (const point of ['palmL', 'palmR', 'hips', 'heelL', 'heelR', 'toeL', 'toeR']) still(s.frames, point);
  const span = trackPoint(s.frames, 'kneeL', 'kneeR').distance;
  assert.ok(span.min.metres < 0.15 && span.max.metres > 0.42);
});

test('the sideways tap lifts one shoe clear and replants it beside the chair', () => {
  const s = solve('chair-leg-out-side');
  eachLeg(s, (leg, p, turn) => {
    assert.ok(Math.abs(p['foot' + leg][0]) > 0.47);
    assert.ok(Math.abs(p['heel' + leg][1]) < 0.001 && Math.abs(p['toe' + leg][1]) < 0.001);
    for (const point of ['toe', 'heel']) assert.ok(trackPoint(turn, point + leg).y.max.metres > 0.07);
  });
});

test('chair jacks land with arms overhead and return with the hands down', () => {
  const s = solve('chair-jacks'), start = key(s, 0), wide = key(s, 1);
  still(s.frames, 'hips');
  for (const side of ['L', 'R']) {
    assert.ok(start['palm' + side][1] < start.hips[1] && wide['palm' + side][1] > wide.head[1] + 0.24);
    assert.ok(Math.abs(start['foot' + side][0]) < 0.13 && Math.abs(wide['foot' + side][0]) > 0.39);
    assert.ok(trackPoint(s.frames, 'heel' + side).y.max.metres > 0.075);
    for (const p of [start, wide]) assert.ok(Math.abs(p['toe' + side][1]) < 0.001);
  }
});
