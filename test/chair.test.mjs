import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMove, solveMove, checkSolvedMove, contactOrigin } from 'posable';
import { measure, trackGap, trackPoint } from 'posable/author';
import { bodyVolumes, volumeDistance } from '../dist/esm/body.js';
import { boneLowestY, getWorldContactPoints } from '../dist/esm/figure.js';
import { v3Add, v3Dist, m3MulVec } from '../dist/esm/math.js';
import { loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();
const head = (fk) => bodyVolumes(fk)[0].c;
const palm = (fk, hand) => v3Add(fk.worldPos[hand], m3MulVec(fk.worldRot[hand], [0, -0.055, 0]));
const at = (s, i) => s.sampleAt(s.poseTimes[i].time).fk;

function seated(id, fps) {
  const s = solveMove(normalizeMove(moves.find((m) => m.id === id)), { fps });
  const result = checkSolvedMove(s);
  assert.deepEqual([...result.errors, ...result.warnings], []);
  for (const { fk } of s.frames) {
    assert.ok(Math.abs(boneLowestY(fk, 'hips') - 0.45) < 0.001, id);
    for (const foot of ['footL', 'footR']) {
      assert.ok(v3Dist(fk.worldPos[foot], s.frames[0].fk.worldPos[foot]) < 0.001, id);
      for (const p of getWorldContactPoints(fk, [foot]).slice(0, 4)) assert.ok(Math.abs(p.pos[1]) < 0.001, id);
    }
  }
  return s;
}

test('the seated twist reaches the opposite knee and the top of the backrest on each side', () => {
  for (const fps of [15, 30, 60]) {
    const s = seated('seated-spinal-twist', fps);
    for (const [i, side, across] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
      // the 1.3 second entrance falls halfway between samples at 15 Hz
      const start = contactOrigin(at(s, i), 'supportHand' + side);
      assert.ok(Math.abs(start[1] - 0.942) < 0.002);
      const fk = s.sampleAt(s.poseTimes[i].time + 0.1).fk;
      const [x, y, z] = contactOrigin(fk, 'supportHand' + side);
      assert.ok(Math.abs(y - 0.942) < 0.001 && Math.abs(z + 0.315) <= 0.021 && Math.abs(x) < 0.245);
      assert.ok(v3Dist(fk.worldPos['knee' + side], palm(fk, 'hand' + across)) < 0.105);
    }
  }
});

test('the extension keeps both hands behind the head as the upper back meets the chair', () => {
  const s = seated('chair-back-extension');
  for (const { fk } of s.frames) {
    for (const hand of ['handL', 'handR']) {
      const p = palm(fk, hand);
      assert.ok(p[2] < head(fk)[2] && Math.abs(v3Dist(p, head(fk)) - 0.172) < 0.001);
    }
  }
  const back = Math.min(...getWorldContactPoints(at(s, 1), ['spine']).map((p) => p.pos[2]));
  assert.ok(Math.abs(back + 0.294) < 0.002);
});

test('a chin nod tips the head forward without shrugging or moving the hands', () => {
  const s = seated('chair-neck-nod');
  const start = head(at(s, 0)), down = head(at(s, 1));
  assert.ok(down[1] < start[1] - 0.05 && down[2] > start[2] + 0.12);
  assert.ok(v3Dist(start, head(at(s, 2))) < 0.001);
  for (const { fk } of s.frames) {
    for (const b of ['armL', 'armR', 'handL', 'handR']) {
      assert.ok(v3Dist(fk.worldPos[b], s.frames[0].fk.worldPos[b]) < 0.001);
    }
  }
});

test('seated cat-cow keeps the palms steady on top of the knees through both bends', () => {
  for (const id of ['seated-cat-cow', 'chair-cat-cow']) {
    for (const fps of [15, 30, 60]) {
      const { frames } = seated(id, fps);
      const head = trackPoint(frames, 'head');
      assert.ok(head.y.max.metres - head.y.min.metres > 0.16);
      assert.ok(head.z.max.metres - head.z.min.metres > 0.45);
      for (const side of ['L', 'R']) {
        const palm = 'palm' + side;
        const grip = trackPoint(frames, palm, 'knee' + side);
        assert.ok(grip.y.min.metres > 0.07 && grip.distance.max.metres < 0.085);
        assert.ok(trackPoint(frames, palm).distance.max.metres < 0.0025);
      }
    }
  }
});

test('standing cat-cow rolls the pelvis under the spine with the palms just above the knees', () => {
  const move = normalizeMove(moves.find(m => m.id === 'standing-cat-cow'));
  for (const fps of [15, 30, 60]) {
    const s = solveMove(move, { fps });
    const check = checkSolvedMove(s);
    assert.deepEqual([...check.errors, ...check.warnings], []);
    const head = trackPoint(s.frames, 'head');
    assert.ok(head.y.max.metres - head.y.min.metres > 0.23);
    for (const side of ['L', 'R']) {
      const thigh = ['leg' + side, 'knee' + side];
      const grip = trackPoint(s.frames, 'palm' + side, thigh);
      const knee = trackPoint(s.frames, 'palm' + side, thigh[1]);
      assert.ok(grip.distance.min.metres > 0.074 && grip.distance.max.metres < 0.08);
      assert.ok(knee.y.min.metres > 0.12 && knee.distance.max.metres < 0.13);
      assert.ok(trackPoint(s.frames, 'foot' + side).distance.max.metres < 0.001);
    }
  }
});

test('the seated figure four lifts clear, rests the ankle above the thigh and sets it down to switch', () => {
  const s = solveMove(normalizeMove(moves.find(m => m.id === 'chair-figure-four')));
  const start = at(s, 0).worldPos;
  for (const side of ['L', 'R']) {
    assert.ok(trackPoint(s.frames, 'palm' + side).distance.max.metres < 0.001);
  }
  for (const [i, side, other] of [[1, 'L', 'R'], [3, 'R', 'L']]) {
    const foot = 'foot' + side, base = 'foot' + other;
    const end = at(s, i).worldPos;
    const crossing = s.poseTimes[i - 1].via.at(-1);
    const rest = s.sampleAt(crossing.time).fk.worldPos;
    assert.ok(end.neck[2] > rest.neck[2] + 0.14);
    assert.ok(v3Dist(end[foot], rest[foot]) < 0.005);
    assert.ok(end[foot][1] - end['knee' + other][1] > 0.10);
    assert.ok(v3Dist(end[foot], end['knee' + other]) < 0.14);
    const from = s.poseTimes[i - 1].time, to = s.poseTimes[i + 1]?.time ?? s.duration;
    const half = s.frames.filter(f => f.time >= from && f.time <= to);
    assert.ok(trackPoint(half, foot).y.max.metres > 0.62);
    for (const f of half) {
      assert.ok(v3Dist(start[base], f.fk.worldPos[base]) < 0.001);
      assert.ok(Math.abs(boneLowestY(f.fk, 'hips') - 0.45) < 0.001);
      for (const z of [-0.022, 0.05, 0.13]) {
        const middle = v3Add(f.fk.worldPos[foot], m3MulVec(f.fk.worldRot[foot], [0, -0.037, z]));
        for (const v of bodyVolumes(f.fk)) {
          if (v.id === 'thigh' + other || v.id === 'shin' + other) {
            assert.ok(volumeDistance(middle, v).dist > 0.035);
          }
        }
      }
    }
  }
});

test('the seated folds clear both shins and drop the hands between the knees', () => {
  for (const id of ['chair-forward-fold', 'seated-forward-fold']) {
    const s = seated(id);
    assert.equal(s.armCorrection, undefined);
    const low = measure(s.sampleAt(s.poseTimes[1].time)).points;
    assert.ok(low.kneeL[0] - low.kneeR[0] > 0.53 && low.head[2] > 0.54);
    for (const side of ['L', 'R']) {
      const forearm = ['elbow' + side, 'hand' + side];
      const shin = ['knee' + side, 'foot' + side];
      assert.ok(trackGap(s.frames, forearm, shin).distance.min.metres > 0.14);
      const [x, y] = low['palm' + side];
      assert.ok(Math.abs(x) < 0.1 && y < 0.24);
    }
    const rising = s.sampleAt(s.duration - 0.43).fk.worldRot;
    assert.ok(rising.spine[4] > 0.99 && rising.neck[4] < 0.94);
  }
});

test('both hands cradle the head as the elbows open and the chest lifts', () => {
  const s = seated('seated-back-extension');
  assert.equal(s.armCorrection, undefined);
  for (const f of s.frames) {
    const { points: p } = measure(f);
    for (const side of ['L', 'R']) {
      const hand = p['palm' + side];
      assert.ok(hand[2] < p.head[2] - 0.025 && Math.abs(v3Dist(hand, p.head) - 0.16) < 0.006);
    }
  }
  const start = at(s, 0), end = at(s, 1);
  assert.ok(end.worldPos.elbowL[0] > start.worldPos.elbowL[0] + 0.12);
  assert.ok(end.worldPos.neck[2] < start.worldPos.neck[2] - 0.14);
});

test('the chair windmill reaches towards the opposite toes without crossing a shin', () => {
  const s = seated('chair-windmill');
  assert.equal(s.armCorrection, undefined);
  for (const [index, side, opposite] of [[1, 'R', 'L'], [3, 'L', 'R']]) {
    const { points: p } = measure(s.sampleAt(s.poseTimes[index].time));
    assert.ok(v3Dist(p['palm' + side], p['toe' + opposite]) < 0.17);
    assert.ok(p['palm' + opposite][1] > 1.24);
    const arm = ['elbow' + side, 'hand' + side];
    for (const foot of ['L', 'R']) {
      const shin = ['knee' + foot, 'foot' + foot];
      assert.ok(trackGap(s.frames, arm, shin).distance.min.metres > 0.13);
    }
  }
});

test('the seated side bends sweep one arm over the head and the other below the seat', () => {
  for (const id of ['chair-side-bend', 'seated-side-bend']) {
    const s = seated(id);
    assert.equal(s.armCorrection, undefined);
    for (const [i, side, low, sign] of [[1, 'L', 'R', -1], [3, 'R', 'L', 1]]) {
      const { points: p } = measure(s.sampleAt(s.poseTimes[i].time));
      const hand = p['palm' + side], outer = p['palm' + low];
      assert.ok(hand[1] > p.head[1] + 0.32 && (hand[0] - p.head[0]) * sign > 0.05, id);
      assert.ok(outer[1] < 0.3 && outer[0] * sign > 0.34);
      const weights = s.sampleAt(s.poseTimes[i - 1].via[0].time).focusWeights;
      assert.ok(weights['hand' + side] > 0.99 && !weights['hand' + low]);
    }
  }
});

test('one hand stays on the thigh while the other reaches across or towards the floor', () => {
  for (const id of ['seated-side-reach-down', 'chair-reach-across']) {
    const s = seated(id), down = id === 'seated-side-reach-down';
    assert.equal(s.armCorrection, undefined);
    for (const [index, sign] of [[1, 1], [3, -1]]) {
      const active = down === (sign > 0) ? 'L' : 'R', steady = active === 'L' ? 'R' : 'L';
      const begin = s.poseTimes[index - 1].time, end = s.poseTimes[index + 1]?.time ?? s.duration;
      const half = s.frames.filter(f => f.time >= begin && f.time <= end);
      const rest = trackPoint(half, 'palm' + steady);
      assert.ok(rest.distance.max.metres < 0.004, id);
      const reach = measure(s.sampleAt(s.poseTimes[index].time)).points['palm' + active];
      if (down) assert.ok(reach[0] * sign > 0.38 && reach[1] < 0.25);
      else assert.ok(reach[0] * sign > 0.26 && reach[2] > 0.49 && Math.abs(reach[1] - 0.76) < 0.03);
    }
  }
});

test('a seated star pairs the high hand with the opposite shoe and keeps the other foot down', () => {
  const s = solveMove(normalizeMove(moves.find(m => m.id === 'chair-star-reach')));
  for (const [i, side, foot, sign] of [[1, 'L', 'R', 1], [3, 'R', 'L', -1]]) {
    const p = measure(s.sampleAt(s.poseTimes[i].time)).points;
    assert.ok(p['palm' + side][0] * sign > 0.55 && p['palm' + side][1] > 1.48);
    assert.ok(p['foot' + foot][0] * sign < -0.46 && p['heel' + foot][1] < 0.001);
    const pass = s.sampleAt(s.poseTimes[i - 1].via[0].time);
    assert.ok(pass.focusWeights['foot' + foot] > 0.99 && !pass.focusWeights['foot' + side]);
    assert.ok(pass.focusWeights['hand' + side] > 0.99 && !pass.focusWeights['hand' + foot]);
    const height = measure(pass).lowestY;
    assert.ok(height['foot' + foot] > 0.06 && height['foot' + side] < 0.001);
  }
  assert.ok(trackPoint(s.frames, 'hips').distance.max.metres < 0.001);
});
