import type { Projection } from '../camera.js';
import type { Side } from '../figure.js';
import { paint, span, type Layer } from './depth.js';
import { equipmentLayers } from './equipment.js';
import { handGeometry, type Digit } from '../hands.js';
import { m3MulVec, v3Add, v3Lerp, type Mat3, type Vec3 } from '../math.js';
import {
  boneFocusWeight, buildBoxMesh, lerpHexColor, projectMesh, scaleHexColor, tracePoly, traceRoundedPoly,
  type Palette,
} from './primitives.js';
import type { Context, Mesh, RenderState } from './types.js';

const palm = buildBoxMesh([0.044, 0.045, 0.016], { topScaleX: 0.68, botScaleZ: 0.82 });
const forearm = buildBoxMesh([0.039, 0.125, 0.032], { botScaleX: 0.69, botScaleZ: 0.7 });

// the pressing palm can pass in front of the fingers while its forearm
// remains behind the other arm. sort these parts with the rest of the pose.
export function handLayers(
  parts: Layer[], state: RenderState, side: Side, P: Palette, round: boolean, bodyColour?: string,
) {
  const { camera, frame, fk } = state;
  const hand = `hand${side}` as const;
  const elbow = `elbow${side}` as const;
  const { wrist, rotation, digits } = handGeometry(fk, side, frame.fingers?.[side]);
  const scale = camera.project(wrist).scale;
  const close = camera.view === 'hands';
  const line = Math.min(2.4, scale * (close ? 0.002 : 0.0045), state.width * 0.005);
  // use the same camera and focus shading as a simple hand. in close-up,
  // keep both palms light so the finger bends and thumb remain distinct.
  const focus = boneFocusWeight(hand, state);
  const skin = bodyColour ?? lerpHexColor(P.nearLower, P.accentNearLower, focus * 0.28);

  function part(center: Vec3, orientation: Mat3, mesh: Mesh, colour: string, curve: number) {
    const { faces, hull } = projectMesh(center, orientation, mesh.verts, mesh.faces, camera, colour);
    const depth = camera.project(center).depth;
    const arm = mesh === forearm;
    const a = camera.project(arm ? fk.worldPos[elbow] : wrist);
    const b = camera.project(arm ? wrist : v3Add(wrist, m3MulVec(rotation, [0, -0.084, 0])));
    parts.push({ hand: side, depth, span: span(a, b, 0.04), draw(c) {
      c.save();
      c.lineJoin = 'round';
      if (round) traceRoundedPoly(c, hull, scale * curve);
      else tracePoly(c, hull);
      c.fillStyle = colour;
      c.fill();
      c.lineWidth = line * 1.8;
      c.strokeStyle = P.outline;
      c.stroke();
      c.clip();
      if (round) {
        const { x, y } = camera.project(center);
        const g = c.createLinearGradient(x - scale * 0.04, y, x + scale * 0.04, y);
        g.addColorStop(0, scaleHexColor(colour, 0.9));
        g.addColorStop(0.35, scaleHexColor(colour, 1.06));
        g.addColorStop(1, scaleHexColor(colour, 0.78));
        c.fillStyle = g;
        c.fill();
      } else {
        for (const f of faces) {
          tracePoly(c, f.pts);
          c.fillStyle = f.color;
          c.fill();
        }
      }
      c.restore();
    } });
  }

  if (close) part(v3Lerp(fk.worldPos[elbow], wrist, 0.5), fk.worldRot[elbow], forearm, P.nearLower, 0.01);
  part(v3Add(wrist, m3MulVec(rotation, [0, -0.039, 0])), rotation, palm, skin, 0.021);
  for (const digit of digits) {
    const projected = digit.joints.map(camera.project);
    if (!round && digit.name !== 'thumb') {
      // extend the square base into the knuckle, including when the finger points away.
      const base = v3Add(digit.joints[0], m3MulVec(rotation, [0, 0.012, 0]));
      projected.unshift(camera.project(base));
    }
    // a thumb wrapping over the palm must not disappear behind the palm's centre.
    const depth = digit.name === 'thumb' ? projected[3].depth :
      projected.reduce((d, p) => d + p.depth, 0) / projected.length;
    const colour = bodyColour ?? lerpHexColor(P.nearLower, P.accentNearLower, focus * (digit.name === 'thumb' ? 0.47 : 1));
    const thumb = digit.name === 'thumb';
    if (thumb) {
      // the base stays attached even as the last two joints cross in front of the palm.
      parts.push({ hand: side, depth: projected[0].depth, span: span(projected[0], projected[1], digit.radius), draw(c) {
        drawDigit(c, digit, projected.slice(0, 2), round, skin, line, P);
      } });
    }
    const tips = thumb ? projected.slice(1) : projected;
    parts.push({
      hand: side, depth, span: span(tips[0], tips[tips.length - 1], digit.radius),
      draw(c) { drawDigit(c, digit, tips, round, colour, line, P); },
    });
  }
}

