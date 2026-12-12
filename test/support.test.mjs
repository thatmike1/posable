import test from 'node:test';
import assert from 'node:assert/strict';
import { contactBone, normalizeMove, solveMove, checkSolvedMove, supportSurface, supportContact, contactOrigin } from 'posable';
import { boneLowestY } from '../dist/esm/figure.js';
import { m3MulVec, v3Add, v3Dist } from '../dist/esm/math.js';
import { loadLibrary } from '../cli/library.mjs';

const { moves } = loadLibrary();

function checkBraced(solved) {
  const surface = supportSurface(solved.move);
  assert.ok(surface);
  const report = checkSolvedMove(solved);
  assert.deepEqual([...report.errors, ...report.warnings], []);
  const contacts = solved.move.contacts.filter((c) => c.startsWith('supportHand'));
  assert.ok(contacts.length);
  for (const contact of contacts) {
    const start = contactOrigin(solved.frames[0].fk, contact);
    for (const f of solved.frames) {
      const p = contactOrigin(f.fk, contact);
      assert.ok(Math.abs(supportContact(surface, p).gap) < 0.001, contact + ' suspended or sunken at ' + f.time);
      assert.ok(supportContact(surface, p).outside < 0.001, contact + ' outside surface at ' + f.time);
      assert.ok(v3Dist(start, p) < 0.001, contact + ' slid at ' + f.time);
    }
  }
}

test('standing raises keep the declared palms on the chair back while the leg moves', () => {
  const standing = moves.filter((m) => m.support === 'chair-back');
  const braced = standing.filter((m) => m.contacts?.some(c => c.startsWith('supportHand')));
  assert.ok(braced.length >= 13);
  const nearby = standing.filter(m => !braced.includes(m));
  assert.deepEqual(nearby.map(m => m.id).sort(), ['funny-flamingo', 'single-leg-balance']);
  for (const raw of nearby) {
    const s = solveMove(normalizeMove(raw));
    const rail = supportSurface(s.move);
    for (const frame of s.frames) {
      // both arms should swing clear of the chair, even when changing sides.
      for (const contact of ['supportHandL', 'supportHandR']) {
        const { gap, outside } = supportContact(rail, contactOrigin(frame.fk, contact));
        assert.ok(Math.hypot(gap, outside) > 0.1, raw.id);
      }
    }
  }
  for (const raw of braced) {
    const solved = solveMove(normalizeMove(raw));
    checkBraced(solved);
    for (const foot of raw.contacts.filter((c) => c.startsWith('foot'))) {
      for (const f of solved.frames) assert.ok(Math.abs(boneLowestY(f.fk, contactBone(foot))) < 0.001, raw.id);
    }
  }
});

test('chair compatibility, a backless stool and a couch share the seated height', () => {
  for (const [options, kind] of [[{ seated: true }, 'chair'], [{ support: 'stool' }, 'stool'], [{ support: 'couch' }, 'couch']]) {
    const solved = solveMove(normalizeMove({ ...options, poses: [{ leg: [-90, 0, 0], knee: [90, 0, 0] }] }));
    const surface = supportSurface(solved.move);
    assert.ok(solved.move.seated);
    assert.equal(surface.kind, kind);
    assert.ok(Math.abs(boneLowestY(solved.frames[0].fk, 'hips') - surface.height) < 1e-6);
  }
  for (const invalid of [{ support: 'sofa' }, { support: 'wall', seated: true }, { support: 'chair-back', seated: true }, { contacts: ['supportHandL'] },
    { support: 'stool', contacts: ['handL', 'supportHandL'] }]) {
    assert.ok(normalizeMove({ ...invalid, poses: [{}] }).schemaErrors.length);
  }
});

