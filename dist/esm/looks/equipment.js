import { BALL_RADIUS, PLATE_RADIUS, plateCenters } from '../equipment.js';
import { m3Mul, m3MulVec, m3RotZ, v3Add, v3Dist, v3Dot, v3Lerp, v3Sub, } from '../math.js';
import { span } from './depth.js';
import { lerpHexColor, projectMesh, scaleHexColor, tracePoly } from './primitives.js';
import { bevel } from './solids.js';
const plate = bevel([
    [-0.029, 0.045, 0.045], [-0.021, PLATE_RADIUS, PLATE_RADIUS],
    [0.021, PLATE_RADIUS, PLATE_RADIUS], [0.029, 0.045, 0.045],
], 0.5858);
const casing = bevel([
    [-0.02, 0.033, 0.058], [-0.009, 0.036, 0.061], [0.013, 0.03, 0.048, 0.003], [0.02, 0.016, 0.024, 0.011],
], 0.53);
export function equipmentLayers(state, P, layers) {
    const { camera, frame } = state;
    if (!frame.props)
        return;
    const point = camera.project;
    const dark = lerpHexColor(P.outline, P.torso, 0.33);
    const light = lerpHexColor(P.chair, P.nearLower, 0.5);
    function solid(p, rot, mesh, colour, radius) {
        const { faces, hull } = projectMesh(p, rot, mesh.verts, mesh.faces, camera, colour);
        const q = point(p);
        layers.push({
            depth: q.depth, span: span(q, q, radius),
            draw(c) {
                c.save();
                c.lineJoin = 'round';
                tracePoly(c, hull);
                c.strokeStyle = P.outline;
                c.lineWidth = Math.min(3, q.scale * 0.011);
                c.stroke();
                c.clip();
                c.lineWidth = 0.6;
                for (const f of faces) {
                    tracePoly(c, f.pts);
                    c.fillStyle = c.strokeStyle = f.color;
                    c.fill();
                    c.stroke();
                }
                c.restore();
            },
        });
    }
    function bar(x, y, width, colour, bias = 0.031) {
        const a = point(x), b = point(y);
        layers.push({
            depth: 0.5 * (a.depth + b.depth) + bias, span: span(a, b, width / 2),
            draw(c) {
                c.save();
                c.beginPath();
                c.lineCap = 'round';
                c.moveTo(a.x, a.y);
                c.lineTo(b.x, b.y);
                const w = Math.max(1.35, width * (a.scale + b.scale) / 2);
                c.strokeStyle = P.outline;
                c.lineWidth = w + Math.min(2.5, 0.6 * w);
                c.stroke();
                c.strokeStyle = colour;
                c.lineWidth = w;
                c.stroke();
                c.restore();
            },
        });
    }
    for (const prop of frame.props) {
        const p = prop.center;
        if (prop.kind === 'band') {
            const [x, y] = prop.ends;
            const grip = Math.min(0.45, 0.034 / Math.max(0.001, v3Dist(x, y)));
            bar(v3Lerp(x, y, grip), v3Lerp(y, x, grip), 0.023, light);
            continue;
        }
        const rot = prop.rotation;
        const at = (offset) => v3Add(p, m3MulVec(rot, offset));
        if (prop.kind === 'dumbbell') {
            const [a, b] = plateCenters(prop);
            if (prop.heldBy) {
                bar(a, at([-0.038, 0, 0]), 0.026, light);
                bar(b, at([0.038, 0, 0]), 0.026, light);
            }
            else
                bar(a, b, 0.026, light);
            const axis = m3Mul(rot, m3RotZ(-Math.PI / 2));
            for (const end of [a, b]) {
                solid(end, axis, plate, dark, PLATE_RADIUS);
                if (v3Dot(v3Sub(end, p), v3Sub(camera.pos, end)) > 0) {
                    const s = end === a ? -1 : 1;
                    bar(at([s * 0.12, 0, 0]), at([s * 0.122, 0, 0]), 0.029, light, -0.003);
                }
            }
        }
        else if (prop.kind === 'mouse') {
            solid(p, rot, casing, dark, 0.039);
            if (v3Dot(m3MulVec(rot, [0, 1, 0]), v3Sub(camera.pos, p)) > 0) {
                bar(at([0, 0.02, -0.035]), at([0, 0.02, -0.014]), 0.012, light, -0.012);
            }
        }
        else {
            const q = point(p), r = BALL_RADIUS * q.scale;
            layers.push({
                depth: q.depth, span: span(q, q, BALL_RADIUS),
                draw(c) {
                    c.save();
                    const g = c.createRadialGradient(q.x - 0.27 * r, q.y - 0.38 * r, 0, q.x, q.y, r);
                    g.addColorStop(0, scaleHexColor(P.accentNearLower, 1.25));
                    g.addColorStop(0.65, P.accentNear);
                    g.addColorStop(1, scaleHexColor(P.accentFar, 0.87));
                    c.beginPath();
                    c.arc(q.x, q.y, r, 0, Math.PI * 2);
                    c.fillStyle = g;
                    c.fill();
                    c.lineWidth = Math.min(2.25, 0.09 * r);
                    c.strokeStyle = P.outline;
                    c.stroke();
                    c.clip();
                    c.beginPath();
                    for (const side of [-1, 1]) {
                        let drawing = false;
                        for (let i = 0; i <= 36; i++) {
                            const t = i * Math.PI / 18;
                            const a = at([side * 0.032, 0.1 * Math.cos(t), 0.1 * Math.sin(t)]);
                            if (v3Dot(v3Sub(a, p), v3Sub(camera.pos, a)) < 0) {
                                drawing = false;
                                continue;
                            }
                            const pt = point(a);
                            if (drawing)
                                c.lineTo(pt.x, pt.y);
                            else
                                c.moveTo(pt.x, pt.y);
                            drawing = true;
                        }
                    }
                    c.globalAlpha = 0.65;
                    c.stroke();
                    c.restore();
                },
            });
        }
    }
}
