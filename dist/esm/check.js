import { BONE_NAMES, BONE_OFFSETS, BONE_PARENTS, SIDES, boneLowestY, getWorldContactPoints, JOINT_LIMITS, SEGMENT_LENGTHS, baseBoneName, isRightBone, lowestContactY, } from './figure.js';
import { armPenetration, bodyVolumes } from './body.js';
import { m3MulVec, m3ToEulerYZX, quatAngleDeg, v3Add, v3Dist, v3Len } from './math.js';
import { offsetLimit } from './move.js';
import { handGeometry } from './hands.js';
import { distanceOutside, supportSurface } from './support.js';
import { CONTACTS, contactBone, contactOrigin, isSupportHand } from './contacts.js';
const FLOOR_TOLERANCE = -0.018;
const SLIDE_TOLERANCE = 0.035;
const SELF_CLIP_DEPTH = 0.025;
const LIFT_TOLERANCE = 0.035;
const LENGTH_TOLERANCE = 0.002;
const MAX_STEP_DEG = 55;
const LOOP_SEAM_DEG = 18;
const LOOP_SEAM_WORLD = 0.02;
const HOVER_LO = 0.015;
const HOVER_HI = 0.13;
const HOVER_SHOULDER_LOW = 0.8;
const HOVER_SHOULDER_LYING = 0.15;
const HOVER_PARKED_SPEED = 0.12;
const HOVER_MIN_S = 0.4;
function wrapDeg(a) {
    let x = ((a + 180) % 360 + 360) % 360 - 180;
    return x === -180 ? 180 : x;
}
function curlChange(a, b, side) {
    const x = a?.[side], y = b?.[side];
    if (!x || !y)
        return 0;
    return Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2]));
}
function motionLocked({ move, frames }) {
    const first = move.poses[0];
    const zero = [0, 0, 0];
    const intended = move.poses.flatMap((p) => [p, ...(p.via ?? [])]).some((p) => Math.abs(p.lift - first.lift) > 0.01 || SIDES.some((s) => curlChange(p.fingers, first.fingers, s) > 2) ||
        BONE_NAMES.some((bone) => v3Dist(p.rotDeg[bone] ?? zero, first.rotDeg[bone] ?? zero) > 2 ||
            v3Dist(p.posOffsets[bone] ?? zero, first.posOffsets[bone] ?? zero) > 0.01));
    if (!intended)
        return false;
    const start = getWorldContactPoints(frames[0].fk);
    return frames.every((frame) => !SIDES.some((s) => curlChange(frame.fingers, first.fingers, s) > 2) &&
        getWorldContactPoints(frame.fk).every((p, i) => v3Dist(p.pos, start[i].pos) < 0.005));
}
export function checkSolvedMove(solved) {
    const { move, frames } = solved;
    const frameDt = solved.duration / (frames.length - 1);
    const errors = [];
    const warnings = [];
    for (const msg of move.schemaErrors || []) {
        errors.push({ code: 'schema', message: msg });
    }
    if (motionLocked(solved)) {
        warnings.push({
            code: 'motion-locked',
            message: 'The poses change, but no body point travels 5 mm. Check automatic planting or use a foot pivot.',
        });
    }
    let maxStretch = 0;
    let worstFloorY = 0;
    let worstFloorTime = 0;
    const romWorst = new Map();
    let maxStepJump = { deg: 0, bone: 'hips', time: 0 };
    const selfClipWorst = new Map();
    for (let f = 0; f < frames.length; f++) {
        const frame = frames[f];
        const { fk } = frame;
        for (const bone of BONE_NAMES) {
            const parent = BONE_PARENTS[bone];
            if (!parent)
                continue;
            const offset = frame.posOffsets?.[bone];
            const expected = offset && offsetLimit(bone)
                ? v3Len(v3Add(BONE_OFFSETS[bone], offset))
                : SEGMENT_LENGTHS[`${parent}->${bone}`];
            const actual = v3Dist(fk.worldPos[parent], fk.worldPos[bone]);
            const diff = Math.abs(actual - expected);
            if (diff > maxStretch)
                maxStretch = diff;
        }
        let minY = lowestContactY(fk, false);
        if (frame.fingers)
            for (const side of SIDES) {
                if (!frame.fingers[side])
                    continue;
                for (const { radius, joints } of handGeometry(fk, side, frame.fingers[side]).digits) {
                    for (const point of joints)
                        minY = Math.min(minY, point[1] - radius);
                }
            }
        if (minY < worstFloorY) {
            worstFloorY = minY;
            worstFloorTime = frame.time;
        }
        for (const bone of BONE_NAMES) {
            const base = baseBoneName(bone);
            if (base === 'hips')
                continue;
            const limits = JOINT_LIMITS[base];
            if (!limits)
                continue;
            const euler = m3ToEulerYZX(fk.localRot[bone]);
            const mirror = isRightBone(bone);
            const primary = mirror ? [euler[0], -euler[1], -euler[2]] : euler;
            const altZ = primary[2] >= 0 ? 180 - primary[2] : -180 - primary[2];
            const alt = [wrapDeg(primary[0] + 180), wrapDeg(primary[1] + 180), altZ];
            const axes = ['x', 'y', 'z'];
            const scoreTriplet = (trip) => {
                let total = 0;
                const violations = [];
                for (let a = 0; a < 3; a++) {
                    const ax = axes[a];
                    const [lo, hi] = limits[ax];
                    const val = trip[a];
                    if (val < lo || val > hi) {
                        const over = val < lo ? lo - val : val - hi;
                        total += over;
                        violations.push({ ax, val, lo, hi, over });
                    }
                }
                return { total, violations };
            };
            const s1 = scoreTriplet(primary);
            const s2 = scoreTriplet(alt);
            const best = s2.total < s1.total ? s2 : s1;
            for (const v of best.violations) {
                const key = `${bone}.${v.ax}`;
                const prev = romWorst.get(key);
                if (!prev || v.over > prev.over) {
                    romWorst.set(key, {
                        bone,
                        axis: v.ax,
                        value: Number(v.val.toFixed(1)),
                        limit: [v.lo, v.hi],
                        over: Number(v.over.toFixed(1)),
                        time: Number(frame.time.toFixed(2)),
                        poseLabel: frame.label,
                    });
                }
            }
        }
        if (f > 0) {
            const prev = frames[f - 1];
            if (frame.fingers)
                for (const side of SIDES) {
                    const deg = curlChange(frame.fingers, prev.fingers, side);
                    if (deg > maxStepJump.deg)
                        maxStepJump = { deg, bone: `hand${side}`, time: Number(frame.time.toFixed(2)) };
                }
            for (const bone of BONE_NAMES) {
                const dDeg = quatAngleDeg(prev.quats[bone], frame.quats[bone]);
                if (dDeg > maxStepJump.deg) {
                    maxStepJump = { deg: dDeg, bone, time: Number(frame.time.toFixed(2)) };
                }
            }
        }
        const vols = bodyVolumes(fk);
        for (const side of SIDES) {
            const hit = armPenetration(fk, side, { vols });
            if (hit && hit.depth > SELF_CLIP_DEPTH) {
                const k = `arm${side}->${hit.against}`;
                const prev = selfClipWorst.get(k);
                if (!prev || hit.depth > prev.depth) {
                    selfClipWorst.set(k, { endBone: `arm${side}`, part: hit.part, target: hit.against, depth: hit.depth, time: Number(frame.time.toFixed(2)) });
                }
            }
        }
        const chestCenter = v3Add(fk.worldPos.spine, m3MulVec(fk.worldRot.spine, [0, 0.24, 0]));
        const headCenter = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, [0, 0.165, 0.01]));
        for (const endBone of ['footL', 'footR']) {
            const tip = v3Add(fk.worldPos[endBone], m3MulVec(fk.worldRot[endBone], [0, -0.07, 0]));
            for (const [target, center, limit] of [['torso', chestCenter, 0.085], ['head', headCenter, 0.08]]) {
                const d = v3Dist(tip, center);
                if (d >= limit)
                    continue;
                const k = `${endBone}->${target}`;
                const prev = selfClipWorst.get(k);
                if (!prev || limit - d > prev.depth) {
                    selfClipWorst.set(k, { endBone, part: 'foot', target, depth: limit - d, time: Number(frame.time.toFixed(2)) });
                }
            }
        }
    }
    if (maxStretch > LENGTH_TOLERANCE) {
        errors.push({
            code: 'bone-stretch',
            message: `Skeleton bone stretched by ${(maxStretch * 100).toFixed(2)} cm (limit ${(LENGTH_TOLERANCE * 100).toFixed(2)} cm)`,
        });
    }
    if (worstFloorY < FLOOR_TOLERANCE) {
        errors.push({
            code: 'floor-penetration',
            message: `Body penetrates floor by ${(-worstFloorY * 100).toFixed(1)} cm at t=${worstFloorTime.toFixed(2)}s`,
            time: Number(worstFloorTime.toFixed(2)),
            depthCm: Number((-worstFloorY * 100).toFixed(1)),
        });
    }
    for (const item of romWorst.values()) {
        const entry = {
            code: 'joint-limit',
            bone: item.bone,
            axis: item.axis,
            value: item.value,
            limit: item.limit,
            time: item.time,
            message: `${item.bone}.${item.axis} reaches ${item.value}° (limit ${item.limit[0]}°..${item.limit[1]}°) at t=${item.time}s (${item.poseLabel})`,
        };
        if (item.over >= 15) {
            errors.push(entry);
        }
        else {
            warnings.push(entry);
        }
    }
    if (maxStepJump.deg > MAX_STEP_DEG * 30 * frameDt) {
        warnings.push({
            code: 'sudden-jump',
            bone: maxStepJump.bone,
            time: maxStepJump.time,
            message: `${maxStepJump.bone} jumps ${maxStepJump.deg.toFixed(0)}° in one frame at t=${maxStepJump.time}s (add an intermediate pose if crossing 170°)`,
        });
    }
    for (const clip of selfClipWorst.values()) {
        warnings.push({
            code: 'self-collision',
            bone: clip.endBone,
            time: clip.time,
            message: `${clip.endBone} (${clip.part}) passes ${(clip.depth * 100).toFixed(1)} cm into the ${clip.target} at t=${clip.time}s`,
        });
    }
    const surface = supportSurface(move);
    const missed = new Map();
    const contactWindows = new Map();
    const contactMetrics = {};
    for (let f = 0; f < frames.length; f++) {
        const frame = frames[f];
        const declared = frame.declaredContacts || move.contacts || [];
        const declaredSet = new Set(declared);
        for (const bone of CONTACTS) {
            const win = contactWindows.get(bone);
            if (declaredSet.has(bone)) {
                const target = contactBone(bone);
                const pos = contactOrigin(frame.fk, bone, win?.original);
                let minY = boneLowestY(frame.fk, target);
                const onSupport = isSupportHand(bone) || (bone === 'hips' && move.seated);
                if (surface && onSupport) {
                    minY = (bone === 'hips' ? minY : pos[1]) - surface.height;
                    const miss = Math.max(-minY, distanceOutside(surface, pos));
                    if (miss > 0.005 && miss > (missed.get(bone)?.distance ?? 0)) {
                        missed.set(bone, { time: frame.time, distance: miss });
                    }
                }
                if (!win) {
                    contactWindows.set(bone, {
                        startPos: [pos[0], pos[2]], original: frame.fk.worldRot[target],
                        surface: onSupport ? 'support' : 'floor',
                        startTime: frame.time,
                        maxSlide: 0,
                        maxSlideTime: frame.time,
                        maxLift: Math.max(0, minY),
                        maxLiftTime: frame.time,
                    });
                }
                else {
                    const slide = Math.hypot(pos[0] - win.startPos[0], pos[2] - win.startPos[1]);
                    if (slide > win.maxSlide) {
                        win.maxSlide = slide;
                        win.maxSlideTime = frame.time;
                    }
                    if (minY > win.maxLift) {
                        win.maxLift = minY;
                        win.maxLiftTime = frame.time;
                    }
                }
            }
            else if (win) {
                recordContactWindow(bone, win, contactMetrics, errors);
                contactWindows.delete(bone);
            }
        }
    }
    for (const [bone, win] of contactWindows) {
        recordContactWindow(bone, win, contactMetrics, errors);
    }
    for (const [bone, { time, distance }] of missed) {
        const distanceCm = Number((distance * 100).toFixed(1));
        errors.push({
            code: 'support-miss', bone, time, distanceCm,
            message: `${bone} is ${distanceCm} cm outside or below the ${move.support} at t=${time.toFixed(2)}s`,
        });
    }
    const hoverRuns = new Map();
    const hoverWorst = new Map();
    const closeHover = (bone, run) => {
        if (run.end - run.start + frameDt / 2 < HOVER_MIN_S)
            return;
        const prev = hoverWorst.get(bone);
        if (!prev || run.maxY > prev.maxY)
            hoverWorst.set(bone, run);
    };
    const dirY = (fk, a, b) => {
        const pa = fk.worldPos[a];
        const pb = fk.worldPos[b];
        const d = v3Dist(pa, pb);
        return d > 1e-6 ? (pb[1] - pa[1]) / d : 0;
    };
    const supporting = (fk, bone) => {
        const side = bone.endsWith('L') ? 'L' : 'R';
        if (bone.startsWith('knee'))
            return dirY(fk, `leg${side}`, `knee${side}`) < -0.7;
        const shoulderY = fk.worldPos[`arm${side}`][1];
        if (shoulderY < HOVER_SHOULDER_LYING)
            return dirY(fk, `arm${side}`, `hand${side}`) < 0.15;
        return shoulderY < HOVER_SHOULDER_LOW && dirY(fk, `elbow${side}`, `hand${side}`) < -0.8;
    };
    for (let f = 0; f < frames.length; f++) {
        const frame = frames[f];
        const prevFrame = frames[Math.max(0, f - 1)];
        const declared = new Set(frame.declaredContacts || move.contacts || []);
        for (const bone of ['handL', 'handR', 'kneeL', 'kneeR']) {
            const y = boneLowestY(frame.fk, bone);
            const run = hoverRuns.get(bone);
            const parked = v3Dist(frame.fk.worldPos[bone], prevFrame.fk.worldPos[bone]) / frameDt < HOVER_PARKED_SPEED;
            if (parked && y > HOVER_LO && y < HOVER_HI && !declared.has(bone) && supporting(frame.fk, bone)) {
                if (run) {
                    run.end = frame.time;
                    if (y > run.maxY) {
                        run.maxY = y;
                        run.maxTime = frame.time;
                    }
                }
                else {
                    hoverRuns.set(bone, { start: frame.time, end: frame.time, maxY: y, maxTime: frame.time });
                }
            }
            else if (run) {
                closeHover(bone, run);
                hoverRuns.delete(bone);
            }
        }
    }
    for (const [bone, run] of hoverRuns)
        closeHover(bone, run);
    for (const [bone, run] of hoverWorst) {
        warnings.push({
            code: 'contact-hover',
            bone,
            time: Number(run.maxTime.toFixed(2)),
            message: `${bone} hovers ${(run.maxY * 100).toFixed(1)} cm above the floor for ${(run.end - run.start).toFixed(1)}s from t=${run.start.toFixed(2)}s while placed to bear weight (put it down and declare it in contacts, or lift it clearly)`,
        });
    }
    let loopSeamDeg = 0;
    let loopSeamWorld = 0;
    if (move.loop && frames.length > 2) {
        const first = frames[0];
        const last = frames[frames.length - 1];
        for (const bone of BONE_NAMES) {
            const d = quatAngleDeg(first.quats[bone], last.quats[bone]);
            if (d > loopSeamDeg)
                loopSeamDeg = d;
        }
        if (loopSeamDeg > LOOP_SEAM_DEG) {
            warnings.push({
                code: 'loop-seam',
                message: `Loop seam differs by ${loopSeamDeg.toFixed(1)}° between start and end`,
            });
        }
        let worstBone = null;
        for (const bone of BONE_NAMES) {
            const d = v3Dist(first.fk.worldPos[bone], last.fk.worldPos[bone]);
            if (d > loopSeamWorld) {
                loopSeamWorld = d;
                worstBone = bone;
            }
        }
        if (worstBone && loopSeamWorld > LOOP_SEAM_WORLD) {
            warnings.push({
                code: 'loop-seam-world',
                bone: worstBone,
                message: `${worstBone} jumps ${(loopSeamWorld * 100).toFixed(1)} cm where the loop wraps (limit ${(LOOP_SEAM_WORLD * 100).toFixed(0)} cm)`,
            });
        }
    }
    return {
        ok: errors.length === 0,
        moveId: move.id,
        duration: Number(solved.duration.toFixed(2)),
        poseCount: move.poses.length,
        errors,
        warnings,
        metrics: {
            maxBoneStretchCm: Number((maxStretch * 100).toFixed(3)),
            lowestFloorCm: Number((worstFloorY * 100).toFixed(2)),
            maxStepJumpDeg: Number(maxStepJump.deg.toFixed(1)),
            loopSeamDeg: Number(loopSeamDeg.toFixed(1)),
            loopSeamCm: Number((loopSeamWorld * 100).toFixed(1)),
            contacts: contactMetrics,
        },
    };
}
function recordContactWindow(bone, win, metrics, errors) {
    const prev = metrics[bone] || { maxSlideCm: 0, maxLiftCm: 0 };
    const slideCm = Number((win.maxSlide * 100).toFixed(1));
    const liftCm = Number((win.maxLift * 100).toFixed(1));
    metrics[bone] = {
        maxSlideCm: Math.max(prev.maxSlideCm, slideCm),
        maxLiftCm: Math.max(prev.maxLiftCm, liftCm),
    };
    if (win.maxSlide > SLIDE_TOLERANCE) {
        errors.push({
            code: 'contact-slide',
            bone,
            time: Number(win.maxSlideTime.toFixed(2)),
            slideCm,
            message: `Planted ${bone} slides ${slideCm} cm (limit ${(SLIDE_TOLERANCE * 100).toFixed(1)} cm) at t=${win.maxSlideTime.toFixed(2)}s`,
        });
    }
    if (win.maxLift > LIFT_TOLERANCE) {
        errors.push({
            code: 'contact-lift',
            bone,
            time: Number(win.maxLiftTime.toFixed(2)),
            liftCm,
            message: `Planted ${bone} hovers ${liftCm} cm above the ${win.surface} (limit ${(LIFT_TOLERANCE * 100).toFixed(1)} cm) at t=${win.maxLiftTime.toFixed(2)}s`,
        });
    }
}
