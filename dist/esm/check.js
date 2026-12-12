import { BONE_NAMES, BONE_OFFSETS, BONE_PARENTS, SIDES, boneLowestY, getWorldContactPoints, JOINT_LIMITS, SEGMENT_LENGTHS, baseBoneName, isRightBone, lowestContactY, } from './figure.js';
import { armPenetration, bodyVolumes, HEAD_OFFSET, HEAD_RADIUS } from './body.js';
import { checkEquipment } from './equipment-check.js';
import { worstCrossing } from './limb-crossing.js';
import { DEG, EULER_SINGULARITY, m3MulVec, m3ToEulerYZX, quatAngleDeg, v3Add, v3Dist, v3Len } from './math.js';
import { offsetLimit } from './move.js';
import { curlChange, handGeometry } from './hands.js';
import { supportContact, supportSurface } from './support.js';
import { CONTACTS, contactBone, contactOrigin, isEdge, isSupportHand } from './contacts.js';
const FLOOR_TOLERANCE = -0.018;
const SLIDE_TOLERANCE = 0.035;
const SELF_CLIP_DEPTH = 0.025;
const LIFT_TOLERANCE = 0.035;
const LENGTH_TOLERANCE = 0.002;
const MAX_STEP_DEG = 55;
const MAX_SPEED_CHANGE = 3.6;
const MAX_ARM_DETOUR = 0.27;
const LOOP_SEAM_DEG = 18;
const LOOP_SEAM_WORLD = 0.02;
const HOVER_LO = 0.015;
const HOVER_HI = 0.13;
const HOVER_SHOULDER_LOW = 0.8;
const HOVER_SHOULDER_LYING = 0.15;
const HOVER_PARKED_SPEED = 0.12;
const HOVER_MIN_S = 0.4;
const axes = ['x', 'y', 'z'];
const ROUND_OFF = 1e-7;
export function violations(x, y, z, limits) {
    function score(triplet) {
        let total = 0;
        const issues = [];
        for (let i = 0; i < 3; i++) {
            const ax = axes[i];
            const [lo, hi] = limits[ax];
            const a = triplet[i];
            const val = a + 360 * Math.round(((lo + hi) / 2 - a) / 360);
            const over = Math.max(lo - val, val - hi);
            if (over > ROUND_OFF) {
                total += over;
                issues.push({ ax, val, lo, hi, over });
            }
        }
        return { total, issues };
    }
    let best = score([x, y, z]);
    if (!best.total)
        return best.issues;
    const alt = score([x + 180, y + 180, 180 - z]);
    if (alt.total < best.total)
        best = alt;
    if (best.total && Math.abs(Math.cos(z * DEG)) <= EULER_SINGULARITY) {
        const sign = Math.sign(z);
        for (const twist of limits.y) {
            const option = score([x + sign * (twist - y), twist, z]);
            if (option.total < best.total)
                best = option;
        }
    }
    return best.issues;
}
function motionLocked({ move, frames }) {
    const first = move.poses[0];
    const zero = [0, 0, 0];
    const intended = move.poses.flatMap((p) => [p, ...(p.via ?? [])]).some((p) => p.airborne || Math.abs(p.lift - first.lift) > 0.01 || SIDES.some((s) => curlChange(p.fingers, first.fingers, s) > 2) ||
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
    const grounded = { y: 0, time: 0 }, flying = { y: 0, time: 0 };
    const surface = supportSurface(move);
    const equipment = move.equipment && checkEquipment(surface);
    const wallHit = { bone: 'neck', depth: 0, time: 0 };
    const checkWall = surface?.kind === 'wall' ? (bone, pos, time, radius = 0) => {
        const { gap, outside } = supportContact(surface, pos);
        if (outside > radius)
            return;
        const depth = Math.sqrt(radius * radius - outside * outside) - gap;
        if (depth > wallHit.depth)
            Object.assign(wallHit, { bone, depth, time });
    } : null;
    const romWorst = new Map();
    let maxStepJump = 0;
    let fastest = { deg: 0, speed: 0, bone: 'hips', time: 0 };
    function checkSpeed(bone, deg, time, dt) {
        maxStepJump = Math.max(maxStepJump, deg);
        if (deg / dt > fastest.speed)
            fastest = { deg, speed: deg / dt, bone, time: Number(time.toFixed(2)) };
    }
    let maxStep = 0;
    let maxChange = 0;
    let changeBone = 'hips';
    let changeTime = 0;
    const selfClipWorst = new Map();
    let arms = null, legs = null;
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
                    for (const point of joints) {
                        minY = Math.min(minY, point[1] - radius);
                        checkWall?.(`hand${side}`, point, frame.time, radius);
                    }
                }
            }
        if (frame.airborne) {
            const head = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, HEAD_OFFSET));
            minY = Math.min(minY, head[1] - HEAD_RADIUS);
        }
        const floor = frame.airborne ? flying : grounded;
        if (minY < floor.y) {
            floor.y = minY;
            floor.time = frame.time;
        }
        if (checkWall) {
            for (const { bone, pos } of getWorldContactPoints(fk))
                checkWall(bone, pos, frame.time);
            const head = v3Add(fk.worldPos.neck, m3MulVec(fk.worldRot.neck, HEAD_OFFSET));
            checkWall('neck', head, frame.time, HEAD_RADIUS);
        }
        for (const bone of BONE_NAMES) {
            const base = baseBoneName(bone);
            if (base === 'hips')
                continue;
            const limits = JOINT_LIMITS[base];
            if (!limits)
                continue;
            const euler = m3ToEulerYZX(fk.localRot[bone]);
            const sign = isRightBone(bone) ? -1 : 1;
            for (const v of violations(euler[0], euler[1] * sign, euler[2] * sign, limits)) {
                const key = `${bone}.${v.ax}`;
                const prev = romWorst.get(key);
                if (!prev || v.over > prev.over) {
                    romWorst.set(key, {
                        bone,
                        axis: v.ax,
                        value: Number(v.val.toFixed(v.over < 0.1 ? 5 : 1)),
                        limit: [v.lo, v.hi],
                        over: v.over,
                        time: Number(frame.time.toFixed(2)),
                        poseLabel: frame.label,
                    });
                }
            }
        }
        if (f > 0) {
            const prev = frames[f - 1];
            const earlier = f > 1 ? frames[f - 2] : move.loop && frames.length > 2 ? frames[frames.length - 2] : null;
            const dt = frame.time - prev.time;
            const before = earlier ? (f > 1 ? prev.time : solved.duration) - earlier.time : dt;
            if (frame.fingers)
                for (const side of SIDES) {
                    checkSpeed(`hand${side}`, curlChange(frame.fingers, prev.fingers, side), frame.time, dt);
                }
            for (const bone of BONE_NAMES) {
                const dDeg = quatAngleDeg(prev.quats[bone], frame.quats[bone]);
                const p = prev.fk.worldPos[bone], q = fk.worldPos[bone];
                maxStep = Math.max(maxStep, v3Dist(p, q));
                if (earlier) {
                    const o = earlier.fk.worldPos[bone];
                    const change = Math.hypot((q[0] - p[0]) / dt - (p[0] - o[0]) / before, (q[1] - p[1]) / dt - (p[1] - o[1]) / before, (q[2] - p[2]) / dt - (p[2] - o[2]) / before);
                    if (change > maxChange) {
                        maxChange = change;
                        changeBone = bone;
                        changeTime = prev.time;
                    }
                }
                checkSpeed(bone, dDeg, frame.time, dt);
            }
        }
        arms = worstCrossing(fk, frame.time, 'arms', arms);
        legs = worstCrossing(fk, frame.time, 'legs', legs);
        const vols = bodyVolumes(fk);
        equipment?.inspect(frame, vols);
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
    if (equipment)
        for (const issue of equipment.issues.values()) {
            (issue.code === 'equipment-penetration' ? errors : warnings).push(issue);
        }
    if (maxStretch > LENGTH_TOLERANCE) {
        errors.push({
            code: 'bone-stretch',
            message: `Skeleton bone stretched by ${(maxStretch * 100).toFixed(2)} cm (limit ${(LENGTH_TOLERANCE * 100).toFixed(2)} cm)`,
        });
    }
    if (flying.y < -0.001) {
        errors.push({
            code: 'floor-penetration',
            message: `Flight crosses the floor by ${(-flying.y * 100).toFixed(1)} cm at t=${flying.time.toFixed(2)}s (adjust the airborne poses or flight time)`,
            time: Number(flying.time.toFixed(3)), depthCm: Number((-flying.y * 100).toFixed(1)),
        });
    }
    if (grounded.y < FLOOR_TOLERANCE) {
        errors.push({
            code: 'floor-penetration',
            message: `Body penetrates floor by ${(-grounded.y * 100).toFixed(1)} cm at t=${grounded.time.toFixed(2)}s`,
            time: Number(grounded.time.toFixed(2)),
            depthCm: Number((-grounded.y * 100).toFixed(1)),
        });
    }
    if (wallHit.depth > -FLOOR_TOLERANCE) {
        const depthCm = Number((wallHit.depth * 100).toFixed(1)), time = Number(wallHit.time.toFixed(2));
        const part = wallHit.bone === 'neck' ? 'Head' : wallHit.bone;
        errors.push({
            code: 'wall-penetration', bone: wallHit.bone, depthCm, time,
            message: `${part} extends ${depthCm} cm through the wall at t=${time}s`,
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
        if (item.over >= 15 - ROUND_OFF) {
            errors.push(entry);
        }
        else {
            warnings.push(entry);
        }
    }
    if (fastest.speed > MAX_STEP_DEG * 30) {
        warnings.push({
            code: 'sudden-jump',
            bone: fastest.bone,
            time: fastest.time,
            message: `${fastest.bone} jumps ${fastest.deg.toFixed(0)}° in one frame at t=${fastest.time}s (add an intermediate pose if crossing 170°)`,
        });
    }
    if (maxChange > MAX_SPEED_CHANGE) {
        warnings.push({
            code: 'path-jump',
            bone: changeBone,
            time: Number(changeTime.toFixed(3)),
            speedChange: Number(maxChange.toFixed(2)),
            message: `${changeBone} changes velocity by ${maxChange.toFixed(1)} m/s at t=${changeTime.toFixed(3)}s (check the contact change or add a via pose)`,
        });
    }
    const correction = solved.armCorrection;
    if (correction && correction.distance > MAX_ARM_DETOUR) {
        warnings.push({
            code: 'arm-detour',
            bone: correction.bone,
            time: Number(correction.time.toFixed(3)),
            distanceCm: Number((100 * correction.distance).toFixed(1)),
            message: `Avoiding the body moves ${correction.bone} by ${(correction.distance * 100).toFixed(1)} cm at t=${correction.time.toFixed(3)}s (check the elbow and guide the reach with a via pose)`,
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
    for (const hit of [arms, legs]) {
        if (!hit)
            continue;
        const { left, right } = hit;
        const time = Number(hit.time.toFixed(3)), gapCm = Number((hit.gap * 100).toFixed(2));
        warnings.push({
            code: 'limb-crossing', bone: left.bone, otherBone: right.bone, time, gapCm,
            message: `Left ${left.name} and right ${right.name} overlap at t=${time}s (centre lines ${gapCm} cm apart). Separate them in depth or add a via pose.`,
        });
    }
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
                let u = pos[0], v = pos[2];
                let gap = isEdge(bone) ? pos[1] : boneLowestY(frame.fk, target);
                const onSupport = isSupportHand(bone) || (bone === 'hips' && move.seated);
                if (surface && onSupport) {
                    const point = supportContact(surface, pos);
                    u = point.u;
                    v = point.v;
                    gap = bone === 'hips' ? gap - surface.height : point.gap;
                    const miss = Math.max(-gap, point.outside);
                    if (miss > 0.005 && miss > (missed.get(bone)?.distance ?? 0)) {
                        missed.set(bone, { time: frame.time, distance: miss });
                    }
                }
                if (!win) {
                    contactWindows.set(bone, {
                        startPos: [u, v], original: frame.fk.worldRot[target],
                        surface: !onSupport ? 'floor' : surface?.kind === 'wall' ? 'wall' : 'support',
                        startTime: frame.time,
                        maxSlide: 0,
                        maxSlideTime: frame.time,
                        maxLift: Math.max(0, gap),
                        maxLiftTime: frame.time,
                    });
                }
                else {
                    const slide = Math.hypot(u - win.startPos[0], v - win.startPos[1]);
                    if (slide > win.maxSlide) {
                        win.maxSlide = slide;
                        win.maxSlideTime = frame.time;
                    }
                    if (gap > win.maxLift) {
                        win.maxLift = gap;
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
            message: `${bone} is ${distanceCm} cm outside or through the ${move.support} at t=${time.toFixed(2)}s`,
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
            const parked = v3Dist(frame.fk.worldPos[bone], prevFrame.fk.worldPos[bone]) / (frame.time - prevFrame.time || frameDt) < HOVER_PARKED_SPEED;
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
            lowestFloorCm: Number((Math.min(grounded.y, flying.y) * 100).toFixed(2)),
            maxStepJumpDeg: Number(maxStepJump.toFixed(1)),
            maxStepCm: Number((maxStep * 100).toFixed(2)),
            maxVelocityChange: Number(maxChange.toFixed(2)),
            maxArmCorrectionCm: Number(((correction?.distance ?? 0) * 100).toFixed(2)),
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
        const direction = win.surface === 'wall' ? 'away from the wall' : `above the ${win.surface}`;
        errors.push({
            code: 'contact-lift',
            bone,
            time: Number(win.maxLiftTime.toFixed(2)),
            liftCm,
            message: `Planted ${bone} hovers ${liftCm} cm ${direction} (limit ${(LIFT_TOLERANCE * 100).toFixed(1)} cm) at t=${win.maxLiftTime.toFixed(2)}s`,
        });
    }
}
