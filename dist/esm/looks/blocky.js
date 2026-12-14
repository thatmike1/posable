import { LIMBS } from '../figure.js';
import { thumbSide } from '../hands.js';
import { clamp } from '../math.js';
import { paint, span, surface } from './depth.js';
import { drawFace } from './faces.js';
import { handLayers } from './hands.js';
import { boneFocusWeight, lerpHexColor, projectMesh, resolvePalette, tracePoly, WARM_PALETTE } from './primitives.js';
import { at, bevel, chest, colours, fitShirt, palm, pelvis, pen, shoe, sectionPath, silhouette } from './solids.js';
import { drawStudio } from './studio.js';
const skull = bevel([
    [-0.133, 0.073, 0.074, 0.016],
    [-0.073, 0.105, 0.111, 0.005],
    [0.048, 0.120, 0.120, -0.005],
    [0.107, 0.104, 0.102, -0.008],
    [0.135, 0.076, 0.074, -0.009],
], 0.56, 0.42);
for (const face of skull.faces) {
    const z = face.n[2];
    face.shadeRange = z > 0.9 ? [1.055, 1.215] : z > 0.52 ? [0.79, 1.09] : [0.67, 1];
}
const neck = bevel([[-0.031, 0.052, 0.052], [0.092, 0.043, 0.046]], 0.45);
const torso = bevel(chest, 0.28);
const shorts = bevel(pelvis, 0.29);
const upperArm = bevel([
    [-0.304, 0.041, 0.040], [-0.275, 0.047, 0.047],
    [0.015, 0.056, 0.055], [0.047, 0.039, 0.042],
]);
const forearm = bevel([
    [-0.262, 0.032, 0.030], [-0.218, 0.038, 0.036],
    [-0.066, 0.047, 0.047], [0.015, 0.044, 0.045], [0.039, 0.032, 0.033],
]);
function mitten(side) {
    const s = thumbSide(side);
    return bevel([
        [-0.137, 0.035, 0.017], [-0.103, 0.045, 0.022], [-0.095, 0.046, 0.022],
        [-0.086, 0.057, 0.023, -0.002, s * 0.011], [-0.065, 0.058, 0.024, -0.001, s * 0.011],
        palm[3], palm[4],
    ], 0.2);
}
const hands = { L: mitten('L'), R: mitten('R') };
const thigh = bevel([
    [-0.434, 0.049, 0.046], [-0.393, 0.058, 0.058],
    [-0.085, 0.078, 0.076], [0.019, 0.075, 0.071], [0.044, 0.050, 0.047],
]);
const calf = bevel([
    [-0.414, 0.037, 0.033], [-0.359, 0.041, 0.042],
    [-0.114, 0.057, 0.061, -0.006], [0.012, 0.055, 0.054], [0.046, 0.039, 0.038],
]);
const foot = bevel(shoe, 0.19);
export const blockyLook = {
    id: 'blocky',
    name: 'Blocky',
    summary: 'Crisp facets, bevelled joints, a sculpted head and an optional face.',
    palette: WARM_PALETTE,
    render(ctx, state) {
        const { camera, fk, width } = state;
        const P = resolvePalette(state.palette, WARM_PALETTE);
        const studio = drawStudio(ctx, state, P, false);
        if (!studio)
            return;
        const layers = studio;
        const line = clamp(width * 0.0056, 1.27, 2.12);
        const colour = colours(state, P), ink = pen(state, P, line);
        const point = camera.project, w = fk.worldPos;
        const headColour = lerpHexColor(P.head, P.accentNear, boneFocusWeight('neck', state));
        function part(bone, mesh, colour, a, b, r, joint, origin = w[bone], bias = 0) {
            const { faces, hull, projVerts } = projectMesh(origin, fk.worldRot[bone], mesh.verts, mesh.faces, camera, colour);
            const pa = point(a), pb = point(b);
            const outer = silhouette(hull);
            const shape = bone === 'spine' || bone === 'handL' || bone === 'handR' ? sectionPath(projVerts, 8) : outer;
            const around = [];
            const layer = {
                joint, depth: (pa.depth + pb.depth) / 2 + bias, span: span(pa, pb, r),
                draw(c) {
                    const crease = lerpHexColor(P.joint, P.jointFocused, boneFocusWeight(bone, state));
                    ink(c, shape, around, around.length ? 0.56 : 0, crease);
                    c.save();
                    c.lineJoin = 'round';
                    c.fillStyle = colour;
                    c.fill(shape);
                    c.clip(shape);
                    c.lineWidth = 0.64;
                    for (const f of faces) {
                        tracePoly(c, f.pts);
                        c.fillStyle = f.color;
                        c.fill();
                        c.strokeStyle = f.color;
                        c.stroke();
                    }
                    if (joint === 'head')
                        drawFace(c, state, { ...P, head: colour }, origin, 0.128, line, true);
                    c.restore();
                },
            };
            if (bone === 'hips' || bone === 'spine')
                layer.surface = surface(state, bone, hull);
            layers.push(layer);
            return { layer, around, shape: outer };
        }
        const belt = lerpHexColor(P.pelvis, P.accentNear, boneFocusWeight('hips', state));
        const shirt = lerpHexColor(P.torso, P.accentNear, boneFocusWeight('spine', state));
        const pelvisPart = part('hips', shorts, belt, w.hips, w.spine, 0.145, 'pelvis');
        const top = part('spine', fitShirt(fk, torso), shirt, w.spine, w.neck, 0.165, 'chest');
        const head = at(fk, 'neck', [0, 0.186, 0.01]);
        const stem = part('neck', neck, P.waist, w.neck, head, 0.045, 'neck', w.neck, 0.035);
        pelvisPart.around.push(top.shape);
        stem.around.push(top.shape);
        top.around.push(pelvisPart.shape, stem.shape);
        part('neck', skull, headColour, head, head, 0.132, 'head', head, -0.052);
        for (const { upper: start, mid, end, side, kind } of LIMBS) {
            const leg = kind === 'leg';
            const u = part(start, leg ? thigh : upperArm, colour(start, side, false), w[start], w[mid], leg ? 0.078 : 0.056);
            const v = part(mid, leg ? calf : forearm, colour(mid, side, true), w[mid], w[end], leg ? 0.055 : 0.045);
            u.layer.parent = leg ? pelvisPart.layer : top.layer;
            u.layer.outline = u.shape;
            u.around.push(v.shape);
            v.around.push(u.shape);
            if (!leg && state.frame.fingers?.[side]) {
                handLayers(layers, state, side, P, false, colour(end, side, true));
            }
            else {
                const tip = at(fk, end, leg ? [0, -0.055, 0.128] : [0, -0.131, 0]);
                const t = part(end, leg ? foot : hands[side], colour(end, side, true), w[end], tip, leg ? 0.058 : 0.045);
                t.around.push(v.shape);
                v.around.push(t.shape);
            }
        }
        paint(ctx, layers, P.outline, line);
    },
};
