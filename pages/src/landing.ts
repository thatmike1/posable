import type { MoveCatalog, Player, SolvedMove } from '../../dist/esm/index.js';
import { clock, costume, motionPreference, prepare, turnControl } from './stage.js';

declare const LIBRARY_SIZE: number;
declare const SAMPLER: { prefix: string; json: string; suffix: string };
type Exercise = MoveCatalog['moves'][number];
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
declare function bindDownloads(player: Player, selection: () => {
  raw: Exercise; filename: string; settings: Record<string, string>;
}): void;
const lessMotion = motionPreference();
const canvas = $<HTMLCanvasElement>('figure'), layer = document.createElement('canvas');
const toggle = $<HTMLButtonElement>('toggle'), scrub = $<HTMLInputElement>('scrub');
const preview = document.querySelector('posable-player')!;
const customize = document.querySelector<HTMLAnchorElement>('nav a[href="customize.html"]')!;
const picker = $<HTMLSelectElement>('example-move');
const speed = $<HTMLSelectElement>('speed'), look = $<HTMLSelectElement>('look'), palette = $<HTMLSelectElement>('palette');
for (const item of Posable.listLooks()) look.add(new Option(item.name, item.id));
look.value = Posable.DEFAULT_LOOK;
for (const item of Posable.listPalettes()) palette.add(new Option(item.id[0].toUpperCase() + item.id.slice(1), item.id));
const variants: Record<string, [string, string]> = {
  'high-knee-march': ['High knees', '#fce0e5'],
  'reverse-warrior-gentle': ['Warrior', '#e3dcfc'],
  'seated-press': ['Seated press', '#ffedba'],
  'bird-dog': ['Bird dog', '#d2ede6'],
  'skater-step-no-hop': ['Skater step', '#ffdeca'],
  'dance-dab': ['The dab', '#eee0f1'],
};
const { prefix, json, suffix } = SAMPLER;
const { moves, attribution } = JSON.parse(json) as MoveCatalog;

// file URLs cannot reliably download a sibling .js file. capture the same source
// as the move library and use a page-owned blob for the lifetime of the link.
const script = $<HTMLScriptElement & { posableSource: string }>('script');
const sample = new Blob([prefix, 'JSON.parse(', JSON.stringify(json), ')', suffix, script.posableSource],
  { type: 'text/javascript' });
$<HTMLAnchorElement>('save').href = URL.createObjectURL(sample);

const cache = new Map<Exercise, SolvedMove>();
function solve(raw: Exercise) {
  if (!cache.has(raw)) cache.set(raw, Posable.solveMove(Posable.normalizeMove(raw)));
  return cache.get(raw)!;
}
function still(solved: SolvedMove) {
  return solved.poseTimes[solved.move.definingPose]?.time ?? 0;
}

let index = 0, current = solve(moves[0]), time = still(current), angle = 0;
let playing = !lessMotion.matches;
const run = clock(canvas, delta => {
  time = (time + delta * Number(speed.value)) % current.duration;
  draw();
});
function playback(play: boolean) {
  playing = play;
  run(play);
  const label = play ? 'Pause' : 'Play';
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
  toggle.querySelector('use')!.setAttribute('href', play ? '#pause' : '#play');
}
const shadowless = { ...costume, shadow: 'transparent', mat: 'transparent' };

// expose two earlier samples of the same movement in flat inks. keep the full-colour
// sample at the front. all three use the same scale and the same camera angle.
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const ctx = prepare(canvas, w, h);
  const wide = current.move.view === 'floor' || current.move.id === 'reverse-warrior-gentle';
  const first = index === 0;
  const width = Math.floor(w * (wide ? .70 : first ? .48 : .55));
  const gap = Math.min(current.duration * .17, .36);
  const frames = wide ? [.35, .50, .65] : first ? [.24, .45, .66] : [.275, .50, .725];
  const colours = ['#e1d6fa', '#f8a6bb'];
  for (let i = 0; i < 3; i++) {
    const ink = prepare(layer, width, h);
    const t = (time + current.duration - (2 - i) * gap) % current.duration;
    Posable.renderFrameToCanvas(layer, current, {
      time: t, width, height: h, azimuthOffsetDeg: angle, palette: i < 2 ? shadowless : costume,
    });
    if (i < 2) {
      ink.globalCompositeOperation = 'source-in';
      ink.fillStyle = colours[i];
      ink.fillRect(0, 0, layer.width, layer.height);
      ink.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(layer, Math.round(canvas.width * frames[i] - layer.width / 2), 0);
  }
  scrub.valueAsNumber = Math.round(1000 * time / current.duration);
  scrub.style.setProperty('--at', scrub.valueAsNumber / 10 + '%');
  scrub.setAttribute('aria-valuetext', time.toFixed(1) + ' of ' + current.duration.toFixed(1) + ' seconds');
}

