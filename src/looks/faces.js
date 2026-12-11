// Faces: what a look draws on the front of a plain head so it shows where the head faces.
// A face is an id ('smiley', 'dot', 'none') or a function, set the same way as a palette:
// `face` option on mountPlayer / renderFrameToCanvas, player.setFace(), <posable-player face="...">,
// and registerFace(id, fn) to use a custom one by id.
//
// A face function draws onto the canvas context with:
//   onFace(x, y)  projects a point on the front of the head, in metres from its centre
//                 (+x the figure's left, +y up), to { x, y } canvas pixels
//   headR         head radius in pixels;  alpha  0..1, how much the face points at the camera
//   palette       the active palette;     outlinePx  the look's outline width

export const DEFAULT_FACE = 'smiley';

function smiley(c, { onFace, headR, palette }) {
  c.fillStyle = palette.outline;
  c.strokeStyle = palette.outline;
  for (const e of [onFace(-0.042, 0.022), onFace(0.042, 0.022)]) {
    c.beginPath();
    c.arc(e.x, e.y, Math.max(1.2, headR * 0.085), 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.18 + 0.64 * (i / 8));
    const pt = onFace(-Math.cos(a) * 0.052, -0.012 - Math.sin(a) * 0.03);
    if (i) c.lineTo(pt.x, pt.y);
    else c.moveTo(pt.x, pt.y);
  }
  c.lineWidth = Math.max(1, headR * 0.075);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

function dot(c, { onFace, headR, palette, outlinePx }) {
  const p = onFace(0, -0.012);
  c.beginPath();
  c.arc(p.x, p.y, Math.max(2.5, headR * 0.2), 0, Math.PI * 2);
  c.fillStyle = palette.head;
  c.fill();
  c.lineWidth = outlinePx * 0.85;
  c.strokeStyle = palette.outline;
  c.stroke();
}

const FACE_REGISTRY = new Map([
  ['smiley', smiley],
  ['dot', dot],
  ['none', null],
]);

export function registerFace(id, draw) {
  if (!id || (draw !== null && typeof draw !== 'function')) throw new Error('Face must be registerFace(id, fn) or registerFace(id, null)');
  FACE_REGISTRY.set(id, draw);
  return draw;
}

/** Resolve a face id or function to a draw function, or null for no face. */
export function getFace(idOrFn) {
  if (typeof idOrFn === 'function') return idOrFn;
  if (idOrFn === null || idOrFn === undefined) return FACE_REGISTRY.get(DEFAULT_FACE);
  return FACE_REGISTRY.has(idOrFn) ? FACE_REGISTRY.get(idOrFn) : FACE_REGISTRY.get(DEFAULT_FACE);
}

export function listFaces() {
  return [...FACE_REGISTRY.keys()];
}
