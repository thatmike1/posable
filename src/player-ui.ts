import type { Palette } from './looks/index.js';
import type { Frame, SolvedMove } from './solver.js';

// the checker needs waypoint names, but a generated number is no help
// during playback. show the closest cue, counting a hold up to its end.
function caption(solved: SolvedMove, sample: Frame) {
  const pose = solved.poseTimes[sample.poseIndex];
  if (!pose?.via?.some(p => p.autoLabel)) return sample.label;
  const next = solved.poseTimes[pose.index + 1];
  let label = pose.label, distance = sample.time - pose.holdEnd;
  for (const point of pose.via) {
    if (point.autoLabel) continue;
    const d = Math.abs(sample.time - point.time);
    if (d <= distance) { label = point.label; distance = d; }
  }
  return (next?.time ?? solved.duration) - sample.time <= distance
    ? (next ?? solved.poseTimes[0]).label : label;
}

// keep the selectors scoped so an embed leaves its host page alone.
const styles = `
:where(posable-player){display:block}
.fp-root{position:relative;width:100%;font:500 13px/1.35 system-ui,sans-serif;color:#352b33;user-select:none;container-type:inline-size}
.fp-root *{box-sizing:border-box}
.fp-stage{position:relative;width:100%;aspect-ratio:4/3;overflow:hidden;border-radius:12px;background:#f4f3ef}
.fp-canvas{display:block;width:100%;height:100%}
.fp-pose-tag{position:absolute;left:8px;bottom:8px;max-width:calc(100% - 16px);padding:4px 8px;background:#fffffff0;color:#332830;font-size:12px;pointer-events:none;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border-radius:7px}
.fp-pose-tag:empty{display:none}
.fp-controls{display:flex;align-items:center;gap:4px;padding-top:6px;min-width:0;flex-wrap:wrap}
.fp-btn,.fp-scrubber{height:44px;margin:0;cursor:pointer;transition:background-color .15s,transform .15s,color .15s,opacity .15s,outline-color .15s;outline:2px solid transparent;outline-offset:1px}
.fp-btn{display:inline-flex;align-items:center;justify-content:center;min-width:44px;padding:0 6px;border:0;border-radius:9px;font:inherit;color:inherit;background:transparent}
.fp-btn:first-child{width:64px;font-weight:650;background:#f0eaed}
.fp-btn:enabled:hover{background:#e8dfe4}
.fp-btn:enabled:active{transform:scale(.97)}
.fp-btn:focus-visible,.fp-scrubber:focus-visible{outline-color:currentColor}
.fp-btn:disabled,.fp-scrubber:disabled{opacity:.52;cursor:default}
.fp-scrubber{flex:1 1 62px;min-width:0;accent-color:var(--fp-accent,#9b3568)}
.fp-scrubber:enabled:hover{opacity:.78}
.fp-time{font-size:12px;font-variant-numeric:tabular-nums;min-width:5.7ch;text-align:right}
.fp-controls[hidden],.fp-pose-tag[hidden]{display:none}
.fp-stage,.fp-pose-tag,.fp-btn{corner-shape:squircle}
@supports not (corner-shape:squircle){
  .fp-stage,.fp-pose-tag,.fp-btn:not(:focus-visible){clip-path:polygon(0 10px,1px 5px,3px 2px,6px 1px,10px 0,calc(100% - 10px) 0,calc(100% - 6px) 1px,calc(100% - 3px) 2px,calc(100% - 1px) 5px,100% 10px,100% calc(100% - 10px),calc(100% - 1px) calc(100% - 5px),calc(100% - 3px) calc(100% - 2px),calc(100% - 6px) calc(100% - 1px),calc(100% - 10px) 100%,10px 100%,6px calc(100% - 1px),3px calc(100% - 2px),1px calc(100% - 5px),0 calc(100% - 10px))}
}
@container (max-width:272px){.fp-scrubber{flex-basis:calc(100% - 54px)}.fp-controls{justify-content:center;row-gap:0}}
@media (prefers-reduced-motion:reduce){.fp-root *{transition:none!important;transform:none!important}}
`;

