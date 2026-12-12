import { segmentDistance } from './body.js';
import type { Bone, FK, Side } from './figure.js';
import { m3MulVec, v3Add, type Vec3 } from './math.js';

type Pair = 'arms' | 'legs';
type Axis = { bone: Bone; name: string; from: Vec3; to: Vec3; radius: number };
export type Crossing = {
  left: Axis; right: Axis; time: number; gap: number; overlap: number;
};

// thin cores, in metres, well inside the rendered limbs. allow the
// surfaces to touch during a clasp, a hug or a crossed-leg stretch.
function axes(fk: FK, side: Side, pair: Pair): Axis[] {
  const pos = fk.worldPos;
  const end = pair === 'legs' ? `foot${side}` as const : `hand${side}` as const;
  const at = (offset: Vec3) => v3Add(pos[end], m3MulVec(fk.worldRot[end], offset));
  if (pair === 'legs') {
    const hip = `leg${side}` as const, knee = `knee${side}` as const;
    return [
      { bone: hip, name: 'thigh', from: pos[hip], to: pos[knee], radius: 0.03 },
      { bone: knee, name: 'shin', from: pos[knee], to: pos[end], radius: 0.03 },
      { bone: end, name: 'shoe', from: at([0, -0.037, -0.022]), to: at([0, -0.037, 0.13]), radius: 0.02 },
    ];
  }
  const shoulder = `arm${side}` as const, elbow = `elbow${side}` as const;
  return [
    { bone: shoulder, name: 'upper arm', from: pos[shoulder], to: pos[elbow], radius: 0.022 },
    { bone: elbow, name: 'forearm', from: pos[elbow], to: pos[end], radius: 0.022 },
    { bone: end, name: 'palm', from: at([0, -0.013, 0]), to: at([0, -0.102, 0]), radius: 0.012 },
  ];
}

// retain just the deepest overlap for each pair of limbs over the move.
export function worstCrossing(fk: FK, time: number, pair: Pair, worst: Crossing | null) {
  const rightSide = axes(fk, 'R', pair);
  for (const left of axes(fk, 'L', pair)) {
    for (const right of rightSide) {
      const gap = segmentDistance(left.from, left.to, right.from, right.to);
      const overlap = left.radius + right.radius - gap;
      if (overlap > (worst?.overlap ?? 0)) worst = { left, right, gap, overlap, time };
    }
  }
  return worst;
}
