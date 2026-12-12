import { segmentDistance } from './body.js';
import { m3MulVec, v3Add } from './math.js';
function axes(fk, side, pair) {
    const pos = fk.worldPos;
    const end = pair === 'legs' ? `foot${side}` : `hand${side}`;
    const at = (offset) => v3Add(pos[end], m3MulVec(fk.worldRot[end], offset));
    if (pair === 'legs') {
        const hip = `leg${side}`, knee = `knee${side}`;
        return [
            { bone: hip, name: 'thigh', from: pos[hip], to: pos[knee], radius: 0.03 },
            { bone: knee, name: 'shin', from: pos[knee], to: pos[end], radius: 0.03 },
            { bone: end, name: 'shoe', from: at([0, -0.037, -0.022]), to: at([0, -0.037, 0.13]), radius: 0.02 },
        ];
    }
    const shoulder = `arm${side}`, elbow = `elbow${side}`;
    return [
        { bone: shoulder, name: 'upper arm', from: pos[shoulder], to: pos[elbow], radius: 0.022 },
        { bone: elbow, name: 'forearm', from: pos[elbow], to: pos[end], radius: 0.022 },
        { bone: end, name: 'palm', from: at([0, -0.013, 0]), to: at([0, -0.102, 0]), radius: 0.012 },
    ];
}
export function worstCrossing(fk, time, pair, worst) {
    const rightSide = axes(fk, 'R', pair);
    for (const left of axes(fk, 'L', pair)) {
        for (const right of rightSide) {
            const gap = segmentDistance(left.from, left.to, right.from, right.to);
            const overlap = left.radius + right.radius - gap;
            if (overlap > (worst?.overlap ?? 0))
                worst = { left, right, gap, overlap, time };
        }
    }
    return worst;
}
