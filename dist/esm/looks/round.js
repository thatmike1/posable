import { LIMBS } from '../figure.js';
import { thumbSide } from '../hands.js';
import { clamp, convexHull2D, m3ToEulerYZX, smoothstep } from '../math.js';
import { paint, span, surface } from './depth.js';
import { drawFace } from './faces.js';
import { handLayers } from './hands.js';
import { boneFocusWeight, lerpHexColor, SAGE_PALETTE, scaleHexColor, resolvePalette } from './primitives.js';
import { at, chest, colours, ellipses, palm, pelvis, pen, projectRings, shoe, sectionPath, silhouette } from './solids.js';
import { drawStudio } from './studio.js';
const torso = ellipses(chest);
const shorts = ellipses(pelvis);
const hand = ellipses(palm);
const foot = ellipses(shoe);
function segment(a, b, r0, r1, bulge) {
    const w = a.scale * r0, h = b.scale * r1, path = new Path2D();
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy), axis = Math.atan2(dy, dx);
    if (length <= Math.abs(w - h) + 0.01) {
        const p = w > h ? a : b;
        path.arc(p.x, p.y, Math.max(w, h), 0, Math.PI * 2);
        return path;
    }
    const theta = Math.acos((w - h) / length);
    const x = Math.cos(axis - theta), y = Math.sin(axis - theta);
    const u = Math.cos(axis + theta), v = Math.sin(axis + theta);
    const swell = Math.min(length * 0.12, bulge * (a.scale + b.scale) / 2);
    const p = a.x + dx * 0.28, q = a.y + dy * 0.28;
    const m = a.x + dx * 0.70, n = a.y + dy * 0.70;
    path.moveTo(a.x + w * x, a.y + w * y);
    path.bezierCurveTo(p + x * (w + swell), q + y * (w + swell), m + x * h, n + y * h, b.x + h * x, b.y + h * y);
    path.arc(b.x, b.y, h, axis - theta, axis + theta);
    path.bezierCurveTo(m + u * h, n + v * h, p + u * (w + swell), q + v * (w + swell), a.x + w * u, a.y + w * v);
    path.arc(a.x, a.y, w, axis + theta, axis - theta + 2 * Math.PI);
    path.closePath();
    return path;
}
function shade(ctx, a, b, radius, colour) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = smoothstep(Math.hypot(dx, dy) / radius);
    const angle = Math.atan2(dy, dx);
    const u = -Math.sin(angle), v = Math.cos(angle);
    const light = clamp((-0.65 * u - 0.76 * v) * t, -1, 1);
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    const g = ctx.createLinearGradient(x - radius * u, y - radius * v, x + radius * u, y + radius * v);
    g.addColorStop(0, scaleHexColor(colour, 0.88 - light * 0.095));
    g.addColorStop(0.5 + 0.24 * light, scaleHexColor(colour, 1.09));
    g.addColorStop(1, scaleHexColor(colour, 0.88 + light * 0.095));
    return g;
}
function softLight(c, hull, colour) {
    let x = Infinity, y = Infinity, r = -Infinity, b = -Infinity;
    for (const point of hull) {
        x = Math.min(x, point.x);
        y = Math.min(y, point.y);
        r = Math.max(r, point.x);
        b = Math.max(b, point.y);
    }
    const g = c.createLinearGradient(x, y, r, b);
    g.addColorStop(0, scaleHexColor(colour, 1.14));
    g.addColorStop(0.44, colour);
    g.addColorStop(1, scaleHexColor(colour, 0.78));
    return g;
}
export const roundLook = {
    id: 'round',
    name: 'Round',
    summary: 'Softly shaded curves with tapered limbs, a moving shoulder line and a swappable face.',
    palette: SAGE_PALETTE,
    render(ctx, state) {
        const { camera, fk, width } = state;
        const P = resolvePalette(state.palette, SAGE_PALETTE);
        const layers = drawStudio(ctx, state, P, true);
        if (!layers)
            return;
        const line = clamp(width * 0.0056, 1.28, 2.15);
        const colour = colours(state, P), ink = pen(state, P, line);
        const point = camera.project;
        const w = fk.worldPos;
        const body = point(w.spine), neck = point(w.neck), hip = point(w.hips);
        const pelvisColour = lerpHexColor(P.pelvis, P.accentNear, boneFocusWeight('hips', state));
        const torsoColour = lerpHexColor(P.torso, P.accentNear, boneFocusWeight('spine', state));
        const headColour = lerpHexColor(P.head, P.accentNear, boneFocusWeight('neck', state));
        const lower = convexHull2D(projectRings(state, shorts, 'hips'));
        const upper = projectRings(state, torso, 'spine');
        const belt = silhouette(lower), shirt = sectionPath(upper, torso[0].length);
        const hull = convexHull2D(upper), mask = silhouette(hull);
        const bottom = {
            surface: surface(state, 'hips', lower),
            joint: 'pelvis', depth: hip.depth + 0.008, span: span(hip, body, 0.145),
            draw(c) {
                ink(c, belt, [mask]);
                c.fillStyle = softLight(c, lower, pelvisColour);
                c.fill(belt);
            },
        };
        const top = {
            surface: surface(state, 'spine', hull),
            joint: 'chest', depth: (body.depth + neck.depth) / 2, span: span(body, neck, 0.165),
            draw(c) {
                ink(c, shirt, [belt], 0.48);
                c.fillStyle = shade(c, body, neck, body.scale * 0.178, torsoColour);
                c.fill(shirt);
            },
        };
        layers.push(bottom, top);
        const centre = at(fk, 'neck', [0, 0.186, 0.01]), head = point(centre);
        const radius = 0.132, headR = radius * head.scale;
        const stem = segment(neck, head, 0.049, 0.043, 0);
        layers.push({
            joint: 'neck', depth: (neck.depth + head.depth) / 2 + 0.035, span: span(neck, head, 0.045),
            draw(c) {
                ink(c, stem, [mask]);
                c.fillStyle = shade(c, neck, head, neck.scale * 0.046, P.pelvis);
                c.fill(stem);
            },
        }, {
            joint: 'head', depth: head.depth - 0.052, span: span(head, head, radius),
            draw(c) {
                c.save();
                const g = c.createRadialGradient(head.x - headR * 0.3, head.y - headR * 0.32, headR * 0.07, head.x, head.y, headR);
                g.addColorStop(0, scaleHexColor(headColour, 1.15));
                g.addColorStop(0.67, headColour);
                g.addColorStop(1, scaleHexColor(headColour, 0.81));
                c.beginPath();
                c.arc(head.x, head.y, headR, 0, Math.PI * 2);
                c.fillStyle = g;
                c.fill();
                c.lineWidth = line;
                c.strokeStyle = P.outline;
                c.stroke();
                c.clip();
                drawFace(c, state, { ...P, head: headColour }, centre, radius, line);
                c.restore();
            },
        });
        for (const { upper: start, mid, end, side, kind } of LIMBS) {
            const leg = kind === 'leg';
            const detailed = !leg && !!state.frame.fingers?.[side];
            const a = point(w[start]), b = point(w[mid]), d = point(w[end]);
            const r0 = leg ? 0.08 : 0.058, r1 = leg ? 0.056 : 0.043, r2 = leg ? 0.04 : 0.032;
            const u = segment(a, b, r0, r1, leg ? 0.011 : 0.007);
            const v = segment(b, d, r1, r2, leg ? 0.021 : 0.014);
            const flex = Math.abs(m3ToEulerYZX(fk.localRot[mid])[0]);
            const crease = 0.68 * smoothstep((flex - 20) / 80);
            const joint = lerpHexColor(P.joint, P.jointFocused, boneFocusWeight(mid, state));
            const rings = projectRings(state, leg ? foot : hand, end);
            const hull = convexHull2D(rings);
            const tip = silhouette(hull);
            if (!leg) {
                const s = thumbSide(side);
                const thumb = segment(point(at(fk, end, [s * 0.023, -0.024, 0])), point(at(fk, end, [s * 0.06, -0.079, -0.012])), 0.021, 0.014, 0);
                tip.addPath(thumb);
            }
            const colU = colour(start, side, false), colV = colour(mid, side, true);
            const colE = colour(end, side, true);
            const toe = point(at(fk, end, leg ? [0, -0.055, 0.128] : [0, -0.131, 0]));
            layers.push({
                parent: leg ? bottom : top, outline: u,
                depth: (a.depth + b.depth) / 2, span: span(a, b, r0),
                draw(c) {
                    ink(c, u, [v], crease, joint);
                    c.fillStyle = shade(c, a, b, a.scale * r0, colU);
                    c.fill(u);
                },
            }, {
                depth: (b.depth + d.depth) / 2, span: span(b, d, r1),
                draw(c) {
                    ink(c, v, detailed ? [u] : [u, tip], crease, joint);
                    c.fillStyle = shade(c, b, d, b.scale * (r1 + 0.004), colV);
                    c.fill(v);
                },
            });
            if (detailed)
                handLayers(layers, state, side, P, true, colE);
            else
                layers.push({
                    depth: (d.depth + toe.depth) / 2 - 0.003, span: span(d, toe, leg ? 0.058 : 0.045),
                    draw(c) {
                        ink(c, tip, [v], 0.18);
                        c.fillStyle = softLight(c, hull, colE);
                        c.fill(tip);
                    },
                });
        }
        paint(ctx, layers, P.outline, line);
    },
};
