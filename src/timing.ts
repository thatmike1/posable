import type { PoseTime } from './timeline.js';

type Hold = readonly [from: number, target: number, to: number];
type Rep = readonly [from: number, to: number];
type OneOrMore<T> = T | readonly T[];

export type Playback = {
  side?: number;
  ready?: boolean;
  reducedMotion?: boolean;
} & (
  | { hold: OneOrMore<Hold>; rep?: never; loop?: never }
  | { rep: OneOrMore<Rep>; hold?: never; loop?: never; repSecs?: number; repsPerLoop?: number }
  | { loop?: boolean; hold?: never; rep?: never; start?: OneOrMore<number>; reverse?: OneOrMore<boolean> }
);

function wrap(t: number, duration: number) {
  return ((t % duration) + duration) % duration;
}

// elapsed is always measured from the beginning of the interval. no frame history is needed.
export function makeClock(poses: PoseTime[], duration: number, definingPose: number, loop: boolean) {
  const at = (index: number) => {
    if (!Number.isInteger(index) || index < 0 || index > poses.length) {
      throw new RangeError(`Pose index ${index} is outside 0..${poses.length}`);
    }
    return index === poses.length ? duration : poses[index].time;
  };

  function range(value: OneOrMore<Hold | Rep>, side: number, count: number) {
    const row = Array.isArray(value[0]) ? value[side] ?? value[0] : value;
    if (!Array.isArray(row) || row.length !== count) throw new RangeError(`Expected ${count} pose indices`);
    for (let i = 0; i < row.length; i++) {
      at(row[i]);
      if (i && row[i] <= row[i - 1]) throw new RangeError('Pose indices must increase');
    }
    return row;
  }

  return function timeAt(mode: Playback, elapsed: number, length = duration): number {
    if (!Number.isFinite(elapsed) || !Number.isFinite(length) || length < 0) {
      throw new RangeError('Expected finite elapsed seconds and a non-negative interval length');
    }
    if (Number(mode.hold !== undefined) + Number(mode.rep !== undefined) + Number(mode.loop !== undefined) > 1) {
      throw new TypeError('Choose hold, rep or loop');
    }
    const side = mode.ready ? 0 : mode.side ?? 0;
    if (!Number.isInteger(side) || side < 0) throw new RangeError('side must be a non-negative integer');
    const t = Math.max(0, elapsed);
    const preview = (from: number) => mode.reducedMotion ? at(definingPose) : wrap(from + t, duration);

    if (mode.hold) {
      const [a, b, c] = range(mode.hold, side, 3);
      if (mode.ready) return preview(at(a));
      if (mode.reducedMotion) return at(b);
      const enter = at(b) - at(a);
      const leave = at(c) - poses[b].holdEnd;
      // shorten both transitions equally in a short interval. at least 20% is spent still.
      if (length === 0 || t >= length) return at(c);
      const scale = Math.min(1, length * 0.8 / (enter + leave));
      if (t < enter * scale) return at(a) + t / scale;
      const out = length - leave * scale;
      return t <= out ? at(b) : poses[b].holdEnd + (t - out) / scale;
    }
    if (mode.rep) {
      const [a, c] = range(mode.rep, side, 2);
      if (mode.ready) return preview(at(a));
      if (mode.reducedMotion) return at(definingPose);
      const span = at(c) - at(a);
      const reps = mode.repsPerLoop ?? 1;
      const period = mode.repSecs === undefined ? span : mode.repSecs * reps;
      if (!(span > 0) || !Number.isFinite(period) || period <= 0 || !Number.isInteger(reps) || reps < 1) {
        throw new RangeError('Expected positive repSecs, a positive integer repsPerLoop and a non-empty rep');
      }
      return at(a) + ((t / period) % 1) * span;
    }
    const reverse = typeof mode.reverse === 'boolean' ? mode.reverse : mode.reverse?.[side];
    const start = typeof mode.start === 'number' ? mode.start : mode.start?.[side];
    const repeat = mode.loop ?? loop;
    const from = at(start ?? (!repeat && reverse ? poses.length : 0));
    if (mode.ready) return preview(from);
    if (mode.reducedMotion) return at(definingPose);
    const time = from + (reverse ? -t : t);
    return repeat ? wrap(time, duration) : Math.max(0, Math.min(time, duration));
  };
}
