// authoring observations for standing movements, including undeclared steps.
// a glide, a fast change of direction or a hand brace can all be intentional.
import { getWorldContactPoints, type FK } from './figure.js';
import { balancePoint } from './flight.js';
import { clamp, convexHull2D, v3Lerp, type Vec3 } from './math.js';
import type { Frame } from './solver.js';
import type { Foot } from './contacts.js';

type Mark = { metres: number; time: number };
type Step = { start: number; end: number; travel: number };
type Track = { contacts: Step[]; maxSlide: Step | null; maxLift: Mark };
const touching = 0.006;

function shoe(fk: FK, foot: Foot) {
  const p = getWorldContactPoints(fk, [foot]).map(q => q.pos);
  // the midpoints are stationary when a heel or toe pivots in place.
  p.push(v3Lerp(p[0], p[1], 0.5), v3Lerp(p[2], p[3], 0.5));
  return p;
}

function track() {
  const result: Track = { contacts: [], maxSlide: null, maxLift: { metres: -Infinity, time: 0 } };
  let previous: Vec3[] | undefined, window: Step | undefined;

  function add(points: Vec3[], time: number) {
    const metres = Math.max(0, Math.min(...points.map(p => p[1])));
    if (metres > result.maxLift.metres) result.maxLift = { metres, time };
    if (metres > touching) {
      previous = undefined;
      window = undefined;
      return;
    }
    if (!window) {
      window = { start: time, end: time, travel: 0 };
      result.contacts.push(window);
    }
    if (previous) {
      // a shoe can roll. only count travel that even the least moving
      // point shared by both contact patches had to make.
      let least = Infinity;
      for (let i = 0; i < points.length; i++) {
        const a = previous[i], b = points[i];
        if (a[1] > touching || b[1] > touching) continue;
        least = Math.min(least, Math.hypot(a[0] - b[0], a[2] - b[2]));
      }
      if (least < Infinity) window.travel += least;
    }
    window.end = time;
    if (!result.maxSlide || window.travel > result.maxSlide.travel) result.maxSlide = window;
    previous = points;
  }
  return { add, result };
}

// horizontal distance from the estimated balance point to the sole
// support polygon. the hull can collapse to one point or a line.
function outside([x, , z]: Vec3, points: Vec3[]) {
  const hull = convexHull2D(points.map(p => ({ x: p[0], y: p[2] })));
  let inside = hull.length >= 3, best = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    const u = b.x - a.x, v = b.y - a.y;
    const dx = x - a.x, dz = z - a.y;
    if (u * dz < v * dx) inside = false;
    const t = clamp((u * dx + v * dz) / (u * u + v * v || 1), 0, 1);
    best = Math.min(best, Math.hypot(dx - t * u, dz - t * v));
  }
  return inside ? 0 : best;
}

export function trackFeet(frames: readonly Frame[]) {
  if (!frames.length) throw new RangeError('Choose at least one frame to track');
  const left = track(), right = track();
  let maxGap: Mark | null = null, offFloor = 0;
  let last = -Infinity;
  for (const { time, fk } of frames) {
    if (!(Number.isFinite(time) && time >= last)) throw new RangeError('Supply frames in time order');
    last = time;
    const l = shoe(fk, 'footL'), r = shoe(fk, 'footR');
    left.add(l, time);
    right.add(r, time);
    const ground = l.concat(r).filter(p => p[1] <= touching);
    if (!ground.length) {
      offFloor++;
      continue;
    }
    const metres = outside(balancePoint(fk), ground);
    if (!maxGap || metres > maxGap.metres) maxGap = { metres, time };
  }
  return { footL: left.result, footR: right.result, maxGap, offFloor };
}
