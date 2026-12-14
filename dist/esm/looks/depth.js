import { BONE_OFFSETS } from '../figure.js';
import { at } from './solids.js';
import { clamp } from '../math.js';
export function surface({ fk, camera }, bone, hull) {
    const offset = BONE_OFFSETS[bone === 'hips' ? 'legL' : 'armL'];
    const depth = camera.project(at(fk, bone, [0, offset[1], 0])).depth;
    const centre = camera.project(at(fk, bone, [0, bone === 'hips' ? 0.045 : 0.26, 0]));
    return { hull, centre, depth };
}
export function span(a, b, radius) {
    return { a, b, radius: radius * (a.scale + b.scale) / 2 };
}
function socketMask({ hull, centre, depth: axis }, { a, b, radius }) {
    const x = a.x - centre.x, y = a.y - centre.y;
    const length = Math.max(radius, Math.hypot(x, y));
    const dx = b.x - a.x, dy = b.y - a.y;
    const length2 = dx * dx + dy * dy, pad = radius * radius * 4;
    const advance = (a.depth - b.depth) * a.scale;
    function gap(p) {
        const u = p.x - a.x, v = p.y - a.y;
        const t = clamp((u * dx + v * dy + (advance > 0 ? pad : 0)) / (length2 + pad), 0, 1);
        const depth = (axis - a.depth) * a.scale + t * advance;
        return (u * x + v * y) / length + 2.3 * depth - radius * 0.85;
    }
    const mask = new Path2D();
    let prev = hull[hull.length - 1], left = gap(prev);
    for (const p of hull) {
        const right = gap(p);
        if ((left < 0) !== (right < 0)) {
            const t = left / (left - right);
            mask.lineTo(prev.x + (p.x - prev.x) * t, prev.y + (p.y - prev.y) * t);
        }
        if (right < 0)
            mask.lineTo(p.x, p.y);
        prev = p;
        left = right;
    }
    mask.closePath();
    return mask;
}
function difference(first, second) {
    if (first.parent === second)
        return -1;
    if (second.parent === first)
        return 1;
    if (first.joint === 'neck' && (second.joint === 'head' || second.joint === 'chest'))
        return 1;
    if (second.joint === 'neck' && (first.joint === 'head' || first.joint === 'chest'))
        return -1;
    if (first.hand && first.hand === second.hand)
        return 0;
    const x = first.span, y = second.span;
    if (!x || !y)
        return 0;
    const a = x.a, b = x.b, c = y.a, d = y.b;
    const radius = x.radius + y.radius;
    if (Math.max(a.x, b.x) + radius < Math.min(c.x, d.x) || Math.min(a.x, b.x) > Math.max(c.x, d.x) + radius ||
        Math.max(a.y, b.y) + radius < Math.min(c.y, d.y) || Math.min(a.y, b.y) > Math.max(c.y, d.y) + radius)
        return 0;
    const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
    const wx = a.x - c.x, wy = a.y - c.y;
    const u2 = ux * ux + uy * uy, v2 = vx * vx + vy * vy;
    const uv = ux * vx + uy * vy, uw = ux * wx + uy * wy, vw = vx * wx + vy * wy;
    const det = u2 * v2 - uv * uv;
    let t = det > 1e-5 ? clamp((uv * vw - v2 * uw) / det, 0, 1) : 0.5;
    const s = v2 > 1e-5 ? clamp((uv * t + vw) / v2, 0, 1) : 0.5;
    if (u2 > 1e-5)
        t = clamp((uv * s - uw) / u2, 0, 1);
    const dx = wx + t * ux - s * vx, dy = wy + t * uy - s * vy;
    if (dx * dx + dy * dy > radius * radius)
        return 0;
    const delta = 1 / ((1 - t) / a.depth + t / b.depth) - 1 / ((1 - s) / c.depth + s / d.depth);
    const tolerance = first.hand && second.hand ? 0.003 : 0.048;
    return Math.abs(delta) > tolerance ? delta : 0;
}
export function paint(ctx, parts, ink = 'black', line = 1) {
    parts.sort((a, b) => b.depth - a.depth);
    const n = parts.length, before = new Uint8Array(n * n), count = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const d = difference(parts[i], parts[j]);
            if (!d)
                continue;
            const far = d > 0 ? i : j, near = d > 0 ? j : i;
            before[far * n + near] = 1;
            count[near]++;
        }
    }
    const neck = parts.findIndex(p => p.joint === 'neck');
    for (let i = 0; i < n; i++) {
        let pick = -1;
        for (let j = 0; j < n; j++) {
            if (count[j] === 255 || (pick >= 0 && count[j] >= count[pick]))
                continue;
            const { parent, joint } = parts[j];
            if ((joint === 'chest' || joint === 'head') && neck >= 0 && count[neck] !== 255)
                continue;
            if (parent && count[parts.indexOf(parent)] !== 255)
                continue;
            pick = j;
            if (!count[pick])
                break;
        }
        const layer = parts[pick];
        if (layer.parent?.surface && layer.span) {
            ctx.save();
            const mask = socketMask(layer.parent.surface, layer.span);
            const cut = new Path2D(mask);
            const { a, b, radius } = layer.span;
            const margin = 2 * radius + 5;
            cut.rect(Math.min(a.x, b.x) - margin, Math.min(a.y, b.y) - margin, Math.abs(a.x - b.x) + 2 * margin, Math.abs(a.y - b.y) + 2 * margin);
            ctx.clip(cut, 'evenodd');
            layer.draw(ctx);
            if (layer.outline) {
                ctx.clip(layer.outline);
                ctx.strokeStyle = ink;
                ctx.lineWidth = line * 2;
                ctx.stroke(mask);
            }
            ctx.restore();
        }
        else
            layer.draw(ctx);
        count[pick] = 255;
        for (let j = 0; j < n; j++)
            if (before[pick * n + j] && count[j] !== 255)
                count[j]--;
    }
}
