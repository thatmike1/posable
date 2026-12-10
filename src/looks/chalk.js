// Candidate Look 3: "Studio Solid" (Kinematic manual blocks with joint pins).
// Clean chamfered matte solids with crisp dark slate contours, high-contrast chalk-white
// vs deep slate-indigo side separation, explicit hinge/pivot pins at shoulders, elbows,
// hips, and knees so joint angles read immediately, and warm amber focus accent.

import { m3MulVec, v3Add, v3Lerp } from '../math.js';
import {
  buildBoxFaces,
  buildChairPrimitives,
  convexHull2D,
  drawFloorAndShadows,
  isBoneFocused,
  traceRoundedPoly,
} from './primitives.js';

const CHALK_PALETTE = {
  bgTop: '#f3f5f8',
  bgBottom: '#e9edf3',
  outline: '#1d2633',
  torso: '#6c7a8e',
  head: '#808fa3',
  nearSide: '#f7f9fc',
  farSide: '#2c394d',
  jointPin: '#ffffff',
  jointRing: '#1d2633',
  accent: '#ea951c',
  accentDark: '#b86c0b',
};

const CHALK_BOX_CORNERS = [
  [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
  [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1],
];

function chalkSoftBlock(center, rot, half, camera, color, outlinePx, cornerMeters = 0.022, depthBias = 0) {
  const faces = buildBoxFaces(center, rot, half, camera, color, [0.84, 1.06]);
  const pts = CHALK_BOX_CORNERS.map((c) => {
    const w = v3Add(center, m3MulVec(rot, [c[0] * half[0], c[1] * half[1], c[2] * half[2]]));
    return camera.project(w);
  });
  const hull = convexHull2D(pts);
  let depth = 0;
  for (const p of pts) depth += p.depth;
  depth = depth / pts.length + depthBias;
  const rPx = Math.max(3, pts[0].scale * cornerMeters);

  return {
    depth,
    draw(c) {
      c.save();
      let bestColor = color;
      let darkColor = color;
      let maxNdl = -1;
      let minNdl = 2;
      for (const f of faces) {
        if (f.ndl > maxNdl) { maxNdl = f.ndl; bestColor = f.color; }
        if (f.ndl < minNdl) { minNdl = f.ndl; darkColor = f.color; }
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of hull) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      const g = c.createLinearGradient(minX, minY, maxX, maxY);
      g.addColorStop(0, bestColor);
      g.addColorStop(1, darkColor);

      traceRoundedPoly(c, hull, rPx);
      c.fillStyle = g;
      c.fill();
      c.lineJoin = 'round';
      c.lineWidth = outlinePx;
      c.strokeStyle = CHALK_PALETTE.outline;
      c.stroke();
      c.restore();
    },
  };
}

function chalkPushPin(list, worldPt, camera, radiusMeters, focused, outlinePx) {
  const p = camera.project(worldPt);
  const r = Math.max(2.6, p.scale * radiusMeters);
  list.push({
    depth: p.depth - 0.04,
    draw(c) {
      c.save();
      c.beginPath();
      c.arc(p.x, p.y, r, 0, Math.PI * 2);
      c.fillStyle = focused ? CHALK_PALETTE.accent : CHALK_PALETTE.jointPin;
      c.fill();
      c.lineWidth = Math.max(1.4, outlinePx * 0.85);
      c.strokeStyle = CHALK_PALETTE.jointRing;
      c.stroke();
      c.restore();
    },
  });
}

export const chalkLook = {
  id: 'chalk',
  name: 'Studio Solid',
  summary: 'Softly shaded architectural blocks with crisp joint pivot pins, chalk-white vs slate contrast, amber focus.',
  palette: CHALK_PALETTE,

  render(ctx, state) {
    const { fk, camera, width, height, focus, seated, move } = state;

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, CHALK_PALETTE.bgTop);
    grad.addColorStop(1, CHALK_PALETTE.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const isFloor = move && move.view === 'floor';
    drawFloorAndShadows(ctx, fk, camera, {
      gridColor: 'rgba(29, 38, 51, 0.075)',
      axisColor: 'rgba(29, 38, 51, 0.14)',
      shadowColor: 'rgba(22, 30, 44, 0.13)',
      matColor: isFloor ? 'rgba(208, 217, 230, 0.52)' : null,
      matBorder: isFloor ? 'rgba(29, 38, 51, 0.16)' : null,
    });

    const outlinePx = Math.max(1.8, Math.min(2.6, width * 0.0065));
    const drawables = [];

    if (seated) {
      drawables.push(...buildChairPrimitives(camera, '#ccd4df', CHALK_PALETTE.outline));
    }

    const sideColor = (side, bone) => {
      if (isBoneFocused(bone, focus)) {
        return side === 'L' ? CHALK_PALETTE.accent : CHALK_PALETTE.accentDark;
      }
      return side === 'L' ? CHALK_PALETTE.nearSide : CHALK_PALETTE.farSide;
    };

    const pelvisC = v3Add(fk.worldPos.hips, m3MulVec(fk.worldRot.hips, [0, 0.015, 0]));
    const chestC = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.20, 0]));
    drawables.push(
      chalkSoftBlock(
        pelvisC,
        fk.worldRot.hips,
        [0.145, 0.11, 0.082],
        camera,
        isBoneFocused('hips', focus) ? CHALK_PALETTE.accent : '#556275',
        outlinePx,
        0.036,
        0.01
      )
    );
    drawables.push(
      chalkSoftBlock(
        chestC,
        fk.worldRot.spine,
        [0.172, 0.21, 0.088],
        camera,
        isBoneFocused('spine', focus) ? CHALK_PALETTE.accent : CHALK_PALETTE.torso,
        outlinePx,
        0.044
      )
    );

    const headWorld = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.17, 0.01]));
    const hp = camera.project(headWorld);
    const hr = Math.max(7, hp.scale * 0.108);
    const headCol = isBoneFocused('neck', focus) ? CHALK_PALETTE.accent : CHALK_PALETTE.head;
    drawables.push({
      depth: hp.depth - 0.015,
      draw(c) {
        c.save();
        const hg = c.createRadialGradient(hp.x - hr * 0.28, hp.y - hr * 0.3, hr * 0.1, hp.x, hp.y, hr);
        hg.addColorStop(0, '#a3b1c2');
        hg.addColorStop(1, headCol);
        c.beginPath();
        c.arc(hp.x, hp.y, hr, 0, Math.PI * 2);
        c.fillStyle = isBoneFocused('neck', focus) ? CHALK_PALETTE.accent : hg;
        c.fill();
        c.lineWidth = outlinePx;
        c.strokeStyle = CHALK_PALETTE.outline;
        c.stroke();
        c.restore();
      },
    });

    for (const side of ['L', 'R']) {
      const u = `arm${side}`, m = `elbow${side}`, e = `hand${side}`;
      const col = sideColor(side, u);
      const foc = isBoneFocused(u, focus);
      const upperC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
      const lowerC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
      const handC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.052, 0.01]));

      drawables.push(chalkSoftBlock(upperC, fk.worldRot[u], [0.044, 0.145, 0.044], camera, col, outlinePx, 0.024));
      drawables.push(chalkSoftBlock(lowerC, fk.worldRot[m], [0.042, 0.125, 0.042], camera, col, outlinePx, 0.022));
      drawables.push(chalkSoftBlock(handC, fk.worldRot[e], [0.044, 0.052, 0.028], camera, col, outlinePx, 0.016));
      chalkPushPin(drawables, fk.worldPos[u], camera, 0.020, foc, outlinePx);
      chalkPushPin(drawables, fk.worldPos[m], camera, 0.018, foc, outlinePx);
    }

    for (const side of ['L', 'R']) {
      const u = `leg${side}`, m = `knee${side}`, e = `foot${side}`;
      const col = sideColor(side, u);
      const foc = isBoneFocused(u, focus);
      const thighC = v3Lerp(fk.worldPos[u], fk.worldPos[m], 0.5);
      const shinC = v3Lerp(fk.worldPos[m], fk.worldPos[e], 0.5);
      const footC = v3Add(fk.worldPos[e], m3MulVec(fk.worldRot[e], [0, -0.046, 0.055]));

      drawables.push(chalkSoftBlock(thighC, fk.worldRot[u], [0.049, 0.21, 0.050], camera, col, outlinePx, 0.026));
      drawables.push(chalkSoftBlock(shinC, fk.worldRot[m], [0.045, 0.20, 0.046], camera, col, outlinePx, 0.024));
      drawables.push(chalkSoftBlock(footC, fk.worldRot[e], [0.046, 0.034, 0.102], camera, col, outlinePx, 0.015));
      chalkPushPin(drawables, fk.worldPos[m], camera, 0.020, foc, outlinePx);
    }

    drawables.sort((a, b) => b.depth - a.depth);
    for (const item of drawables) {
      item.draw(ctx);
    }
  },
};
