import type { Projection } from '../camera.js';
import type { Side } from '../figure.js';
import { clamp } from '../math.js';
import type { Context, Drawable } from './types.js';

// sort overlapping volumes by their depth where they cross. a wrist can reach
// in front of a thigh while the shoulder is well behind it. a single average
// depth for the arm would hide the hand or put the shoulder on the wrong side.
type Span = { a: Projection; b: Projection; radius: number };
export type Layer = Drawable & { span?: Span; hand?: Side; joint?: 'pelvis' | 'chest' | 'neck' | 'head' };

export function span(a: Projection, b: Projection, radius: number): Span {
  return { a, b, radius: radius * (a.scale + b.scale) / 2 };
}

function difference(first: Layer, second: Layer) {
  // a neck starts inside the collar and ends inside the head. sliding
  // its entire base across the shirt would look like a sudden shrug.
  if (first.joint === 'neck' && (second.joint === 'head' || second.joint === 'chest')) return 1;
  if (second.joint === 'neck' && (first.joint === 'head' || first.joint === 'chest')) return -1;
  // a curled thumb and the fingers of the same hand use their own order.
  if (first.hand && first.hand === second.hand) return 0;
  const x = first.span, y = second.span;
  if (!x || !y) return 0;
  const a = x.a, b = x.b, c = y.a, d = y.b;
  const radius = x.radius + y.radius;
  if (Math.max(a.x, b.x) + radius < Math.min(c.x, d.x) || Math.min(a.x, b.x) > Math.max(c.x, d.x) + radius ||
      Math.max(a.y, b.y) + radius < Math.min(c.y, d.y) || Math.min(a.y, b.y) > Math.max(c.y, d.y) + radius) return 0;

  const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
  const wx = a.x - c.x, wy = a.y - c.y;
  const u2 = ux * ux + uy * uy, v2 = vx * vx + vy * vy;
  const uv = ux * vx + uy * vy, uw = ux * wx + uy * wy, vw = vx * wx + vy * wy;
  const det = u2 * v2 - uv * uv;
  let t = det > 1e-5 ? clamp((uv * vw - v2 * uw) / det, 0, 1) : 0.5;
  const s = v2 > 1e-5 ? clamp((uv * t + vw) / v2, 0, 1) : 0.5;
  if (u2 > 1e-5) t = clamp((uv * s - uw) / u2, 0, 1);
  const dx = wx + t * ux - s * vx, dy = wy + t * uy - s * vy;
  if (dx * dx + dy * dy > radius * radius) return 0;

  // interpolate reciprocal depth in screen space. near-coincident axes
  // (e.g. at the elbow) keep their ordinary depth order.
  const delta = 1 / ((1 - t) / a.depth + t / b.depth) - 1 / ((1 - s) / c.depth + s / d.depth);
  const tolerance = first.hand && second.hand ? 0.003 : 0.048;
  return Math.abs(delta) > tolerance ? delta : 0;
}

export function paint(ctx: Context, parts: Layer[]) {
  parts.sort((a, b) => b.depth - a.depth);
  // use the ordinary painter's order to break ties and cycles. only pairs
  // that overlap have an ordering constraint.
  const n = parts.length, before = new Uint8Array(n * n), count = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = difference(parts[i], parts[j]);
      if (!d) continue;
      const far = d > 0 ? i : j, near = d > 0 ? j : i;
      before[far * n + near] = 1;
      count[near]++;
    }
  }
  for (let i = 0; i < n; i++) {
    let pick = 0;
    for (let j = 0; j < n && count[pick]; j++) if (count[j] < count[pick]) pick = j;
    parts[pick].draw(ctx);
    count[pick] = 255;
    for (let j = 0; j < n; j++) if (before[pick * n + j] && count[j] !== 255) count[j]--;
  }
}