const settings = () => ({ turn: String(angle), look: look.value, palette: palette.value, speed: speed.value });
function example() {
  const move = moves[index];
  if (preview.move !== current) preview.move = current;
  const query = new URLSearchParams({ move: move.category + '/' + move.id });
  let attrs = '';
  for (const [key, value] of Object.entries(settings())) {
    if (!value || (key === 'turn' && !angle) || (key === 'speed' && value === '1') ||
        (key === 'look' && value === Posable.DEFAULT_LOOK)) {
      preview.removeAttribute(key);
      continue;
    }
    preview.setAttribute(key, value);
    query.set(key, value);
    attrs += ' ' + key + '="' + value + '"';
  }
  $('snippet').textContent = '<script src="posable-sampler.js"></script>\n' +
    '<posable-player move="' + move.id + '"' + attrs + '></posable-player>';
  for (const id of ['open', 'browse']) $<HTMLAnchorElement>(id).href = 'demo.html?' + query;
  customize.href = 'customize.html?' + query;
}

look.onchange = palette.onchange = speed.onchange = example;

const rotate = turnControl(canvas, (value, dragging) => {
  angle = value;
  $('hint').classList.toggle('away', angle !== 0 || index !== 0);
  if (!dragging) example();
  draw();
}, example);

function select(i: number) {
  const change = i !== index;
  index = i;
  const raw = moves[i];
  current = solve(raw);
  time = still(current);
  picker.value = raw.id;
  $('current').textContent = variants[raw.id][0];
  tiles.forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)));
  rotate(0);
  if (change && !lessMotion.matches) {
    canvas.animate([{ opacity: .52 }, { opacity: 1 }], { duration: 190, easing: 'ease-out' });
  }
}
$('count').textContent = String(LIBRARY_SIZE);
const tiles = moves.map((raw, i) => {
  const [name, tint] = variants[raw.id];
  const button = document.createElement('button');
  button.type = 'button';
  button.style.setProperty('--tint', tint);
  button.innerHTML = '<canvas aria-hidden="true"></canvas>' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="currentColor" stroke="none"/>' +
    '<path d="m6.8 12.2 3.5 3.3 6.8-7" stroke="white" stroke-width="2.5"/></svg>';
  button.append(name);
  button.onclick = () => select(i);
  $('reel').append(button);
  picker.add(new Option(name, raw.id));
  return button;
});
function thumbnails() {
  tiles.forEach((button, i) => {
    const thumb = button.querySelector('canvas')!;
    const solved = solve(moves[i]);
    if (thumb.clientWidth && thumb.clientHeight) {
      prepare(thumb, thumb.clientWidth, thumb.clientHeight);
      Posable.renderFrameToCanvas(thumb, solved, {
        width: thumb.clientWidth, height: thumb.clientHeight, palette: costume, time: still(solved),
      });
    }
  });
}
$('angle').onclick = () => rotate(angle + 90);
let manual = false;
toggle.onclick = () => {
  manual = true;
  playback(!playing);
  preview.player!.setTime(time);
  if (playing) preview.player!.play();
  else preview.player!.pause();
};
scrub.oninput = () => {
  manual = true;
  playback(false);
  time = current.duration * scrub.valueAsNumber / 1000;
  preview.player!.pause();
  preview.player!.setTime(time);
  draw();
};
picker.onchange = () => select(picker.selectedIndex);

bindDownloads(preview.player!, () => {
  const move = moves[index];
  const raw = move.source === 'desk-break' ? { ...move, attribution } : move;
  return { raw, filename: move.id, settings: settings() };
});

lessMotion.addEventListener('change', () => {
  if (lessMotion.matches || !manual) playback(!lessMotion.matches);
});
select(0);
thumbnails();
playback(playing);
// resize observers deliver an initial size too. the opening frame is already painted.
function watchSize(element: Element, render: () => void) {
  let width = element.clientWidth, height = element.clientHeight;
  new ResizeObserver(() => {
    if (width === element.clientWidth && height === element.clientHeight) return;
    width = element.clientWidth;
    height = element.clientHeight;
    render();
  }).observe(element);
}
watchSize(canvas, draw);
watchSize(tiles[0], thumbnails);