function drawDigit(
  c: Context, digit: Digit, points: Projection[], round: boolean, colour: string, line: number, P: Palette,
) {
  c.save();
  c.lineCap = round ? 'round' : 'butt';
  c.lineJoin = round ? 'round' : 'bevel';
  const width = digit.radius * points[0].scale * 2;
  const path = (size: number, colour: string) => {
    c.beginPath();
    c.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) c.lineTo(p.x, p.y);
    c.lineWidth = size;
    c.strokeStyle = colour;
    c.stroke();
  };
  path(width + 1.6 * line, P.outline);
  path(width, colour);
  const spans = points.slice(1).map((b, i) => {
    const a = points[i];
    const radius = digit.radius * (a.scale + b.scale) * 0.5 * (1 - 0.065 * i);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = length ? (a.y - b.y) / length : 1;
    const ny = length ? (b.x - a.x) / length : 0;
    const stroke = (width: number, style: string | CanvasGradient) => {
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.lineWidth = width;
      c.strokeStyle = style;
      c.stroke();
    };
    return { a, b, stroke, radius, length, nx, ny };
  });
  spans.sort((s, t) => t.a.depth + t.b.depth - s.a.depth - s.b.depth);
  for (const { a, b, stroke, radius, length, nx, ny } of spans) {
    const x = nx * radius, y = ny * radius;
    const g = c.createLinearGradient(a.x - x, a.y - y, a.x + x, a.y + y);
    g.addColorStop(0, scaleHexColor(colour, 0.8));
    g.addColorStop(round ? 0.35 : 0.21, scaleHexColor(colour, 1.13));
    g.addColorStop(1, scaleHexColor(colour, 0.95));
    stroke(2 * radius, g);
    if (!round && b === points[points.length - 1]) {
      c.beginPath();
      c.moveTo(b.x - x, b.y - y);
      c.lineTo(b.x + x, b.y + y);
      c.lineWidth = line;
      c.strokeStyle = P.outline;
      c.stroke();
    }
    if (b !== points[points.length - 1] && length > radius) {
      c.beginPath();
      c.moveTo(b.x - x * 0.76, b.y - y * 0.76);
      c.quadraticCurveTo(b.x - y * 0.3, b.y + x * 0.3, b.x + x * 0.76, b.y + y * 0.76);
      c.lineWidth = line * 0.7;
      c.strokeStyle = P.innerEdge;
      c.stroke();
    }
  }
  c.restore();
}

export function drawHandView(ctx: Context, state: RenderState, palette: Palette, round: boolean) {
  if (state.camera.view !== 'hands') return false;
  const { fingers, props } = state.frame;
  const layers: Layer[] = [];
  if (props) equipmentLayers(state, palette, layers);
  for (const side of ['L', 'R'] as const) {
    if (fingers && !fingers[side]) continue;
    handLayers(layers, state, side, palette, round);
  }
  paint(ctx, layers);
  return true;
}