test('bracing outside a stool or too high for the arms to reach fails', () => {
  const braced = { support: 'stool', contacts: ['supportHandL'] };
  const sit = { leg: [-90, 0, 0], knee: [90, 0, 0], arm: [0, 0, 0], hand: [-90, 0, 0] };
  const misses = (pose, code) => {
    const m = normalizeMove({ ...braced, poses: [{ ...sit, ...pose }] });
    const report = checkSolvedMove(solveMove(m));
    assert.ok(report.errors.some((e) => e.code === code && e.bone === 'supportHandL'), JSON.stringify(report.errors));
  };
  misses({ arm: [0, 0, 35] }, 'support-miss');
  misses({ lift: 0.2 }, 'contact-lift');
});

const couchMove = (name) => solveMove(normalizeMove(moves.find((m) => m.id === 'couch-' + name)));

test('all six couch moves plant the hands and leave at least one foot on the floor', () => {
  const couch = moves.filter((m) => m.id.startsWith('couch-'));
  assert.ok(couch.length >= 6);
  for (const raw of couch) {
    const solved = solveMove(normalizeMove(raw));
    assert.equal(solved.move.support, 'couch');
    checkBraced(solved);
    for (const { time, fk } of solved.frames) {
      const lowest = Math.min(boneLowestY(fk, 'footL'), boneLowestY(fk, 'footR'));
      assert.ok(Math.abs(lowest) < 0.001, raw.id + ' at ' + time);
    }
  }
});

test('the hip lift carries weight forward, the frog keeps its knees wide and its feet close', () => {
  for (const id of ['hip-lift', 'frog']) {
    const { frames } = couchMove(id);
    const first = frames[0].fk.worldPos;
    assert.ok(Math.max(...frames.map((f) => f.fk.worldPos.hips[1])) > first.hips[1] + 0.07);
    assert.ok(Math.max(...frames.map((f) => f.fk.worldPos.hips[2])) > first.hips[2] + 0.09);
    for (const { fk } of frames) {
      const { kneeL, kneeR, footL, footR } = fk.worldPos;
      if (id === 'frog') {
        assert.ok(v3Dist(kneeL, kneeR) > 0.56);
        assert.ok(v3Dist(footL, footR) < 0.16);
      }
      assert.ok(v3Dist(first.footL, footL) < 0.001 && v3Dist(first.footR, footR) < 0.001);
    }
  }
});

test('folded knee drops keep the other end of the shin on the couch', () => {
  const { frames, poseTimes } = couchMove('knee-drop');
  const same = (time, t) => time >= poseTimes[t].time - 1e-6 && time <= poseTimes[t + 2].time + 1e-6;
  for (const [side, from] of [['L', 0], ['R', 3]]) {
    const part = frames.filter((f) => same(f.time, from));
    const ankle = 'foot' + side;
    const knees = part.map((f) => f.fk.worldPos['knee' + side][1]);
    assert.ok(Math.max(...knees) > 0.49 && Math.min(...knees) < 0.30);
    for (const { fk } of part) {
      assert.ok(v3Dist(part[0].fk.worldPos[ankle], fk.worldPos[ankle]) < 0.001);
      assert.ok(Math.abs(boneLowestY(fk, ankle) - 0.45) < 0.001);
    }
  }
});

test('the figure-four ankle stays over the thigh and both timer ranges close without crossing the shins', () => {
  const { frames, poseTimes, sampleAt } = couchMove('figure-four');
  assert.equal(poseTimes.length, 8);
  for (const [side, down, from] of [['L', 'R', 0], ['R', 'L', 4]]) {
    const start = sampleAt(poseTimes[from].time).fk.worldPos;
    const end = sampleAt(poseTimes[from + 3].time).fk.worldPos;
    for (const bone of Object.keys(start)) assert.ok(v3Dist(start[bone], end[bone]) < 0.001, bone);
    for (const { time, fk } of frames) {
      const { worldPos: p } = fk;
      const ankle = p['foot' + side];
      const knee = p['knee' + down];
      assert.ok(v3Dist(ankle, knee) > 0.095);
      if (time < poseTimes[from].time || time > poseTimes[from + 3].time) continue;
      assert.ok(Math.abs(ankle[0] - knee[0]) < 0.025 && ankle[2] < knee[2]);
      assert.ok(ankle[1] - knee[1] > 0.08 && ankle[1] - knee[1] < 0.12);
    }
  }
});

