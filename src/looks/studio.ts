import type { Camera } from '../camera.js';
import { SEAT_HEIGHT, SIDES, type Bone, type Bounds } from '../figure.js';
import { m3FromEulerYZX, m3MulVec, v3Add, v3Lerp, type Vec3 } from '../math.js';
import type { NormalizedMove } from '../move.js';
import { PALM, supportContact, supportSurface, type Surface } from '../support.js';
import { equipmentLayers } from './equipment.js';
import { drawHandView } from './hands.js';
import { buildBoxMesh, projectMesh, scaleHexColor, tracePoly, traceRoundedPoly, type Palette } from './primitives.js';
import type { Context, Drawable, RenderState } from './types.js';

// a spread arm can make the pose wider than it is long. for lying poses
// align the mat to the body, even when it lies diagonally to the grid.
const orientations = new WeakMap<NormalizedMove, [number, number]>();
function matAxis(move: NormalizedMove, bounds: Bounds): [number, number] {
  const cached = orientations.get(move);
  if (cached) return cached;
  let x = 0, z = 0;
  for (const pose of move.poses) {
    if (!pose.rotDeg.hips) continue;
    const r = m3FromEulerYZX(...pose.rotDeg.hips);
    x += r[1];
    z += r[7];
  }
  const length = Math.hypot(x, z);
  const wide = bounds.max[0] - bounds.min[0] > Math.max(1.3, (bounds.max[2] - bounds.min[2]) * 1.25);
  const axis: [number, number] = length > 0.8 * move.poses.length
    ? [x / length, z / length] : wide ? [1, 0] : [0, 1];
  orientations.set(move, axis);
  return axis;
}

