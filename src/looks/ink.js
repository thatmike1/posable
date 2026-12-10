// Candidate Look 1: "Ink Block" (Repio-spirit graphic outlined solids).
// Crisp uniform dark ink outlines, high-contrast neutral monochrome depth separation,
// seamless sturdy rounded torso with real shoulder/hip width, even-thickness bent limbs
// ending in blocky hands and flat-sole feet, and cobalt focus colour only where attention goes.

import { m3MulVec, v3Add } from '../math.js';
import {
  buildChairPrimitives,
  convexHull2D,
  drawFloorAndShadows,
  isBoneFocused,
  traceRoundedPoly,
} from './primitives.js';

const INK_PALETTE = {
  bgTop: '#f5f8fc',
  bgBottom: '#eef2f7',
  outline: '#1a1f28',
  torso: '#8b93a0',
  head: '#949ca8',
  nearSide: '#dde2ea',
  farSide: '#343b46',
  accent: '#227dff',
  accentDark: '#1356b8',
};

const INK_BOX_CORNERS = [
  [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
  [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1],
];

function inkProjectBoxHull(center, rot, half, camera) {
  const pts = INK_BOX_CORNERS.map((c) => {
    const w = v3Add(center, m3MulVec(rot, [c[0] * half[0], c[1] * half[1], c[2] * half[2]]));
    return camera.project(w);
  });
  let depth = 0;
  for (const p of pts) depth += p.depth;
  return { hull: convexHull2D(pts), depth: depth / pts.length, scale: pts[0].scale };
}

function inkCapsulePass(ctx, a, b, radiusPx, strokeStyle, extraWidth = 0) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, radiusPx * 2 + extraWidth);
  ctx.strokeStyle = strokeStyle;
  ctx.stroke();
}

