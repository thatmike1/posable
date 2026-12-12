import { BAKE_FPS, checkSolvedMove, normalizeMove, solveMove, type Move, type Frame, type LookInput } from 'posable';
import { registerLook, roundLook, type PaletteOverrides } from 'posable/looks';

const move: Move = {
  id: 'reach',
  view: 'front',
  camera: { azimDeg: -40, elevDeg: 18 },
  contacts: ['footL', 'footR'],
  poses: [{}, { arm: [-90, 0, 0], hold: 1 }],
};
const solved = solveMove(normalizeMove(move), { fps: BAKE_FPS });
const sample: Frame = solved.sampleAt(0.5);
const palette: PaletteOverrides = { base: 'sandstone', head: '#cabbbe' };
registerLook({ id: 'custom', render(ctx, state) { roundLook.render(ctx, { ...state, palette }); } });
const element = document.createElement('posable-player');
element.move = move;
element.player?.setMove(window.POSABLE_MOVES.moves[0]);
const credit = window.POSABLE_MOVES.attribution;
const saved: Move = credit ? { ...move, attribution: credit } : move;
saved.attribution?.notice.includes('Copyright');
const local: import('posable').MoveCatalog = {
  categories: [{ id: 'my-moves', name: 'My moves' }],
  moves: [{ ...move, category: 'my-moves', id: 'reach', name: 'Reach' }],
};
window.POSABLE_MOVES = local;
// @ts-expect-error a selection with no Desk Break moves has no catalog notice
window.POSABLE_MOVES.attribution.notice.includes('Copyright');
const player = Posable.mountPlayer(document.body, { move, view: 'auto', palette });
player.setTime(sample.time);
const check = checkSolvedMove(solved);
for (const issue of check.errors) if (issue.code === 'joint-limit') console.log(issue.axis);
Posable.registerFace('test', (ctx, { onFace }) => {
  const { x, y } = onFace(0, 0);
  ctx.lineTo(x, y);
});

// @ts-expect-error a contact is a supported part, with case-sensitive sides
move.contacts = ['footl'];
// @ts-expect-error angles are triples
const wrongAngle: Move = { poses: [{ spine: [90] }] };
// @ts-expect-error a move must contain a pose
const empty: Move = { poses: [] };
// @ts-expect-error the raw move has not been normalized
solveMove(move);
// @ts-expect-error view names are checked
player.setView('quarter');

let look = Posable.blockyLook;
look = Posable.roundLook;
element.look = look;
const current: LookInput = element.look;
const picture: HTMLCanvasElement = player.getCanvas();
const upstream: import('posable').DeskBreakMove = {
  id: 'mouse', amount_en: 'Once', keys: [{ prop: 'handR' }, { prop: [-0.3, 0, 0.5] }],
};
player.setMove(upstream);
// @ts-expect-error elbow translations would detach the forearm
const detached: Move = { poses: [{ 'elbowL.pos': [0, -0.25, 0] }] };

solved.timeAt({ hold: [[0, 1, 2]], side: 0 }, 1, 5);
solved.timeAt({ rep: [0, 2], repSecs: 2 }, 0.5);
solved.timeAt({ loop: true, reverse: [false, true] }, 2);
// @ts-expect-error a timer cannot be both a hold and a rep
solved.timeAt({ hold: [0, 1, 2], rep: [0, 2] }, 1);

const smallCircle: Move = { poses: [{
  transition: 1.5, via: [{ armL: [-45, 0, 10] }, { armL: [-60, 0, 20] }],
}] };
// @ts-expect-error a waypoint has no outgoing transition of its own
smallCircle.poses[0].via = [{ transition: 0.4 }];

const gesture: Move = { poses: [
  { fingers: { all: 'fist', index: 'open', thumb: 0.5 } },
  { fingersL: { ring: [20, 40, 10] } },
] };
const hand = solveMove(normalizeMove(gesture)).frames[0];
Posable.handGeometry(hand.fk, 'L', hand.fingers?.L);
// @ts-expect-error each finger has three bends
gesture.poses[0].fingersR = { little: [50, 20] };
// @ts-expect-error the thumb follows a single opposition path
gesture.poses[0].fingersL = { thumb: 'hook' };

const pull: Move = { equipment: 'band', poses: [{ arm: [-90, 0, 0] }, { arm: [-90, 0, 60] }] };
const prop = solveMove(normalizeMove(pull)).sampleAt(0.33).props?.[0];
if (prop?.kind === 'band') {
  const grip: import('posable').Vec3 = prop.ends[0];
  console.log(grip);
}
// @ts-expect-error the equipment must be supported by both looks
pull.equipment = 'unknown';

// @ts-expect-error a single object attaches to a hand or both palms
const misspelledGrip: Move = { equipment: 'ball', poses: [{ prop: 'handr' }] };