// one fixed reference plane per motion. a sliding foot or a travelling pelvis
// should move over the mat, never drag the mat or shift the grid by a cell.
function floor(ctx: Context, camera: Camera, P: Palette, bounds: Bounds, mat: NormalizedMove | null) {
  const [x, , z] = bounds.center;
  const point = (dx: number, dz: number) => camera.project([x + dx, 0, z + dz]);
  // keep the same grid spacing under both ends of a travelling move.
  // for very long paths enlarge the cells instead of drawing unbounded lines.
  const width = bounds.max[0] - bounds.min[0], depth = bounds.max[2] - bounds.min[2];
  const step = Math.max(0.32, width / 22, depth / 22);
  const cells = (extent: number) => extent <= 2.56 ? 4 : Math.ceil(extent / (2 * step)) + 1;
  const across = cells(width), back = cells(depth);
  ctx.save();
  ctx.lineWidth = Math.min(1.15, Math.max(0.7, camera.height / 290));
  const limit = Math.max(across, back) - 1;
  for (let i = -limit; i <= limit; i++) {
    const d = i * step;
    const colour = i === 0 ? P.axis : P.grid;
    for (const alongX of [false, true]) {
      const count = (alongX ? back : across) - 1;
      if (Math.abs(i) > count) continue;
      const span = (alongX ? across : back) * step;
      const distance = 3 * i / count;
      ctx.globalAlpha = (mat ? 0.32 : 0.78) * (1 - 0.08 * distance * distance) * (i ? 1 : 0.72);
      const a = alongX ? point(-span, d) : point(d, -span);
      const b = alongX ? point(span, d) : point(d, span);
      if (a.depth < 0.15 || b.depth < 0.15) continue;
      const fade = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      fade.addColorStop(0, 'transparent');
      const edge = Math.min(0.33, step * 2 / span);
      fade.addColorStop(edge, colour);
      fade.addColorStop(1 - edge, colour);
      fade.addColorStop(1, 'transparent');
      ctx.strokeStyle = fade;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  if (mat) {
    const [dx, dz] = matAxis(mat, bounds);
    const at = (u: number, v: number) => point(u * dz + v * dx, v * dz - u * dx);
    const corners = [at(-0.49, -1.05), at(0.49, -1.05), at(0.49, 1.05), at(-0.49, 1.05)];
    if (corners.every(p => p.depth > 0.15)) {
      ctx.globalAlpha = 1;
      traceRoundedPoly(ctx, corners, point(0, 0).scale * 0.082);
      ctx.fillStyle = P.mat;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = P.matBorder;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function shadows(ctx: Context, { camera, fk, frame }: RenderState, P: Palette) {
  const w = fk.worldPos;
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, P.shadow);
  shade.addColorStop(0.18, P.shadow);
  shade.addColorStop(1, 'transparent');
  // the projected disk narrows toward the horizon. as a contact lifts,
  // the shadow spreads out and fades instead of detaching from the floor.
  function patch(p: Vec3, radius: number, maxHeight: number, opacity = 1) {
    const height = Math.max(0, p[1]);
    if (height >= maxHeight) return;
    const centre = camera.project([p[0], 0, p[2]]);
    if (centre.depth < 0.15) return;
    const rx = (radius + height * 0.18) * centre.scale;
    const ry = Math.max(1.75, rx * Math.max(0.12, camera.pos[1] / centre.depth));
    ctx.save();
    ctx.globalAlpha = opacity * (1 - height / maxHeight);
    ctx.translate(centre.x, centre.y);
    ctx.scale(rx, ry);
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const at = (bone: Bone, local: Vec3) => v3Add(w[bone], m3MulVec(fk.worldRot[bone], local));
  for (const s of SIDES) {
    patch(at(`foot${s}`, [0, -0.08, -0.012]), 0.161, 0.46);
    patch(at(`foot${s}`, [0, -0.08, 0.117]), 0.153, 0.46);
    patch(at(`hand${s}`, PALM), 0.14, 0.28);
    patch(w[`elbow${s}`], 0.123, 0.22);
    patch(w[`knee${s}`], 0.161, 0.26);
    patch(v3Lerp(w[`knee${s}`], w[`foot${s}`], 0.5), 0.18, 0.24, 0.65);
    patch(v3Lerp(w[`knee${s}`], w[`leg${s}`], 0.5), 0.21, 0.31, 0.6);
  }
  patch(w.hips, 0.32, 0.57);
  patch(at('spine', [0, 0.24, 0]), 0.321, 0.5);
  patch(at('neck', [0, 0.186, 0.01]), 0.22, 0.35);
  if (frame.props) for (const prop of frame.props) {
    if (prop.kind !== 'band') patch(prop.center, prop.kind === 'mouse' ? 0.1 : 0.19, 0.5);
  }
  return patch;
}

// a translucent wall stays behind the figure, including when the viewer
// rotates the camera to look through it. palm shadows sit in the wall plane.
function wall({ camera, fk }: RenderState, surface: Surface, P: Palette): Drawable {
  const { rotation, halfWidth: w, height: h, front } = surface;
  const at = (x: number, y: number) => camera.project(m3MulVec(rotation, [x, y, front]));
  const corners = [at(-w, 0), at(w, 0), at(w, h), at(-w, h)];
  return {
    depth: Infinity,
    draw(ctx) {
      if (corners.some(p => p.depth < 0.15)) return;
      ctx.save();
      const top = at(0, h), bottom = at(0, 0);
      const wash = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
      wash.addColorStop(0, P.bgTop);
      wash.addColorStop(1, P.chair);
      tracePoly(ctx, corners);
      ctx.fillStyle = wash;
      ctx.globalAlpha = 0.67;
      ctx.fill();
      ctx.strokeStyle = P.outline;
      ctx.lineWidth = Math.max(0.9, Math.min(1.6, bottom.scale * 0.007));
      ctx.globalAlpha = 0.45;
      ctx.stroke();
      ctx.clip();
      tracePoly(ctx, [corners[0], corners[1], at(w, 0.065), at(-w, 0.065)]);
      ctx.fillStyle = P.outline;
      ctx.globalAlpha = 0.14;
      ctx.fill();
      for (const side of SIDES) {
        const hand = `hand${side}` as const;
        const palm = v3Add(fk.worldPos[hand], m3MulVec(fk.worldRot[hand], PALM));
        const { u, v, gap } = supportContact(surface, palm);
        if (Math.abs(gap) >= 0.15) continue;
        const c = at(u, v), x = at(u + 0.11, v), y = at(u, v + 0.14);
        ctx.save();
        ctx.transform(x.x - c.x, x.y - c.y, y.x - c.x, y.y - c.y, c.x, c.y);
        const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        shadow.addColorStop(0, P.shadow);
        shadow.addColorStop(1, 'transparent');
        ctx.globalAlpha = 1 - Math.abs(gap) / 0.15;
        ctx.fillStyle = shadow;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      ctx.restore();
    },
  };
}

// the prop stays fixed in the scene as the figure moves.
function buildSupport(
  state: RenderState, palette: Palette, patch?: ReturnType<typeof shadows>,
): Drawable[] {
  const { camera, move } = state;
  const { chair: color, outline } = palette;
  const surface = supportSurface(move);
  if (!surface) return [];
  if (surface.kind === 'wall') return [wall(state, surface, palette)];
  const { kind, rotation, centerX, halfWidth, height, back, front } = surface;
  const drawables: Drawable[] = [];

  function part(local: Vec3, half: Vec3, tone = 1, rounding = 0, behind = 0.045) {
    const center = m3MulVec(rotation, [local[0] + centerX, local[1], local[2]]);
    const mesh = buildBoxMesh(half);
    const base = scaleHexColor(color, tone);
    const { faces, hull } = projectMesh(center, rotation, mesh.verts, mesh.faces, camera, base, [0.83, 1.08]);
    const p = camera.project(center);
    drawables.push({
      depth: p.depth + behind,
      draw(ctx) {
        ctx.save();
        ctx.lineJoin = 'round';
        if (rounding) traceRoundedPoly(ctx, hull, rounding * p.scale);
        else tracePoly(ctx, hull);
        ctx.fillStyle = base;
        ctx.fill();
        ctx.clip();
        for (const f of faces) {
          tracePoly(ctx, f.pts);
          ctx.fillStyle = f.color;
          ctx.fill();
        }
        ctx.restore();
        ctx.save();
        if (rounding) traceRoundedPoly(ctx, hull, rounding * p.scale);
        else tracePoly(ctx, hull);
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(0.9, Math.min(1.5, p.scale * 0.006));
        ctx.globalAlpha = 0.69;
        ctx.strokeStyle = outline;
        ctx.stroke();
        ctx.restore();
      },
    });
  }

  const middle = (front + back) / 2;
  const halfDepth = (front - back) / 2;
  if (kind === 'couch') {
    for (const x of [-0.3, 0, 0.3]) patch?.([x, 0, middle], 0.37, 1);
    part([0, 0.052, middle], [halfWidth - 0.09, 0.052, halfDepth - 0.075], 0.71);
    part([0, 0.19, middle], [halfWidth - 0.015, 0.128, halfDepth - 0.02], 0.91, 0.025);
    part([0, height - 0.07, middle], [halfWidth, 0.07, halfDepth], 1, 0.038, 0.14);
    return drawables;
  }
  const rail = kind === 'chair-back';
  const z = rail ? middle + 0.22 : middle;
  const depth = rail ? 0.23 : halfDepth;
  const width = rail ? 0.25 : halfWidth;
  const legHeight = SEAT_HEIGHT - 0.045;
  for (const side of [-1, 1]) {
    const x = side * (width - 0.04);
    for (const end of [-1, 1]) {
      const legZ = z + end * (depth - 0.04);
      part([x, legHeight / 2, legZ], [0.019, legHeight / 2, 0.019], 0.88);
      patch?.(m3MulVec(rotation, [x + centerX, 0, legZ]), 0.091, 1, 0.78);
    }
    if (kind !== 'stool') {
      const high = rail ? height - 0.03 : 0.87;
      part([x, (high + legHeight) / 2, z - depth + 0.01], [0.017, (high - legHeight) / 2, 0.016], 0.88);
    }
  }
  part([0, SEAT_HEIGHT - 0.0225, z], [width, 0.0225, depth], 1, 0.012, 0.09);
  if (rail) part([0, height - 0.048, middle], [halfWidth, 0.048, halfDepth], 1, 0.014, 0.15);
  else if (kind === 'chair') part([0, 0.83, back + 0.015], [width - 0.015, 0.112, 0.021], 1, 0.02);
  return drawables;
}

export function drawStudio(ctx: Context, state: RenderState, P: Palette, round: boolean) {
  const { width, height, dpr, camera, move, seated, worldBounds } = state;
  const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
  grad.addColorStop(0, P.bgTop);
  grad.addColorStop(1, P.bgBottom);
  ctx.fillStyle = grad;
  // cover the entire rounded bitmap, including the last pixel at fractional zoom.
  ctx.fillRect(0, 0, Math.round(width * dpr) / dpr, Math.round(height * dpr) / dpr);
  if (drawHandView(ctx, state, P, round)) return null;

  let patch: ReturnType<typeof shadows> | undefined;
  if (camera.pos[1] > 0) {
    const mat = !seated && (move.view === 'floor' || (worldBounds?.max[1] ?? Infinity) < 1.35);
    if (worldBounds) floor(ctx, camera, P, worldBounds, mat ? move : null);
    patch = shadows(ctx, state, P);
  }
  const layers = buildSupport(state, P, patch);
  if (state.frame.props) equipmentLayers(state, P, layers);
  return layers;
}
