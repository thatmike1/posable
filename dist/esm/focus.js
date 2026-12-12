import { isBone } from './figure.js';
export function focusListToWeights(list) {
    const w = {};
    if (!list || list.length === 0)
        return w;
    for (const f of list) {
        if (f === 'armL') {
            w.armL = 1;
            w.elbowL = 1;
            w.handL = 1;
        }
        else if (f === 'armR') {
            w.armR = 1;
            w.elbowR = 1;
            w.handR = 1;
        }
        else if (f === 'legL') {
            w.legL = 1;
            w.kneeL = 1;
            w.footL = 1;
        }
        else if (f === 'legR') {
            w.legR = 1;
            w.kneeR = 1;
            w.footR = 1;
        }
        else if (f === 'arms') {
            w.armL = 1;
            w.elbowL = 1;
            w.handL = 1;
            w.armR = 1;
            w.elbowR = 1;
            w.handR = 1;
        }
        else if (f === 'legs') {
            w.legL = 1;
            w.kneeL = 1;
            w.footL = 1;
            w.legR = 1;
            w.kneeR = 1;
            w.footR = 1;
        }
        else if (f === 'torso') {
            w.hips = 1;
            w.spine = 1;
        }
        else {
            w[f] = 1;
        }
    }
    return w;
}
export function lerpFocusWeights(wa, wb, u) {
    const out = {};
    const keys = new Set([...Object.keys(wa), ...Object.keys(wb)]);
    for (const k of keys) {
        if (!isBone(k))
            continue;
        const val = (wa[k] || 0) * (1 - u) + (wb[k] || 0) * u;
        if (val > 0.005)
            out[k] = val;
    }
    return out;
}
