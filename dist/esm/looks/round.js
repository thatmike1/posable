import { SIDES } from '../figure.js';
import { m3MulVec, m3ToEulerYZX, v3Add, v3Dot, v3Norm, v3Sub } from '../math.js';
import { getFace } from './faces.js';
import { drawHand, drawHandView } from './hands.js';
import { SAGE_PALETTE, boneFocusWeight, buildBoxMesh, buildSupport, convexHull2D, drawFloorAndShadows, lerpHexColor, resolvePalette, scaleHexColor, traceRoundedPoly, visualHipOffset, visualShoulderOffset, } from './primitives.js';
const ROUND_CHEST_MESH = buildBoxMesh([0.206, 0.202, 0.098], { topScaleX: 1.07, topScaleZ: 1.02, botScaleX: 0.78, botScaleZ: 0.88 });
const ROUND_PELVIS_MESH = buildBoxMesh([0.160, 0.092, 0.090], { topScaleX: 0.92, botScaleX: 1.02 });
const ROUND_HAND_MESH = buildBoxMesh([0.053, 0.058, 0.032], { topScaleX: 0.92, botScaleX: 1.06 });
const ROUND_FOOT_MESH = buildBoxMesh([0.060, 0.039, 0.114], { topScaleX: 0.88, topScaleZ: 0.86, botScaleX: 1.05, botScaleZ: 1.04 });
function roundProjectMeshHull(center, rot, mesh, camera) {
    const pts = mesh.verts.map((v) => camera.project(v3Add(center, m3MulVec(rot, v))));
    let depth = 0;
    for (const p of pts)
        depth += p.depth;
    return { hull: convexHull2D(pts), depth: depth / pts.length, scale: pts[0].scale };
}
function roundCylindricalGrad(ctx, a, b, radiusPx, baseColor) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const nx = len > 1e-3 ? -dy / len : 0;
    const ny = len > 1e-3 ? dx / len : -1;
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const grad = ctx.createLinearGradient(mx - nx * radiusPx, my - ny * radiusPx, mx + nx * radiusPx, my + ny * radiusPx);
    grad.addColorStop(0, scaleHexColor(baseColor, 1.10));
    grad.addColorStop(0.55, baseColor);
    grad.addColorStop(1, scaleHexColor(baseColor, 0.86));
    return grad;
}
function roundStrokeSegment(ctx, a, b, width, style, cap = 'round') {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineCap = cap;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, width);
    ctx.strokeStyle = style;
    ctx.stroke();
}
function roundDrawShadedHull(ctx, hull, cornerR, baseColor, outlineColor, outlinePx) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of hull) {
        if (p.x < minX)
            minX = p.x;
        if (p.y < minY)
            minY = p.y;
        if (p.x > maxX)
            maxX = p.x;
        if (p.y > maxY)
            maxY = p.y;
    }
    const grad = ctx.createLinearGradient(minX, minY, maxX, maxY);
    grad.addColorStop(0, scaleHexColor(baseColor, 1.09));
    grad.addColorStop(0.6, baseColor);
    grad.addColorStop(1, scaleHexColor(baseColor, 0.87));
    ctx.save();
    ctx.lineJoin = 'round';
    traceRoundedPoly(ctx, hull, cornerR);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = outlinePx;
    ctx.strokeStyle = outlineColor;
    ctx.stroke();
    ctx.restore();
}
function roundDrawLimbChain(ctx, pU, pM, pE, endHull, endCornerR, rUpper, rLower, colU, colL, colE, bendDeg, P, outlinePx) {
    ctx.save();
    roundStrokeSegment(ctx, pU, pM, rUpper * 2 + outlinePx * 2, P.outline);
    roundStrokeSegment(ctx, pM, pE, rLower * 2 + outlinePx * 2, P.outline);
    ctx.lineJoin = 'round';
    ctx.lineWidth = outlinePx * 2;
    ctx.strokeStyle = P.outline;
    if (endHull.length) {
        traceRoundedPoly(ctx, endHull, endCornerR);
        ctx.stroke();
    }
    const upperFirst = pU.depth >= pE.depth;
    const drawUpper = () => {
        const g = roundCylindricalGrad(ctx, pU, pM, rUpper, colU);
        roundStrokeSegment(ctx, pU, pM, rUpper * 2, g);
    };
    const drawLower = () => {
        if (bendDeg > 20) {
            const creaseAlpha = Math.min(0.62, (bendDeg - 20) / 70);
            ctx.save();
            ctx.globalAlpha = creaseAlpha;
            roundStrokeSegment(ctx, pM, pE, rLower * 2 + outlinePx * 1.5, P.outline);
            ctx.restore();
        }
        const g = roundCylindricalGrad(ctx, pM, pE, rLower, colL);
        roundStrokeSegment(ctx, pM, pE, rLower * 2, g);
    };
    if (upperFirst) {
        drawUpper();
        drawLower();
    }
    else {
        drawLower();
        if (bendDeg > 20) {
            const creaseAlpha = Math.min(0.62, (bendDeg - 20) / 70);
            ctx.save();
            ctx.globalAlpha = creaseAlpha;
            roundStrokeSegment(ctx, pU, pM, rUpper * 2 + outlinePx * 1.5, P.outline);
            ctx.restore();
        }
        drawUpper();
    }
    if (!endHull.length) {
        ctx.restore();
        return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of endHull) {
        if (p.x < minX)
            minX = p.x;
        if (p.y < minY)
            minY = p.y;
        if (p.x > maxX)
            maxX = p.x;
        if (p.y > maxY)
            maxY = p.y;
    }
    const eg = ctx.createLinearGradient(minX, minY, maxX, maxY);
    eg.addColorStop(0, scaleHexColor(colE, 1.08));
    eg.addColorStop(1, scaleHexColor(colE, 0.88));
    traceRoundedPoly(ctx, endHull, endCornerR);
    ctx.fillStyle = eg;
    ctx.fill();
    ctx.restore();
}
export const roundLook = {
    id: 'round',
    name: 'Round',
    summary: 'Softly shaded sculptural forms with a structured shoulder line, clean joint articulation, and swappable colour palettes.',
    palette: SAGE_PALETTE,
    render(ctx, state) {
        const { fk, camera, width, height, seated, move, palette: paletteName } = state;
        const P = resolvePalette(paletteName, SAGE_PALETTE);
        const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
        grad.addColorStop(0, P.bgTop);
        grad.addColorStop(1, P.bgBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        if (drawHandView(ctx, state, P, true))
            return;
        const isFloor = !seated && ((move && move.view === 'floor') || (!move?.explicitView && camera && camera.view === 'floor'));
        drawFloorAndShadows(ctx, fk, camera, {
            gridColor: P.grid,
            axisColor: P.axis,
            shadowColor: P.shadow,
            matColor: isFloor ? P.mat : null,
            matBorder: isFloor ? P.matBorder : null,
        });
        const outlinePx = Math.max(1.6, Math.min(2.25, width * 0.0060));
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
        const headFill = lerpHexColor(P.head, P.accentNear, boneFocusWeight('neck', state));
        const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.015, 0]));
        const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.215, 0]));
        const pelvisHull = roundProjectMeshHull(pelvisC, fk.worldRot.hips, ROUND_PELVIS_MESH, camera);
        const chestHull = roundProjectMeshHull(chestC, fk.worldRot.spine, ROUND_CHEST_MESH, camera);
        drawables.push({
            depth: (pelvisHull.depth + chestHull.depth) * 0.5,
            draw(c) {
                const rPelv = Math.max(5, pelvisHull.scale * 0.044);
                const rChest = Math.max(6, chestHull.scale * 0.052);
                c.save();
                c.lineJoin = 'round';
                c.lineWidth = outlinePx * 2;
                c.strokeStyle = P.outline;
                traceRoundedPoly(c, pelvisHull.hull, rPelv);
                c.stroke();
                traceRoundedPoly(c, chestHull.hull, rChest);
                c.stroke();
                roundDrawShadedHull(c, pelvisHull.hull, rPelv, pelvisFill, 'rgba(0,0,0,0)', 0);
                roundDrawShadedHull(c, chestHull.hull, rChest, chestFill, P.innerEdge, Math.max(0.9, outlinePx * 0.55));
                c.restore();
            },
        });
        const headWorld = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.186, 0.01]));
        const neckBase = camera.project(fk.worldPos.neck);
        const headProj = camera.project(headWorld);
        const headR = Math.max(9, headProj.scale * 0.132);
        const HEAD_R = 0.132;
        const onFace = (x, y) => {
            const z = Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - y * y));
            return camera.project(v3Add(headWorld, m3MulVec(fk.worldRot.neck, [x, y, z])));
        };
        const facing = v3Dot(m3MulVec(fk.worldRot.neck, [0, 0, 1]), v3Norm(v3Sub(camera.pos, headWorld)));
        const faceAlpha = Math.max(0, Math.min(1, (facing - 0.05) / 0.3));
        const faceFn = getFace(state.face);
        const drawFace = (c) => {
            if (!faceFn || faceAlpha <= 0)
                return;
            c.save();
            c.globalAlpha = faceAlpha;
            faceFn(c, { onFace, headR, alpha: faceAlpha, palette: { ...P, head: headFill }, outlinePx });
            c.restore();
        };
        drawables.push({
            depth: headProj.depth - 0.015,
            draw(c) {
                roundStrokeSegment(c, neckBase, headProj, headR * 0.58 + outlinePx * 2, P.outline);
                roundStrokeSegment(c, neckBase, headProj, headR * 0.58, P.pelvis);
                c.save();
                const hg = c.createRadialGradient(headProj.x - headR * 0.32, headProj.y - headR * 0.34, headR * 0.12, headProj.x, headProj.y, headR);
                hg.addColorStop(0, scaleHexColor(headFill, 1.13));
                hg.addColorStop(0.65, headFill);
                hg.addColorStop(1, scaleHexColor(headFill, 0.84));
                c.beginPath();
                c.arc(headProj.x, headProj.y, headR, 0, Math.PI * 2);
                c.fillStyle = hg;
                c.fill();
                c.lineWidth = outlinePx;
                c.strokeStyle = P.outline;
                c.stroke();
                drawFace(c);
                c.restore();
            },
        });
        for (const side of SIDES) {
            const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
            const detailed = !!state.frame.fingers?.[side];
            const off = visualShoulderOffset(fk, side);
            const wU = v3Add(fk.worldPos[u], off);
            const wM = v3Add(fk.worldPos[m], off);
            const wE = detailed ? fk.worldPos[e] : v3Add(fk.worldPos[e], off);
            const pU = camera.project(wU);
            const pM = camera.project(wM);
            const pE = camera.project(wE);
            const handC = v3Add(wE, m3MulVec(fk.worldRot[e], [0, -0.058, 0.012]));
            const handHull = roundProjectMeshHull(handC, fk.worldRot[e], ROUND_HAND_MESH, camera);
            const bendDeg = Math.abs(m3ToEulerYZX(fk.localRot[m])[0]);
            const colU = segColor(side, u, false);
            const colL = segColor(side, m, true);
            const colE = segColor(side, e, true);
            const rUpper = Math.max(5, ((pU.scale + pM.scale) * 0.5) * 0.052);
            const rLower = Math.max(4.5, ((pM.scale + pE.scale) * 0.5) * 0.048);
            const depth = pU.depth * 0.28 + pM.depth * 0.42 + pE.depth * 0.30;
            drawables.push({
                depth,
                draw(c) {
                    roundDrawLimbChain(c, pU, pM, pE, detailed ? [] : handHull.hull, Math.max(4, handHull.scale * 0.024), rUpper, rLower, colU, colL, colE, bendDeg, P, outlinePx);
                },
            });
            if (detailed)
                drawables.push({ depth: pE.depth, draw: (c) => drawHand(c, state, side, P, true) });
        }
        for (const side of SIDES) {
            const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
            const off = visualHipOffset(fk, side);
            const wU = v3Add(fk.worldPos[u], off);
            const wM = v3Add(fk.worldPos[m], off);
            const wE = v3Add(fk.worldPos[e], off);
            const pU = camera.project(wU);
            const pM = camera.project(wM);
            const pE = camera.project(wE);
            const footC = v3Add(wE, m3MulVec(fk.worldRot[e], [0, -0.041, 0.056]));
            const footHull = roundProjectMeshHull(footC, fk.worldRot[e], ROUND_FOOT_MESH, camera);
            const bendDeg = Math.abs(m3ToEulerYZX(fk.localRot[m])[0]);
            const colU = segColor(side, u, false);
            const colL = segColor(side, m, true);
            const colE = segColor(side, e, true);
            const rThigh = Math.max(6, ((pU.scale + pM.scale) * 0.5) * 0.063);
            const rShin = Math.max(5.5, ((pM.scale + pE.scale) * 0.5) * 0.057);
            const depth = pU.depth * 0.30 + pM.depth * 0.40 + pE.depth * 0.30;
            drawables.push({
                depth,
                draw(c) {
                    roundDrawLimbChain(c, pU, pM, pE, footHull.hull, Math.max(4, footHull.scale * 0.020), rThigh, rShin, colU, colL, colE, bendDeg, P, outlinePx);
                },
            });
        }
        drawables.sort((a, b) => b.depth - a.depth);
        for (const item of drawables) {
            item.draw(ctx);
        }
    },
};
