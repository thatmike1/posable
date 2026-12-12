import { normalizeMove, solveMove, checkSolvedMove, type Move } from 'posable';

const move: Move = { poses: [{}, { arm: [-90, 0, 0] }] };
export const ok = checkSolvedMove(solveMove(normalizeMove(move))).ok;
// @ts-expect-error a solver import must not introduce DOM globals
document.createElement('canvas');
