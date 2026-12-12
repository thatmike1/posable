export const DEFAULT_FACE = 'smiley';
const smiley = (c, { onFace, headR, palette }) => {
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
        if (i)
            c.lineTo(pt.x, pt.y);
        else
            c.moveTo(pt.x, pt.y);
    }
    c.lineWidth = Math.max(1, headR * 0.075);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
};
const dot = (c, { onFace, headR, palette, outlinePx }) => {
    const p = onFace(0, -0.012);
    c.beginPath();
    c.arc(p.x, p.y, Math.max(2.5, headR * 0.2), 0, Math.PI * 2);
    c.fillStyle = palette.head;
    c.fill();
    c.lineWidth = outlinePx * 0.85;
    c.strokeStyle = palette.outline;
    c.stroke();
};
const FACE_REGISTRY = new Map([
    ['smiley', smiley],
    ['dot', dot],
    ['none', null],
]);
export function registerFace(id, draw) {
    if (!id || (draw !== null && typeof draw !== 'function'))
        throw new Error('Face must be registerFace(id, fn) or registerFace(id, null)');
    FACE_REGISTRY.set(id, draw);
    return draw;
}
export function getFace(idOrFn) {
    if (typeof idOrFn === 'function')
        return idOrFn;
    const id = idOrFn != null && FACE_REGISTRY.has(idOrFn) ? idOrFn : DEFAULT_FACE;
    return FACE_REGISTRY.get(id) ?? null;
}
export function listFaces() {
    return [...FACE_REGISTRY.keys()];
}
