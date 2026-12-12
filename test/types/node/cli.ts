import { normalizeMove, solveMove, checkSolvedMove, type Move } from 'posable';
import { playbackFrames, placeFeet, aimLimb, aimPalm, mirrorPose, measure, trackFeet, trackGap, trackPoint, type ReachGoal } from 'posable/author';

const move: Move = { poses: [{}, { arm: [-90, 0, 0] }] };
export const ok = checkSolvedMove(solveMove(normalizeMove(move))).ok;
const solved = solveMove(normalizeMove(move));
const frames = playbackFrames(solved, { substeps: 4 });
checkSolvedMove({ ...solved, frames });
const frame = frames[0];
const goal: ReachGoal = {
  end: 'handR', target: measure(frame).points.palmR,
  rotation: [-90, 0, 0], marker: [0, -0.06, -0.025], bendToward: [-0.4, 1, 0],
};
const result = aimLimb(frame.fk, goal);
if (result.ok) move.poses.push(mirrorPose(result.angles));
else Math.abs(result.max - result.distance);
// @ts-expect-error a marker needs an orientation
aimLimb(frame.fk, { ...goal, rotation: undefined });
// @ts-expect-error use along or an absolute rotation
aimLimb(frame.fk, { ...goal, along: 0.1 });
// @ts-expect-error a solver import must not introduce DOM globals
document.createElement('canvas');

const jumping: Move = { poses: [{ via: [{ airborne: true }] }, { airborne: true }] };
const inAir = measure(solveMove(normalizeMove(jumping)).sampleAt(0.2));
if (inAir.airborne) Math.round(inAir.points.balance[1]);

trackFeet([frame]).footL.maxSlide?.travel.toFixed(2);
trackPoint([frame], 'thumbL', ['kneeR', 'legR']).distance.max.metres.toFixed(2);
// @ts-expect-error use a named point, including its side
trackPoint([frame], 'knee');
trackGap([frame], ['elbowL', 'handL'], ['elbowR', 'handR']).distance.min.time.toFixed(3);
// @ts-expect-error a segment requires both endpoints
trackGap([frame], ['elbowL'], ['elbowR', 'handR']);

const step = placeFeet({ footL: { x: 0.19, pitch: 32 }, footR: { x: -0.12 }, bend: 18 });
move.poses.push({ ...step, via: [mirrorPose(step)] });
step.footR[0].toFixed(2);
// @ts-expect-error a stance specifies both feet
placeFeet({ footL: { x: 0.1 } });

const palmGoal: import('posable/author').PalmGoal = {
  end: 'handL', target: [0.24, 1.05, 0.36], palmNormal: [0, -1, 0], fingerDirection: [0, 0, 1],
};
const palm = aimPalm(frame.fk, palmGoal);
if (palm.ok) move.poses.push(palm.angles);
else if (palm.reason === 'out-of-reach') Math.max(palm.max, palm.distance);
// @ts-expect-error a palm is on a hand
aimPalm(frame.fk, { ...palmGoal, end: 'footR' });
// @ts-expect-error both the palm plane and the finger direction are required
aimPalm(frame.fk, { end: 'handL', target: [0, 0, 0], palmNormal: [0, -1, 0] });
