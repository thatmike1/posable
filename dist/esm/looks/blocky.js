import { SIDES } from '../figure.js';
import { m3MulVec, v3Add, v3Lerp } from '../math.js';
import { drawHand, drawHandView } from './hands.js';
import { WARM_PALETTE, boneFocusWeight, buildBoxMesh, buildSupport, buildOctagonPrismMesh, buildSculptedHeadMesh, drawFloorAndShadows, lerpHexColor, projectMesh, resolvePalette, scaleHexColor, tracePoly, visualHipOffset, visualShoulderOffset, } from './primitives.js';
const BLOCKY_HEAD_MESH = buildSculptedHeadMesh(0.124, 0.138, 0.128);
const BLOCKY_ELBOW_DRUM = buildOctagonPrismMesh(0.050, 0.050, 0.051, 'x');
const BLOCKY_KNEE_DRUM = buildOctagonPrismMesh(0.062, 0.062, 0.062, 'x');
const BLOCKY_SHOULDER_DRUM = buildOctagonPrismMesh(0.054, 0.054, 0.053, 'x');
const BLOCKY_HIP_DRUM = buildOctagonPrismMesh(0.065, 0.065, 0.061, 'x');
const BLOCKY_CHEST_MESH = buildBoxMesh([0.208, 0.196, 0.105], { topScaleX: 1.05, topScaleZ: 1.02, botScaleX: 0.78, botScaleZ: 0.88 });
const BLOCKY_PELVIS_MESH = buildBoxMesh([0.176, 0.096, 0.096], { topScaleX: 0.94, botScaleX: 1.02 });
const BLOCKY_WAIST_MESH = buildOctagonPrismMesh(0.148, 0.088, 0.056, 'y');
function blockyPushMesh(list, center, rot, mesh, camera, color, palette, outlinePx, opts = {}) {
    const { depthBias = 0, innerEdgeAlpha = 1 } = opts;
    const proj = projectMesh(center, rot, mesh.verts, mesh.faces, camera, color, [0.75, 1.12]);
    if (proj.faces.length === 0)
        return;
    list.push({
        depth: proj.depth + depthBias,
        draw(c) {
            proj.faces.sort((a, b) => b.depth - a.depth);
            c.save();
            c.lineJoin = 'round';
            tracePoly(c, proj.hull);
            c.lineWidth = outlinePx * 2.05;
            c.strokeStyle = palette.outline;
            c.stroke();
            c.lineWidth = Math.max(0.75, outlinePx * 0.50);
            c.strokeStyle = palette.innerEdge;
            for (const f of proj.faces) {
                tracePoly(c, f.pts);
                c.fillStyle = f.color;
                c.fill();
                if (innerEdgeAlpha > 0) {
                    c.save();
                    c.globalAlpha = innerEdgeAlpha;
                    c.stroke();
                    c.restore();
                }
            }
            c.restore();
        },
    });
}
export const blockyLook = {
    id: 'blocky',
    name: 'Blocky',
    summary: 'Sculpted architectural 3D solids with directional facet shading, articulated joint drums, and swappable colour palettes.',
    palette: WARM_PALETTE,
    render(ctx, state) {
        const { fk, camera, width, height, seated, move, palette: paletteName } = state;
        const P = resolvePalette(paletteName, WARM_PALETTE);
        const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
        grad.addColorStop(0, P.bgTop);
        grad.addColorStop(1, P.bgBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        if (drawHandView(ctx, state, P, false))
            return;
        const isFloor = !seated && ((move && move.view === 'floor') || (!move?.explicitView && camera && camera.view === 'floor'));
        drawFloorAndShadows(ctx, fk, camera, {
            gridColor: P.grid,
            axisColor: P.axis,
            shadowColor: P.shadow,
            matColor: isFloor ? P.mat : null,
            matBorder: isFloor ? P.matBorder : null,
        });
        const outlinePx = Math.max(1.5, Math.min(2.15, width * 0.0056));
        const drawables = [];
        if (move.support)
            drawables.push(...buildSupport(camera, move, P.chair, P.outline));
        const segColor = (side, bone, isLower) => {
            const w = boneFocusWeight(bone, state);
            const neutral = side === 'L'
                ? (isLower ? P.nearLower : P.nearSide)
                : (isLower ? P.farLower : P.farSide);
            const accent = side === 'L'
                ? (isLower ? P.accentNearLower : P.accentNear)
                : (isLower ? P.accentFarLower : P.accentFar);
            return lerpHexColor(neutral, accent, w);
        };
        const pelvisFill = lerpHexColor(P.pelvis, P.accentNear, boneFocusWeight('hips', state));
        const chestFill = lerpHexColor(P.torso, P.accentNear, boneFocusWeight('spine', state));
        const waistFill = lerpHexColor(P.waist, P.jointFocused, boneFocusWeight('spine', state));
        const headFill = lerpHexColor(P.head, P.accentNear, boneFocusWeight('neck', state));
        const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.0, 0]));
        const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.215, 0]));
        blockyPushMesh(drawables, pelvisC, fk.worldRot.hips, BLOCKY_PELVIS_MESH, camera, pelvisFill, P, outlinePx);
        blockyPushMesh(drawables, fk.worldPos.spine, fk.worldRot.spine, BLOCKY_WAIST_MESH, camera, waistFill, P, outlinePx, { depthBias: 0.012, innerEdgeAlpha: 0.4 });
        blockyPushMesh(drawables, chestC, fk.worldRot.spine, BLOCKY_CHEST_MESH, camera, chestFill, P, outlinePx);
        const neckMesh = buildOctagonPrismMesh(0.050, 0.050, 0.048, 'y');
        const neckC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.036, 0]));
        const headC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.188, 0.008]));
        blockyPushMesh(drawables, neckC, fk.worldRot.neck, neckMesh, camera, P.waist, P, outlinePx, { depthBias: 0.006, innerEdgeAlpha: 0.35 });
        blockyPushMesh(drawables, headC, fk.worldRot.neck, BLOCKY_HEAD_MESH, camera, headFill, P, outlinePx, { depthBias: -0.012, innerEdgeAlpha: 0.32 });
        const upperArmMesh = buildBoxMesh([0.051, 0.130, 0.051], { topScaleX: 1.04, topScaleZ: 1.04, botScaleX: 0.96, botScaleZ: 0.96 });
        const forearmMesh = buildBoxMesh([0.048, 0.114, 0.048], { topScaleX: 1.02, topScaleZ: 1.02, botScaleX: 0.95, botScaleZ: 0.95 });
        const handMesh = buildBoxMesh([0.053, 0.062, 0.032], { topScaleX: 0.94, botScaleX: 1.06 });
        for (const side of SIDES) {
            const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
            const detailed = !!state.frame.fingers?.[side];
            const off = visualShoulderOffset(fk, side);
            const pU = v3Add(fk.worldPos[u], off);
            const pM = v3Add(fk.worldPos[m], off);
            const pE = detailed ? fk.worldPos[e] : v3Add(fk.worldPos[e], off);
            const upperC = v3Lerp(pU, pM, 0.5);
            const lowerC = v3Lerp(pM, pE, 0.5);
            const handC = v3Add(pE, m3MulVec(fk.worldRot[e], [0, -0.062, 0.012]));
            const colU = segColor(side, u, false);
            const colL = segColor(side, m, true);
            const colE = segColor(side, e, true);
            const colJ = scaleHexColor(colU, 0.80);
            blockyPushMesh(drawables, pU, fk.worldRot[u], BLOCKY_SHOULDER_DRUM, camera, colJ, P, outlinePx, { depthBias: 0.006, innerEdgeAlpha: 0.35 });
            blockyPushMesh(drawables, upperC, fk.worldRot[u], upperArmMesh, camera, colU, P, outlinePx);
            blockyPushMesh(drawables, pM, fk.worldRot[m], BLOCKY_ELBOW_DRUM, camera, colJ, P, outlinePx, { depthBias: -0.003, innerEdgeAlpha: 0.35 });
            blockyPushMesh(drawables, lowerC, fk.worldRot[m], forearmMesh, camera, colL, P, outlinePx);
            if (detailed)
                drawables.push({ depth: camera.project(pE).depth, draw: (c) => drawHand(c, state, side, P, false) });
            else
                blockyPushMesh(drawables, handC, fk.worldRot[e], handMesh, camera, colE, P, outlinePx);
        }
        const thighMesh = buildBoxMesh([0.064, 0.192, 0.066], { topScaleX: 1.05, topScaleZ: 1.04, botScaleX: 0.96, botScaleZ: 0.96 });
        const shinMesh = buildBoxMesh([0.058, 0.184, 0.060], { topScaleX: 1.02, topScaleZ: 1.02, botScaleX: 0.93, botScaleZ: 0.93 });
        const footMesh = buildBoxMesh([0.062, 0.041, 0.116], { topScaleX: 0.90, topScaleZ: 0.86, botScaleX: 1.04, botScaleZ: 1.04 });
        for (const side of SIDES) {
            const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
            const off = visualHipOffset(fk, side);
            const pU = v3Add(fk.worldPos[u], off);
            const pM = v3Add(fk.worldPos[m], off);
            const pE = v3Add(fk.worldPos[e], off);
            const thighC = v3Lerp(pU, pM, 0.5);
            const shinC = v3Lerp(pM, pE, 0.5);
            const footC = v3Add(pE, m3MulVec(fk.worldRot[e], [0, -0.040, 0.056]));
            const colU = segColor(side, u, false);
            const colL = segColor(side, m, true);
            const colE = segColor(side, e, true);
            const colJ = scaleHexColor(colU, 0.80);
            blockyPushMesh(drawables, pU, fk.worldRot[u], BLOCKY_HIP_DRUM, camera, colJ, P, outlinePx, { depthBias: 0.008, innerEdgeAlpha: 0.35 });
            blockyPushMesh(drawables, thighC, fk.worldRot[u], thighMesh, camera, colU, P, outlinePx);
            blockyPushMesh(drawables, pM, fk.worldRot[m], BLOCKY_KNEE_DRUM, camera, colJ, P, outlinePx, { depthBias: -0.004, innerEdgeAlpha: 0.35 });
            blockyPushMesh(drawables, shinC, fk.worldRot[m], shinMesh, camera, colL, P, outlinePx);
            blockyPushMesh(drawables, footC, fk.worldRot[e], footMesh, camera, colE, P, outlinePx);
        }
        drawables.sort((a, b) => b.depth - a.depth);
        for (const item of drawables) {
            item.draw(ctx);
        }
    },
};
