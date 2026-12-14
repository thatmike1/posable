import type { Side } from '../../dist/esm/index.js';
import { blend, constrain, dance, poses, sides, sign, step, type Hand, type Pose } from './choreography.js';
import { dancers, offset, type Company, type Grip } from './dancers.js';
import { clock, motionPreference, turnControl } from './stage.js';
import styles from './dance.css';

type Drag = { id: number; x: number; y: number; from: Hand; grip: Grip; moved: boolean };
const span = .22;

function handle(side: Side) {
  const name = side === 'R' ? 'left' : 'right';
  return `<button type="button" class="hand" data-side="${side}" aria-label="Move the hand on your ${name}"
    aria-describedby="help" title="Drag, tap or use the arrow keys"></button>`;
}

const markup = `
<div class="crew" role="group" aria-label="Pose the middle dancer">
  <p id="help" class="sr">Drag a hand or use the arrow keys. Press Enter to try another position. Home resets this hand.</p>
  <div class="scene">
    <canvas tabindex="0" role="slider" aria-label="Turn the dancers with the arrow keys"
      aria-valuemin="-180" aria-valuemax="180" aria-valuenow="0"></canvas>
    ${sides.map(handle).join('')}
  </div>
  <div class="buttons">
    <button type="button" class="play" aria-label="Dance">
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path class="start" d="M4 3q0-2 2-1l12 7q1.6 1 0 2L6 18q-2 1-2-1Z"/>
        <path class="pause" d="M4 2h4v16H4zm8 0h4v16h-4z"/>
      </svg><span aria-hidden="true"><b class="start">Dance</b><b class="pause">Pause</b></span>
    </button>
    <button type="button" class="shuffle">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <g transform="rotate(-12 12 12)"><rect x="3" y="3" width="18" height="18" rx="4"/>
          <path stroke-width="3" d="M8 8h.1m3.9 4h.1m3.9 4h.1"/>
        </g>
      </svg>Shuffle
    </button>
    <button type="button" class="reset" aria-label="Reset dance" title="Reset dance">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2.4 7M4 4v7h7"/></svg>
    </button>
  </div>
  <span class="sr" role="status"></span>
</div>`;

// the portfolio and the standalone page mount the same stage. use a shadow
// root so host styles cannot resize the targets independently of the canvas.
export function mountDance(host: HTMLElement, engine: Company) {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + styles + '</style>' + markup;
  const controller = new AbortController();
  const { signal } = controller;
  const reduced = motionPreference();
  const crew = root.querySelector<HTMLElement>('.crew')!;
  const play = root.querySelector<HTMLButtonElement>('.play')!;
  const status = root.querySelector<HTMLElement>('[role=status]')!;
  const hands = Array.from(root.querySelectorAll<HTMLButtonElement>('.hand'));
  const canvas = root.querySelector('canvas')!;
  const song = engine.solveMove(engine.normalizeMove(step));
  const paint = dancers(canvas, engine, song);
  let pose = poses[0], start = 0, time = 0, playing = false;
  let previous: Pose | undefined, age = 0, lastPreset = 0;
  let grips: Record<Side, Grip> | undefined;
  let drag: Drag | undefined;
  let angle = 0;
  const rotate = turnControl(canvas, value => {
    angle = value;
    draw();
  });

  function now(delay = 0) {
    const next = dance(pose, Math.max(0, time - start - delay) / song.duration);
    return previous ? blend(previous, next, 1 - (1 - age / span) ** 3) : next;
  }
  function draw() {
    grips = paint(time, now, angle);
    if (!grips || playing) return;
    for (const [i, side] of sides.entries()) {
      const { x, y } = grips[side];
      hands[i].setAttribute('aria-label', 'Move the hand on your ' + handName(side));
      hands[i].style.transform = `translate(${x}px, ${y}px)`;
    }
  }
  const run = clock(canvas, dt => {
    if (playing) time += dt;
    if (previous && (age += dt) >= span) previous = undefined;
    draw();
    if (!playing && !previous) run(false);
  }, signal);
  function setPlaying(next: boolean) {
    playing = next;
    crew.classList.toggle('playing', playing);
    play.setAttribute('aria-label', playing ? 'Pause' : 'Dance');
    for (const button of hands) button.disabled = playing;
    draw();
    run(playing || !!previous);
  }
  function change(next: Pose, ease = false) {
    previous = ease && !reduced.matches ? now() : undefined;
    pose = next;
    start = time;
    age = 0;
    draw();
    run(playing || !!previous);
  }
  function handName(side: Side) {
    const left = grips && grips.R.x > grips.L.x ? 'L' : 'R';
    return side === left ? 'left' : 'right';
  }
  function announce(side: Side) {
    const [out, up] = pose[side];
    status.textContent = (handName(side) === 'left' ? 'Left' : 'Right') + ' hand, ' + Math.round(out * 100) +
      ' cm out, ' + Math.round(Math.abs(up) * 100) + (up < 0 ? ' cm down' : ' cm up');
  }
  function changeHand(side: Side, hand: Hand, ease: boolean) {
    change({ ...now(), [side]: hand }, ease);
    if (!drag) announce(side);
  }
  for (const [i, side] of sides.entries()) {
    const button = hands[i];
    let ignoreClick = false;
    button.onpointerdown = e => {
      if (!grips || !e.isPrimary || e.button !== 0 || playing || drag) return;
      ignoreClick = false;
      button.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: now()[side], grip: grips[side], moved: false };
    };
    button.onpointermove = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 3) return;
      drag.moved = true;
      const [x, y] = offset(side, drag.grip, dx, dy);
      changeHand(side, constrain(drag.from[0] + x, drag.from[1] + y), false);
    };
    button.onlostpointercapture = e => {
      if (drag?.id !== e.pointerId) return;
      ignoreClick = drag.moved;
      if (drag.moved) announce(side);
      drag = undefined;
    };
    button.onclick = e => {
      if (e.detail && ignoreClick) { ignoreClick = false; return; }
      const [x, y] = pose[side];
      const index = poses.findIndex(p => Math.hypot(p[side][0] - x, p[side][1] - y) < .05);
      changeHand(side, poses[(index + 1) % poses.length][side], true);
    };
    button.onkeydown = e => {
      if (e.key === 'Home') {
        e.preventDefault();
        changeHand(side, poses[0][side], true);
        return;
      }
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
      const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
      if (!dx && !dy) return;
      e.preventDefault();
      const [out, up] = now()[side], step = e.shiftKey ? .1 : .04;
      changeHand(side, constrain(out + dx * sign(side) * (grips?.[side].direction ?? 1) * step, up + dy * step), false);
    };
  }
  play.onclick = () => { if (!drag) setPlaying(!playing); };
  root.querySelector<HTMLButtonElement>('.shuffle')!.onclick = () => {
    if (drag) return;
    lastPreset = (lastPreset + 1 + Math.floor(Math.random() * (poses.length - 1))) % poses.length;
    change(poses[lastPreset], true);
    status.textContent = 'New pose';
  };
  root.querySelector<HTMLButtonElement>('.reset')!.onclick = () => {
    if (drag) return;
    setPlaying(false);
    time = start = lastPreset = 0;
    rotate(0);
    change(poses[0]);
    status.textContent = 'Dance reset';
  };
  reduced.addEventListener('change', () => {
    if (reduced.matches) { previous = undefined; setPlaying(false); }
  }, { signal });
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  draw();
  return () => {
    controller.abort();
    resize.disconnect();
    root.replaceChildren();
  };
}