function wallPress(yaw, bend = 20) {
  const hips = [0, yaw, 0];
  return solveMove(normalizeMove({
    support: 'wall',
    contacts: ['footL', 'footR', 'supportHandL', 'supportHandR'],
    poses: [
      { hips, arm: [-66, 0, 0], elbow: [-43, 0, 0] },
      { hips, spine: [bend, 0, 0], arm: [-56 - bend, 0, 0], elbow: [-76, 0, 0] },
    ],
  }));
}

test('wall bracing respects the initial heading and keeps fingers up as elbows bend', () => {
  for (const yaw of [0, 30, 87, -60, -148]) {
    const s = wallPress(yaw);
    assert.equal(s.move.seated, false);
    checkBraced(s);
    const angle = yaw * Math.PI / 180;
    for (const { fk } of s.frames) {
      for (const side of ['L', 'R']) {
        const [x, , z] = contactOrigin(fk, 'supportHand' + side);
        assert.ok(Math.abs(x * Math.sin(angle) + z * Math.cos(angle) - 0.54) < 1e-6);
        assert.ok(Math.abs(fk.worldRot['hand' + side][4] + 1) < 1e-6);
      }
    }
  }
});

test('the checker separates vertical slide, lift and missing the edge of a rotated wall', () => {
  const s = wallPress(63), { rotation } = supportSurface(s.move);
  function nudge(i, hand, delta) {
    const pos = s.frames[i].fk.worldPos;
    pos[hand] = v3Add(pos[hand], m3MulVec(rotation, delta));
  }
  nudge(4, 'handR', [0, 0.08, 0]);
  nudge(6, 'handL', [0, 0, -0.1]);
  nudge(8, 'handL', [0.56, 0, 0]);
  const { errors } = checkSolvedMove(s);
  assert.ok(errors.some(e => e.code === 'contact-slide' && e.bone === 'supportHandR' && e.slideCm === 8));
  assert.ok(errors.some(e => e.code === 'contact-lift' && e.bone === 'supportHandL' && e.liftCm === 10));
  assert.ok(errors.some(e => e.code === 'support-miss' && e.bone === 'supportHandL'));
});

test('the head cannot pass through a wall even with both palms planted', () => {
  const { errors } = checkSolvedMove(wallPress(-60, 50));
  assert.ok(errors.some(e => e.code === 'wall-penetration' && e.bone === 'neck' && e.depthCm > 5));
  assert.ok(!errors.some(e => e.code === 'contact-slide' || e.code === 'contact-lift'));
});

test('a chair follows a single bracing hand even when it touches only between numbered poses', () => {
  const feet = ['footL', 'footR'];
  const pose = { arm: [-20, 0, 33], elbow: [-46, 0, 0], hand: [-24, 0, 0] };
  for (const [side, x] of [['L', 0.45], ['R', -0.45]]) {
    const hand = 'supportHand' + side;
    const touch = { ...pose, contacts: [...feet, hand] };
    const first = { ...pose, via: [touch, touch] };
    const s = solveMove(normalizeMove({ support: 'chair-back', contacts: feet, beat: 2, poses: [first, pose] }));
    const surface = supportSurface(s.move);
    assert.equal(surface.centerX, x);
    const report = checkSolvedMove(s);
    assert.deepEqual([...report.errors, ...report.warnings], []);
    const point = contactOrigin(s.sampleAt(1).fk, hand);
    const { gap, outside } = supportContact(surface, point);
    assert.ok(Math.abs(gap) < 0.001 && outside === 0);
    // a hand inherited from the move also counts, unless explicitly released.
    const other = side === 'R' ? 'supportHandL' : 'supportHandR';
    const chair = contacts => supportSurface(normalizeMove({
      support: 'chair-back', contacts: [...feet, other], poses: [{ ...touch, via: [{ ...pose, contacts }] }, touch],
    }));
    assert.equal(chair(undefined).centerX, 0);
    assert.equal(chair(feet).centerX, x);
  }
});