function installStyles(container: HTMLElement) {
  const tree = container.getRootNode();
  const host = tree instanceof ShadowRoot ? tree : container.ownerDocument.head;
  if (host.querySelector('style[data-posable]')) return;
  const style = document.createElement('style');
  style.dataset.posable = '';
  style.textContent = styles;
  host.appendChild(style);
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, name: string) {
  const el = document.createElement(tag);
  el.className = 'fp-' + name;
  return el;
}

function button(label: string, title: string) {
  const el = element('button', 'btn');
  el.type = 'button';
  el.textContent = label;
  el.setAttribute('aria-label', title);
  return el;
}

export function createPlayerUI(container: HTMLElement, actions: {
  toggle(): void; step(delta: number): void; seek(phase: number): void;
}) {
  installStyles(container);
  const root = element('div', 'root');
  const stage = element('div', 'stage');
  const canvas = element('canvas', 'canvas');
  canvas.setAttribute('role', 'img');
  const tag = element('div', 'pose-tag');
  stage.append(canvas, tag);
  root.appendChild(stage);
  container.replaceChildren(root);

  const bar = element('div', 'controls');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Playback');
  const play = button('Play', 'Play');
  const prev = button('Prev', 'Previous pose');
  const next = button('Next', 'Next pose');
  const range = element('input', 'scrubber');
  range.type = 'range';
  range.min = '0';
  range.max = '1000';
  range.value = '0';
  range.setAttribute('aria-label', 'Move timeline');
  const time = element('span', 'time');
  time.textContent = '0.0s';
  play.addEventListener('click', actions.toggle);
  prev.addEventListener('click', () => actions.step(-1));
  next.addEventListener('click', () => actions.step(1));
  range.addEventListener('input', () => actions.seek(Number(range.value) / 1000));
  bar.append(play, prev, next, range, time);

  function controls(show: boolean) {
    if (show) root.append(bar);
    else bar.remove();
  }
  function clear(message: string) {
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    tag.textContent = message;
    canvas.setAttribute('aria-label', message || 'Exercise preview');
    range.value = '0';
    range.removeAttribute('aria-valuetext');
    time.textContent = '0.0s';
  }
  function status(solved: SolvedMove | null, playing: boolean) {
    const verb = playing ? 'Pause' : 'Play';
    play.textContent = verb;
    play.setAttribute('aria-label', verb);
    play.disabled = range.disabled = !solved;
    prev.disabled = next.disabled = !solved || solved.poseTimes.length < 2;
    if (!solved || !tag.textContent) canvas.setAttribute('aria-label', solved?.move.name || 'Exercise preview');
  }
  function frame(solved: SolvedMove, sample: Frame, seconds: number) {
    const label = caption(solved, sample) || '';
    if (tag.textContent !== label) tag.textContent = label;
    const description = label ? solved.move.name + ', ' + label : solved.move.name;
    if (canvas.getAttribute('aria-label') !== description) canvas.setAttribute('aria-label', description);
    if (!bar.parentNode) return;
    const value = String(Math.round(seconds / solved.duration * 1000));
    if (range.value !== value) range.value = value;
    const stamp = seconds.toFixed(1) + 's';
    const spoken = stamp + ' of ' + solved.duration.toFixed(1) + 's';
    if (time.textContent !== stamp) time.textContent = stamp;
    if (range.getAttribute('aria-valuetext') !== spoken) range.setAttribute('aria-valuetext', spoken);
  }
  function palette(p?: Palette) {
    root.style.setProperty('--fp-accent', p?.accentNear ?? '');
    stage.style.background = p?.bgBottom ?? '';
  }
  return { root, stage, canvas, tag, status, frame, controls, palette, clear };
}
