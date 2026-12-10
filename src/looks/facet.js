// Candidate Look 2: "Faceted 3D" (Architectural extruded 3D blocks).
// Every body segment is a true 3D rectangular solid with directional face shading
// (lit top, mid front, shaded side) and crisp fine ink edges. Unmistakable 3D volume,
// flat boxy palms & soles, warm stone neutrals, terracotta accent only on focused limbs.

import { m3MulVec, v3Add, v3Lerp } from '../math.js';
import {
  buildBoxFaces,
  buildChairPrimitives,
  drawFloorAndShadows,
  isBoneFocused,
} from './primitives.js';

const FACET_PALETTE = {
  bgTop: '#faf8f5',
  bgBottom: '#f1ede6',
  outline: '#22201d',
  torso: '#98948c',
  pelvis: '#7f7b74',
  waist: '#68645e',
  head: '#aba79f',
  nearSide: '#e4dfd7',
  farSide: '#4a4742',
  accent: '#e55b3c',
  accentDark: '#b33b20',
};

function facetPushBlock(list, center, rot, half, camera, color, outlinePx, depthBias = 0) {
  const faces = buildBoxFaces(center, rot, half, camera, color, [0.72, 1.12]);
  if (faces.length === 0) return;
  let avgDepth = 0;
  for (const f of faces) avgDepth += f.depth;
  avgDepth = avgDepth / faces.length + depthBias;

  list.push({
    depth: avgDepth,
    draw(c) {
      faces.sort((a, b) => b.depth - a.depth);
      c.save();
      c.lineJoin = 'round';
      c.lineWidth = outlinePx;
      c.strokeStyle = FACET_PALETTE.outline;
      for (const f of faces) {
        c.beginPath();
        c.moveTo(f.pts[0].x, f.pts[0].y);
        for (let i = 1; i < f.pts.length; i++) c.lineTo(f.pts[i].x, f.pts[i].y);
        c.closePath();
        c.fillStyle = f.color;
        c.fill();
        c.stroke();
      }
      c.restore();
    },
  });
}

export const facetLook = {
  id: 'facet',
  name: 'Faceted 3D',
  summary: 'True 3D extruded blocks with directional face lighting, fine ink edges, warm stone palette, terracotta focus.',
  palette: FACET_PALETTE,

  render(ctx, state) {
    const { fk, camera, width, height, focus, seated, move } = state;

    const grad = ctx.createLinearGradient(0, 0, width * 0.3, height);
    grad.addColorStop(0, FACET_PALETTE.bgTop);
    grad.addColorStop(1, FACET_PALETTE.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const isFloor = move && move.view === 'floor';
    drawFloorAndShadows(ctx, fk, camera, {
      gridColor: 'rgba(34, 32, 29, 0.08)',
      axisColor: 'rgba(34, 32, 29, 0.14)',
      shadowColor: 'rgba(34, 30, 24, 0.14)',
      matColor: isFloor ? 'rgba(222, 214, 202, 0.55)' : null,
      matBorder: isFloor ? 'rgba(34, 32, 29, 0.16)' : null,
    });

    const outlinePx = Math.max(1.5, Math.min(2.2, width * 0.0055));
    const drawables = [];

    if (seated) {
      drawables.push(...buildChairPrimitives(camera, '#d6cfc5', FACET_PALETTE.outline));
    }

    const sideColor = (side, bone) => {
      if (isBoneFocused(bone, focus)) {
        return side === 'L' ? FACET_PALETTE.accent : FACET_PALETTE.accentDark;
      }
      return side === 'L' ? FACET_PALETTE.nearSide : FACET_PALETTE.farSide;
    };

    const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.0, 0]));
    const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.21, 0]));
    facetPushBlock(
      drawables,
      pelvisC,
      fk.worldRot.hips,
      [0.145, 0.095, 0.086],
      camera,
      isBoneFocused('hips', focus) ? FACET_PALETTE.accent : FACET_PALETTE.pelvis,
      outlinePx
    );
    facetPushBlock(
      drawables,
      fk.worldPos.spine,
      fk.worldRot.spine,
      [0.125, 0.06, 0.076],
      camera,
      isBoneFocused('spine', focus) ? FACET_PALETTE.accentDark : FACET_PALETTE.waist,
      outlinePx,
      0.01
    );
    facetPushBlock(
      drawables,
      chestC,
      fk.worldRot.spine,
      [0.175, 0.195, 0.092],
      camera,
      isBoneFocused('spine', focus) ? FACET_PALETTE.accent : FACET_PALETTE.torso,
      outlinePx
    );

    const neckC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.035, 0]));
    const headC = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.17, 0.008]));
    const headCol = isBoneFocused('neck', focus) ? FACET_PALETTE.accent : FACET_PALETTE.head;
    facetPushBlock(drawables, neckC, fk.worldRot.neck, [0.042, 0.04, 0.042], camera, headCol, outlinePx);
    facetPushBlock(drawables, headC, fk.worldRot.neck, [0.092, 0.105, 0.098], camera, headCol, outlinePx, -0.01);

    for (const side of ['L', 'R']) {
      const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
      const col = sideColor(side, u);
      const upperC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
      const lowerC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
      const handC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.055, 0.01]));

      facetPushBlock(drawables, upperC, fk.worldRot[u], [0.044, 0.145, 0.044], camera, col, outlinePx);
      facetPushBlock(drawables, lowerC, fk.worldRot[m], [0.041, 0.125, 0.041], camera, col, outlinePx);
      facetPushBlock(drawables, handC, fk.worldRot[e], [0.044, 0.055, 0.028], camera, col, outlinePx);
    }

    for (const side of ['L', 'R']) {
      const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
      const col = sideColor(side, u);
      const thighC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
      const shinC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
      const footC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.046, 0.055]));

      facetPushBlock(drawables, thighC, fk.worldRot[u], [0.050, 0.21, 0.052], camera, col, outlinePx);
      facetPushBlock(drawables, shinC, fk.worldRot[m], [0.046, 0.20, 0.048], camera, col, outlinePx);
      facetPushBlock(drawables, footC, fk.worldRot[e], [0.046, 0.034, 0.104], camera, col, outlinePx);
    }

    drawables.sort((a, b) => b.depth - a.depth);
    for (const item of drawables) {
      item.draw(ctx);
    }
  },
};
