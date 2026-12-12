import { bodyVolumes, volumeDistance } from './body.js';
import { BALL_RADIUS, PLATE_RADIUS, plateCenters } from './equipment.js';
import { m3MulVec, v3Add, v3Dist, v3Lerp, type Vec3 } from './math.js';
import type { Frame } from './solver.js';
import { PALM, supportContact, type Surface } from './support.js';

export type EquipmentIssue = {
  code: 'equipment-penetration' | 'equipment-collision' | 'grip-miss';
  time: number; distanceCm: number; message: string;
};

// report the worst occurrence of each problem, even if a hold lasts for seconds.
export function checkEquipment(surface: Surface | null) {
  const issues = new Map<EquipmentIssue['code'], EquipmentIssue>();
  return {
    issues,
    inspect({ props, fk, time }: Frame, body: ReturnType<typeof bodyVolumes>) {
      if (!props) return;
      function note(code: EquipmentIssue['code'], d: number, what: string) {
        const distanceCm = Number((d * 100).toFixed(1));
        if ((issues.get(code)?.distanceCm ?? 0) >= distanceCm) return;
        issues.set(code, { code, time: Number(time.toFixed(3)), distanceCm,
          message: `${what} by ${distanceCm} cm at t=${time.toFixed(2)}s` });
      }
      for (const prop of props) {
        const { kind, center } = prop;
        function probe(p: Vec3, radius: number, down = radius) {
          if (down - p[1] > 0.005) note('equipment-penetration', down - p[1], `${kind} crosses the floor`);
          if (surface?.kind === 'wall') {
            const { gap, outside } = supportContact(surface, p);
            if (outside <= radius && radius - gap > 0.018) note('equipment-penetration', radius - gap, `${kind} crosses the wall`);
          }
          for (const volume of body) {
            const depth = radius - volumeDistance(p, volume).dist;
            if (depth > 0.022) note('equipment-collision', depth, `${kind} intersects ${volume.id}`);
          }
        }
        if (kind === 'band') {
          const [a, b] = prop.ends;
          for (let i = 0; i <= 16; i++) probe(v3Lerp(a, b, i / 16), 0.012);
        } else if (kind === 'dumbbell') {
          // project the axis and rim of each plate onto world height.
          const y = Math.abs(prop.rotation[3]);
          const down = 0.029 * y + PLATE_RADIUS * Math.sqrt(Math.max(0, 1 - y * y));
          for (const p of plateCenters(prop)) probe(p, 0.045, down);
          probe(center, 0.013);
        } else if (kind === 'mouse') {
          const r = prop.rotation;
          probe(center, 0.027, Math.hypot(0.036 * r[3], 0.020 * r[4], 0.061 * r[5]));
        } else {
          probe(center, BALL_RADIUS);
          if (prop.heldBy === 'hands') {
            const hand = v3Add(fk.worldPos.handL, m3MulVec(fk.worldRot.handL, PALM));
            const gap = v3Dist(hand, center) - BALL_RADIUS;
            if (Math.abs(gap) > 0.025) note('grip-miss', Math.abs(gap), gap > 0 ? 'Palms miss the ball' : 'Palms enter the ball');
          }
        }
      }
      if (props.length === 2 && props[0].kind === 'dumbbell' && props[1].kind === 'dumbbell') {
        for (const a of plateCenters(props[0])) for (const b of plateCenters(props[1])) {
          const overlap = 0.09 - v3Dist(a, b);
          if (overlap > 0.02) note('equipment-collision', overlap, 'Dumbbell plates overlap');
        }
      }
    },
  };
}
