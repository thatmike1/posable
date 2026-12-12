import { evaluateFK, figureBounds, SIDES } from './figure.js';
import { HEAD_OFFSET } from './body.js';
import { m3MulVec, v3Add, v3Lerp, v3Scale, v3Sub } from './math.js';
export function balancePoint(fk) {
    const p = fk.worldPos;
    const head = v3Add(p.neck, m3MulVec(fk.worldRot.neck, HEAD_OFFSET));
    let sum = v3Scale(head, 0.08);
    const add = (a, b, weight) => {
        sum = v3Add(sum, v3Scale(v3Lerp(a, b, 0.5), weight));
    };
    add(p.hips, p.hips, 0.15);
    add(p.spine, p.neck, 0.35);
    for (const side of SIDES) {
        const knee = p[`knee${side}`], foot = p[`foot${side}`], elbow = p[`elbow${side}`];
        add(p[`leg${side}`], knee, 0.1);
        add(knee, foot, 0.05);
        add(foot, foot, 0.015);
        add(p[`arm${side}`], elbow, 0.025);
        add(elbow, p[`hand${side}`], 0.02);
    }
    return sum;
}
export function planSamples(keys, duration, fps, maxFrames) {
    if (keys.length === 1)
        keys = [keys[0], { ...keys[0], time: duration }];
    const times = [0];
    const arcs = [];
    const segments = [];
    let previous = 0, first = 0;
    for (let i = 1; i < keys.length; i++) {
        const start = keys[i - 1].time;
        const span = keys[i].time - start;
        if (!(span > 0))
            throw new RangeError('Two pose times are too close to distinguish');
        const jumping = keys[i - 1].airborne || keys[i].airborne;
        const release = typeof keys[i - 1].prop === 'string' && Array.isArray(keys[i].prop);
        const count = Math.max(jumping || release ? 2 : 1, Math.round(span * fps));
        if (times.length + count > maxFrames || !Number.isFinite(count)) {
            throw new RangeError(`Move exceeds ${maxFrames} frames. Check beat, holds and fps or increase maxFrames`);
        }
        for (let j = 1; j < count; j++)
            times.push(start + span * (j / count));
        times.push(keys[i].time);
        if (keys[i].airborne)
            continue;
        const last = times.length - 1;
        if (i > previous + 1) {
            const arc = {
                first, last, start: times[first], end: times[last],
                from: balancePoint(evaluateFK(keys[previous])), to: balancePoint(evaluateFK(keys[i])),
            };
            arcs.push(arc);
            for (let j = first; j < last; j++)
                segments[j] = arc;
        }
        previous = i;
        first = last;
    }
    return { times, arcs, segments };
}
export function framePosition(times, time) {
    let lo = 0, hi = times.length - 1;
    while (hi > lo + 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (times[mid] <= time)
            lo = mid;
        else
            hi = mid;
    }
    return lo + (time - times[lo]) / (times[hi] - times[lo]);
}
export function flightShift(arc, time, fk) {
    const target = v3Lerp(arc.from, arc.to, (time - arc.start) / (arc.end - arc.start));
    target[1] += 0.5 * 9.81 * (time - arc.start) * (arc.end - time);
    return v3Sub(target, balancePoint(fk));
}
export function settleFlights(arcs, frames) {
    for (const arc of arcs) {
        arc.from = balancePoint(frames[arc.first].fk);
        arc.to = balancePoint(frames[arc.last].fk);
        for (let i = arc.first + 1; i < arc.last; i++) {
            const frame = frames[i];
            frame.rootOffset = v3Add(frame.rootOffset, flightShift(arc, frame.time, frame.fk));
            frame.fk = evaluateFK(frame);
            frame.bounds = figureBounds(frame.fk);
        }
    }
}
