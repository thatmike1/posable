// equipment follows the settled wrists, including the final contact and
// collision corrections. lifting a weight never moves a joint by itself.
import type { FK, Side } from './figure.js';
import { framePosition } from './flight.js';
import {
  m3FromEulerYZX, m3FromQuat, m3Identity, m3Mul, m3MulVec, m3RotX, m3Swing,
  quatFromM3, quatSlerp, v3Add, v3Dist, v3Lerp, v3Sub, type Mat3, type Vec3,
} from './math.js';
import type { NormalizedWaypoint } from './move.js';
import type { Frame } from './solver.js';
import { PALM } from './support.js';

export const EQUIPMENT = ['dumbbell', 'dumbbells', 'band', 'ball', 'mouse'] as const;
export type Equipment = typeof EQUIPMENT[number];
type Hand = `hand${Side}`;
export type Grip = Hand | 'hands';
type Solid = {
  kind: 'dumbbell' | 'ball' | 'mouse'; center: Vec3; rotation: Mat3; heldBy?: Grip;
};
export type Prop = Solid | { kind: 'band'; center: Vec3; ends: [Vec3, Vec3] };
type Key = Pick<NormalizedWaypoint, 'prop' | 'propRot'> & { time: number };

const HANDLE: Vec3 = [0, -0.076, -0.027];
export const BALL_RADIUS = 0.105;
export const PLATE_RADIUS = 0.055;
export const PLATE_OFFSET = 0.09;

export function equip(
  gear: Equipment, pose: NormalizedWaypoint, where: string, errors: string[],
) {
  const pair = gear === 'dumbbells' || gear === 'band';
  if (pair && pose.prop !== undefined) errors.push(`${where}.prop: ${gear} uses both hands`);
  if (pose.prop === 'hands' && gear !== 'ball') errors.push(`${where}.prop: use hands only for a ball`);
  if (pose.propRot && !Array.isArray(pose.prop)) errors.push(`${where}.propRot requires world coordinates in prop`);
  if (pair || (pose.prop === 'hands' && gear !== 'ball')) delete pose.prop;
  if (!pair) pose.prop ??= gear === 'ball' ? 'hands' : 'handR';
  for (const side of ['L', 'R'] as const) {
    if (!pair && pose.prop !== 'hands' && pose.prop !== `hand${side}`) continue;
    if (gear === 'dumbbell' || pair) {
      // a little more room inside the fist for the handle.
      (pose.fingers ??= {})[side] ??= [70, 84, 51];
    }
  }
}

function at(fk: FK, hand: Hand, offset: Vec3) {
  return v3Add(fk.worldPos[hand], m3MulVec(fk.worldRot[hand], offset));
}

function held(kind: Solid['kind'], fk: FK, hand: Grip): Solid {
  if (hand === 'hands') {
    const l = at(fk, 'handL', PALM), r = at(fk, 'handR', PALM);
    const rotation = v3Dist(l, r) > 1e-6 ? m3Swing([1, 0, 0], v3Sub(l, r)) : m3Identity();
    return { kind, heldBy: hand, center: v3Lerp(l, r, 0.5), rotation };
  }
  const offset: Vec3 = kind === 'dumbbell' ? HANDLE :
    kind === 'ball' ? [0, PALM[1], PALM[2] - BALL_RADIUS] : [0, -0.062, -0.039];
  const basis = fk.worldRot[hand];
  return {
    kind, heldBy: hand, center: at(fk, hand, offset),
    rotation: kind === 'mouse' ? m3Mul(basis, m3RotX(-Math.PI / 2)) : basis,
  };
}

export function equipmentPath(
  gear: Equipment, keys: Key[], times: number[], frames: Frame[],
): (fk: FK, t: number) => Prop[] {
  if (gear === 'dumbbells') return fk => [held('dumbbell', fk, 'handL'), held('dumbbell', fk, 'handR')];
  if (gear === 'band') return fk => {
    const a = at(fk, 'handL', HANDLE), b = at(fk, 'handR', HANDLE);
    return [{ kind: 'band', center: v3Lerp(a, b, 0.5), ends: [a, b] }];
  };

  const clock = keys.map(k => k.time);
  const anchors = keys.map(({ prop, propRot, time }): Solid => {
    if (Array.isArray(prop)) {
      return { kind: gear, center: prop, rotation: propRot ? m3FromEulerYZX(...propRot) : m3Identity() };
    }
    const index = Math.round(framePosition(times, time));
    return held(gear, frames[index].fk, prop ?? (gear === 'ball' ? 'hands' : 'handR'));
  });

  return (fk, t) => {
    const slot = clock.length === 1 ? 0 : framePosition(clock, t);
    const i = Math.floor(slot), u = slot - i;
    const a = anchors[i], b = anchors[i + 1];
    if (!b || !u) return [a];
    if (a.heldBy && a.heldBy === b.heldBy) return [held(gear, fk, a.heldBy)];
    const center = v3Lerp(a.center, b.center, u);
    // a release to a world position follows a gravity arc between the
    // authored times. world-to-world spans allow a slide or a stationary rest.
    if (a.heldBy && !b.heldBy) center[1] += 0.5 * 9.81 * (t - clock[i]) * (clock[i + 1] - t);
    const rotation = m3FromQuat(quatSlerp(quatFromM3(a.rotation), quatFromM3(b.rotation), u));
    return [{ kind: gear, center, rotation }];
  };
}

export function plateCenters(prop: Solid): [Vec3, Vec3] {
  const dx = m3MulVec(prop.rotation, [PLATE_OFFSET, 0, 0]);
  return [v3Sub(prop.center, dx), v3Add(prop.center, dx)];
}

// fit the whole object. two end points suffice for a straight band.
export function propBounds(props: Prop[], include: (center: Vec3, radius: number) => void) {
  for (const p of props) {
    if (p.kind === 'band') {
      for (const end of p.ends) include(end, 0.016);
    } else if (p.kind === 'dumbbell') {
      for (const center of plateCenters(p)) include(center, 0.065);
    } else include(p.center, p.kind === 'ball' ? BALL_RADIUS : 0.076);
  }
}