export const inkLook = {
  id: 'ink',
  name: 'Ink Block',
  summary: 'Repio-inspired bold outlines, flat two-tone monochrome depth, unified bent limbs, cobalt focus accent.',
  palette: INK_PALETTE,

  render(ctx, state) {
    const { fk, camera, width, height, focus, seated, move } = state;

    const grad = ctx.createLinearGradient(0, 0, width * 0.4, height);
    grad.addColorStop(0, INK_PALETTE.bgTop);
    grad.addColorStop(1, INK_PALETTE.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const isFloor = move && move.view === 'floor';
    drawFloorAndShadows(ctx, fk, camera, {
      gridColor: 'rgba(26, 31, 40, 0.08)',
      axisColor: 'rgba(26, 31, 40, 0.14)',
      shadowColor: 'rgba(20, 26, 36, 0.13)',
      matColor: isFloor ? 'rgba(218, 226, 236, 0.55)' : null,
      matBorder: isFloor ? 'rgba(26, 31, 40, 0.14)' : null,
    });

    const outlinePx = Math.max(2.1, Math.min(3.2, width * 0.008));
    const drawables = [];

    if (seated) {
      drawables.push(...buildChairPrimitives(camera, '#cfd6e0', INK_PALETTE.outline));
    }

    const sideColor = (side, bone) => {
      if (isBoneFocused(bone, focus)) {
        return side === 'L' ? INK_PALETTE.accent : INK_PALETTE.accentDark;
      }
      return side === 'L' ? INK_PALETTE.nearSide : INK_PALETTE.farSide;
    };

    // --- Torso: overlapping pelvis + chest blocks merge cleanly into one solid torso ---
    const pelvisCenter = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.015, 0]));
    const chestCenter = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.20, 0]));
    const pelvisHull = inkProjectBoxHull(pelvisCenter, fk.worldRot.hips, [0.148, 0.115, 0.082], camera);
    const chestHull = inkProjectBoxHull(chestCenter, fk.worldRot.spine, [0.168, 0.215, 0.088], camera);
    const torsoFill = isBoneFocused('spine', focus) ? INK_PALETTE.accent : INK_PALETTE.torso;
    const torsoDepth = (pelvisHull.depth + chestHull.depth) * 0.5;

    drawables.push({
      depth: torsoDepth,
      draw(c) {
        const cornerR = Math.max(5, chestHull.scale * 0.048);
        c.save();
        c.lineJoin = 'round';
        c.lineWidth = outlinePx * 2;
        c.strokeStyle = INK_PALETTE.outline;
        for (const block of [pelvisHull, chestHull]) {
          traceRoundedPoly(c, block.hull, cornerR);
          c.stroke();
        }
        c.fillStyle = torsoFill;
        for (const block of [pelvisHull, chestHull]) {
          traceRoundedPoly(c, block.hull, cornerR);
          c.fill();
        }
        c.restore();
      },
    });

    // --- Head: faceless neutral sphere with short neck bridge ---
    const headWorld = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.168, 0.01]));
    const neckBase = camera.project(fk.worldPos.neck);
    const headProj = camera.project(headWorld);
    const headR = Math.max(7, headProj.scale * 0.112);
    const headFill = isBoneFocused('neck', focus) ? INK_PALETTE.accent : INK_PALETTE.head;

    drawables.push({
      depth: headProj.depth - 0.015,
      draw(c) {
        c.save();
        inkCapsulePass(c, neckBase, headProj, headR * 0.30, INK_PALETTE.outline, outlinePx * 2);
        inkCapsulePass(c, neckBase, headProj, headR * 0.30, headFill, 0);
        c.beginPath();
        c.arc(headProj.x, headProj.y, headR, 0, Math.PI * 2);
        c.fillStyle = headFill;
        c.fill();
        c.lineWidth = outlinePx;
        c.strokeStyle = INK_PALETTE.outline;
        c.stroke();
        c.restore();
      },
    });

    // --- Arms: even thickness upper+lower + blocky mitten hand ---
    for (const side of ['L', 'R']) {
      const uName = `arm${side}`;
      const mName = `elbow${side}`;
      const eName = `hand${side}`;
      const pU = camera.project(fk.worldPos[uName]);
      const pM = camera.project(fk.worldPos[mName]);
      const pE = camera.project(fk.worldPos[eName]);
      const handCenter = v3Add(fk.worldPos[eName], m3MulVec(fk.worldRot[eName], [0, -0.052, 0.01]));
      const handBlock = inkProjectBoxHull(handCenter, fk.worldRot[eName], [0.043, 0.052, 0.030], camera);

      const armFill = sideColor(side, uName);
      const rUpper = Math.max(4, ((pU.scale + pM.scale) * 0.5) * 0.044);
      const rLower = Math.max(4, ((pM.scale + pE.scale) * 0.5) * 0.042);
      const depth = pU.depth * 0.25 + pM.depth * 0.45 + pE.depth * 0.30;

      drawables.push({
        depth,
        draw(c) {
          c.save();
          const hr = Math.max(3, handBlock.scale * 0.016);
          inkCapsulePass(c, pU, pM, rUpper, INK_PALETTE.outline, outlinePx * 2);
          inkCapsulePass(c, pM, pE, rLower, INK_PALETTE.outline, outlinePx * 2);
          c.lineJoin = 'round';
          c.lineWidth = outlinePx * 2;
          c.strokeStyle = INK_PALETTE.outline;
          traceRoundedPoly(c, handBlock.hull, hr);
          c.stroke();

          inkCapsulePass(c, pU, pM, rUpper, armFill, 0);
          inkCapsulePass(c, pM, pE, rLower, armFill, 0);
          c.fillStyle = armFill;
          traceRoundedPoly(c, handBlock.hull, hr);
          c.fill();
          c.restore();
        },
      });
    }

    // --- Legs: even thickness thigh+shin + flat-sole blocky foot ---
    for (const side of ['L', 'R']) {
      const uName = `leg${side}`;
      const mName = `knee${side}`;
      const eName = `foot${side}`;
      const pU = camera.project(fk.worldPos[uName]);
      const pM = camera.project(fk.worldPos[mName]);
      const pE = camera.project(fk.worldPos[eName]);
      const footCenter = v3Add(fk.worldPos[eName], m3MulVec(fk.worldRot[eName], [0, -0.047, 0.055]));
      const footBlock = inkProjectBoxHull(footCenter, fk.worldRot[eName], [0.045, 0.033, 0.102], camera);

      const legFill = sideColor(side, uName);
      const rThigh = Math.max(4.5, ((pU.scale + pM.scale) * 0.5) * 0.050);
      const rShin = Math.max(4.5, ((pM.scale + pE.scale) * 0.5) * 0.047);
      const depth = pU.depth * 0.30 + pM.depth * 0.40 + pE.depth * 0.30;

      drawables.push({
        depth,
        draw(c) {
          c.save();
          const fr = Math.max(3, footBlock.scale * 0.015);
          inkCapsulePass(c, pU, pM, rThigh, INK_PALETTE.outline, outlinePx * 2);
          inkCapsulePass(c, pM, pE, rShin, INK_PALETTE.outline, outlinePx * 2);
          c.lineJoin = 'round';
          c.lineWidth = outlinePx * 2;
          c.strokeStyle = INK_PALETTE.outline;
          traceRoundedPoly(c, footBlock.hull, fr);
          c.stroke();

          inkCapsulePass(c, pU, pM, rThigh, legFill, 0);
          inkCapsulePass(c, pM, pE, rShin, legFill, 0);
          c.fillStyle = legFill;
          traceRoundedPoly(c, footBlock.hull, fr);
          c.fill();
          c.restore();
        },
      });
    }

    drawables.sort((a, b) => b.depth - a.depth);
    for (const item of drawables) {
      item.draw(ctx);
    }
  },
};
