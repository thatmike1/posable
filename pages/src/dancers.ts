import type { Camera, Frame, PaletteOverrides, Side, SolvedMove } from '../../dist/esm/index.js';
import { poseArms, sides, sign, target, type Pose, type Rig } from './choreography.js';
import { costume, prepare } from './stage.js';

export type Company = Rig & Pick<typeof Posable, 'createCamera' | 'roundLook'>;
export type Grip = {
  x: number; y: number; scale: number; direction: number;
  horizontal: number; vertical: number; perspective: number;
};

const mint = { ...costume, torso: '#3ac8ae', pelvis: '#254355', accentNear: '#37758e',
  accentNearLower: '#58a7bb', accentFar: '#214867', accentFarLower: '#315f7d' };
const lilac = { ...costume, torso: '#ad89ff', pelvis: '#5d244b', accentNear: '#db4776',
  accentNearLower: '#ff7395', accentFar: '#a03265', accentFarLower: '#c6446d' };

// put each actor on a fixed patch of the floor. a change of reach must not
// reframe the camera or move the screen-space target under the pointer.
const size = 420;
function view(engine: Company, azimDeg: number) {
  return engine.createCamera({
    width: size, height: size, view: 'front', angles: { azimDeg, elevDeg: 0 },
    bounds: { min: [-.88, 0, -.16], max: [.88, 2.01, .20], center: [0, 1, .02] },
  });
}

export function dancers(canvas: HTMLCanvasElement, engine: Company, song: SolvedMove) {
  let angle: number, centre: Camera, left: Camera, right: Camera;
  const grips = {} as Record<Side, Grip>;

  function actor(ctx: CanvasRenderingContext2D, camera: Camera, x: number, floor: number,
                 height: number, palette: PaletteOverrides, disc: string, frame: Frame, pose: Pose) {
    const k = height / size, origin = camera.project([0, 0, 0]);
    const dx = x - origin.x * k, dy = floor - origin.y * k;
    ctx.save();
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.ellipse(x, floor, height * .255, height * .055, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.translate(dx, dy);
    ctx.scale(k, k);
    const fk = poseArms(engine, frame, pose);
    engine.roundLook.render(ctx, {
      camera, fk, frame: { ...frame, fk }, move: song.move, width: size, height: size, dpr: 1,
      focus: frame.focus, seated: false, planted: frame.planted, palette, face: null,
    });
    ctx.restore();

    if (camera === centre) {
      for (const side of sides) {
        const point = camera.project(target(frame, side, pose[side]));
        const perspective = camera.forward[0] / point.depth;
        const horizontal = camera.right[0] - (point.x - size / 2) * perspective / point.scale;
        grips[side] = {
          x: dx + point.x * k, y: dy + point.y * k, scale: point.scale * k,
          horizontal, vertical: (point.y - size / 2) * perspective / point.scale,
          direction: horizontal < 0 ? -1 : 1, perspective,
        };
      }
    }
  }

  return function paint(time: number, hands: (delay: number) => Pose, turn: number) {
    if (angle !== turn) {
      angle = turn;
      centre = view(engine, angle);
      left = view(engine, angle - 18);
      right = view(engine, angle + 18);
    }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const c = prepare(canvas, w, h);
    c.save();
    c.scale(canvas.width / w, canvas.height / h);
    const middle = Math.min(h, w * .85);
    const small = Math.min(h * .71, w * .4);
    const gap = Math.min(w * .323, h * .56);
    const back = h * .88 - (middle - small) * .46;
    const poseAt = (lag: number) => song.sampleAt(Math.max(0, time - lag) % song.duration);
    actor(c, left, w / 2 - gap, back, small, mint, '#a0ebd8', poseAt(.105), hands(.105));
    actor(c, right, w / 2 + gap, back, small, lilac, '#cfbaff', poseAt(.21), hands(.21));
    actor(c, centre, w / 2, h * .88, middle, costume, '#ffb9ca', poseAt(0), hands(0));
    c.restore();
    return grips;
  };
}

export function offset(side: Side, grip: Grip, dx: number, dy: number): [number, number] {
  // intersect the pointer ray with the hand's fixed world-Z plane. from
  // behind, dragging right decreases world X. limit gain near edge-on.
  const x = dx / grip.scale, y = dy / grip.scale;
  const divisor = grip.direction * (grip.horizontal - x * grip.perspective);
  const across = grip.direction * x / Math.max(.25, divisor);
  return [sign(side) * across, -y - across * (grip.vertical + y * grip.perspective)];
}
