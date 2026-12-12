import { paint, span } from './depth.js';
import { equipmentLayers } from './equipment.js';
import { handGeometry } from '../hands.js';
import { m3MulVec, v3Add, v3Lerp } from '../math.js';
import { boneFocusWeight, buildBoxMesh, lerpHexColor, projectMesh, scaleHexColor, tracePoly, traceRoundedPoly, } from './primitives.js';
const palm = buildBoxMesh([0.044, 0.045, 0.016], { topScaleX: 0.68, botScaleZ: 0.82 });
const forearm = buildBoxMesh([0.039, 0.125, 0.032], { botScaleX: 0.69, botScaleZ: 0.7 });
export function drawHand(ctx, state, side, P, round) {
    const { camera, frame, fk } = state;
    const hand = `hand${side}`;
    const elbow = `elbow${side}`;
    const { wrist, rotation, digits } = handGeometry(fk, side, frame.fingers?.[side]);
    const scale = camera.project(wrist).scale;
    const line = Math.min(2.4, scale * 0.002, state.width * 0.005);
    const close = camera.view === 'hands';
    const base = close ? P.nearLower : side === 'L' ? P.nearLower : P.farLower;
    const accent = close || side === 'L' ? P.accentNearLower : P.accentFarLower;
    const focus = boneFocusWeight(hand, state);
    const skin = lerpHexColor(base, accent, focus * 0.28);
    const parts = [];
    function part(center, orientation, mesh, colour, curve) {
        const { faces, hull } = projectMesh(center, orientation, mesh.verts, mesh.faces, camera, colour);
        const depth = camera.project(center).depth;
        parts.push({ depth, draw(c) {
                c.save();
                c.lineJoin = 'round';
                if (round)
                    traceRoundedPoly(c, hull, scale * curve);
                else
                    tracePoly(c, hull);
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
                }
                else {
                    for (const f of faces) {
                        tracePoly(c, f.pts);
                        c.fillStyle = f.color;
                        c.fill();
                    }
                }
                c.restore();
            } });
    }
    if (close)
        part(v3Lerp(fk.worldPos[elbow], wrist, 0.5), fk.worldRot[elbow], forearm, base, 0.01);
    part(v3Add(wrist, m3MulVec(rotation, [0, -0.039, 0])), rotation, palm, skin, 0.021);
    for (const digit of digits) {
        const projected = digit.joints.map(camera.project);
        if (!round && digit.name !== 'thumb') {
            const base = v3Add(digit.joints[0], m3MulVec(rotation, [0, 0.012, 0]));
            projected.unshift(camera.project(base));
        }
        const depth = digit.name === 'thumb' ? projected[3].depth :
            projected.reduce((d, p) => d + p.depth, 0) / projected.length;
        const colour = lerpHexColor(base, accent, focus * (digit.name === 'thumb' ? 0.47 : 1));
        const thumb = digit.name === 'thumb';
        if (thumb) {
            parts.push({ depth: projected[0].depth, draw(c) {
                    drawDigit(c, digit, projected.slice(0, 2), round, skin, line, P);
                } });
        }
        const tips = thumb ? projected.slice(1) : projected;
        parts.push({ depth, draw(c) { drawDigit(c, digit, tips, round, colour, line, P); } });
    }
    parts.sort((a, b) => b.depth - a.depth);
    for (const item of parts)
        item.draw(ctx);
}
function drawDigit(c, digit, points, round, colour, line, P) {
    c.save();
    c.lineCap = round ? 'round' : 'butt';
    c.lineJoin = round ? 'round' : 'bevel';
    const width = digit.radius * points[0].scale * 2;
    const path = (size, colour) => {
        c.beginPath();
        c.moveTo(points[0].x, points[0].y);
        for (const p of points.slice(1))
            c.lineTo(p.x, p.y);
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
        const stroke = (width, style) => {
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
export function drawHandView(ctx, state, palette, round) {
    if (state.camera.view !== 'hands')
        return false;
    const { fingers, props } = state.frame;
    const layers = [];
    if (props)
        equipmentLayers(state, palette, layers);
    for (const side of ['L', 'R']) {
        if (fingers && !fingers[side])
            continue;
        if (!props)
            drawHand(ctx, state, side, palette, round);
        else {
            const q = state.camera.project(state.fk.worldPos[`hand${side}`]);
            layers.push({ depth: q.depth, span: span(q, q, 0.075), draw: c => drawHand(c, state, side, palette, round) });
        }
    }
    if (props)
        paint(ctx, layers);
    return true;
}
