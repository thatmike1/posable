// the portfolio has its own React root. import only the pieces this stage uses,
// without the player, its custom element, or the exercise catalogue.
import { createCamera } from '../../dist/esm/camera.js';
import { evaluateFK } from '../../dist/esm/figure.js';
import { roundLook } from '../../dist/esm/looks/round.js';
import { expandPose, normalizeMove } from '../../dist/esm/move.js';
import { solveMove } from '../../dist/esm/solver.js';
import { mountDance } from './dance.js';

export function mount(host: HTMLElement): () => void {
  return mountDance(host, { createCamera, evaluateFK, roundLook, expandPose, normalizeMove, solveMove });
}
