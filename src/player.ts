// the Player: embeddable widget and <posable-player> custom element.
// zero dependencies, works offline from file://, crisp at 360px and desktop widths,
// honours prefers-reduced-motion, and exposes deterministic time/pose stepping.

import { createPlayerUI } from './player-ui.js';
import { normalizeMove } from './move.js';
import { solveMove } from './solver.js';
import { boundsForView, createCamera, defaultViewFor, isView, VIEW_PRESETS, type View } from './camera.js';
import { DEFAULT_LOOK, getLook, getPalette } from './looks/index.js';

import type { FaceInput, LookInput, PaletteInput } from './looks/index.js';
import type { BrowserInstance } from './looks/types.js';
import type { MoveInput } from './move.js';
import type { SolvedMove } from './solver.js';

export interface RenderOptions {
  time?: number;
  look?: LookInput;
  palette?: PaletteInput;
  face?: FaceInput;
  view?: View | 'auto' | null;
  azimuthOffsetDeg?: number;
  elevOffsetDeg?: number;
  width?: number | null;
  height?: number | null;
  dpr?: number | null;
}
export interface PlayerOptions extends Omit<RenderOptions, 'width' | 'height' | 'dpr'> {
  move?: MoveInput | SolvedMove;
  speed?: number;
  autoplay?: boolean;
  controls?: boolean;
  showLabel?: boolean;
  aspectRatio?: string;
}
export type Player = ReturnType<typeof mountPlayer>;

type Canvas = BrowserInstance<'HTMLCanvasElement'>;
type Container = BrowserInstance<'HTMLElement'>;
export type PlayerElement = Container & {
  get move(): MoveInput | SolvedMove | null;
  set move(m: MoveInput | SolvedMove);
  get look(): LookInput;
  set look(value: LookInput);
  get palette(): PaletteInput;
  set palette(value: PaletteInput);
  get face(): FaceInput;
  set face(value: FaceInput);
  get view(): View | 'auto' | null;
  set view(value: View | 'auto' | null);
  readonly player: Player | null;
};

declare global {
  interface HTMLElementTagNameMap {
    'posable-player': PlayerElement;
  }
}

/**
 * render a single frame of a solved move directly onto a canvas context.
 * useful for both live playback and deterministic contact-sheet / thumbnail generation.
 */
export function renderFrameToCanvas(canvas: Canvas, solved: SolvedMove, {
  time = 0,
  look = DEFAULT_LOOK,
  palette = null,
  face = null,
  view = null,
  azimuthOffsetDeg = 0,
  elevOffsetDeg = 0,
  width = null,
  height = null,
  dpr = null,
}: RenderOptions = {}) {
  const ratio = dpr || (typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1);
  // the mounted player already supplies its layout dimensions. for direct
  // draws, clientWidth includes padding and the bitmap is in device pixels.
  const viewWindow = canvas.isConnected && canvas.ownerDocument.defaultView;
  const css = viewWindow && (!width || !height) ? viewWindow.getComputedStyle(canvas) : null;
  const padX = css ? parseFloat(css.paddingLeft) + parseFloat(css.paddingRight) : 0;
  const padY = css ? parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) : 0;
  const w = width || Math.max(0, canvas.clientWidth - padX) || canvas.width / ratio || 360;
  const h = height || Math.max(0, canvas.clientHeight - padY) || canvas.height / ratio || 270;
  const pxW = Math.round(w * ratio), pxH = Math.round(h * ratio);
  if (canvas.width !== pxW || canvas.height !== pxH) {
    // a bare canvas takes its CSS dimensions from its bitmap. without
    // this check every redraw on a 2x screen would double the next one.
    const box = viewWindow ? css ?? viewWindow.getComputedStyle(canvas) : null;
    const beforeW = canvas.clientWidth, beforeH = canvas.clientHeight;
    const cssW = box?.width, cssH = box?.height;
    canvas.width = pxW;
    canvas.height = pxH;
    // leave responsive rules alone, including width:100% with auto height.
    if (cssW && cssH && beforeW && beforeH &&
        (!width || width === beforeW) && (!height || height === beforeH) &&
        canvas.clientWidth !== beforeW && canvas.clientHeight !== beforeH) {
      canvas.style.width = cssW;
      canvas.style.height = cssH;
    }
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Posable needs a 2D canvas');
  const frame = solved.sampleAt(time);
  const activeView = view && view !== 'auto' ? view : defaultViewFor(solved);
  // focusing zooms in from the move's own angle, including a custom one.
  const camera = createCamera({
    view: activeView,
    angles: view === 'focus' ? solved.move.camera ?? VIEW_PRESETS[defaultViewFor(solved)]
      : !view || view === 'auto' ? solved.move.camera : undefined,
    bounds: boundsForView(solved, activeView),
    width: w,
    height: h,
    azimuthOffsetDeg,
    elevOffsetDeg,
  });

  ctx.save();
  try {
    ctx.scale(ratio, ratio);
    const lookImpl = getLook(look);
    lookImpl.render(ctx, {
      worldBounds: solved.overallBounds,
      fk: frame.fk,
      frame,
      move: solved.move,
      camera,
      width: w,
      height: h,
      dpr: ratio,
      focus: frame.focus || solved.move.focus,
      seated: solved.move.seated,
      planted: frame.planted,
      palette,
      face,
    });
  } finally {
    ctx.restore();
  }
  return frame;
}

const mounts = new WeakMap<Container, () => void>();

function prepare(move: MoveInput | SolvedMove) {
  return 'sampleAt' in move && typeof move.sampleAt === 'function' ? move : solveMove(normalizeMove(move));
}

function clockTime(t: number, solved: SolvedMove | null) {
  if (!Number.isFinite(t)) throw new RangeError('Expected finite seconds');
  if (!solved) return t;
  const { duration, move } = solved;
  if (t >= 0 && t <= duration) return t;
  if (!move.loop) return Math.max(0, Math.min(t, duration));
  return ((t % duration) + duration) % duration;
}

function playbackSpeed(value: number) {
  if (!Number.isFinite(value)) throw new RangeError('Expected a finite speed');
  return value;
}

/** mount a player with one animation clock. a host can also drive it with setTime. */
export function mountPlayer(container: Container, options: PlayerOptions = {}) {
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let solved = options.move ? prepare(options.move) : null;
  let speed = playbackSpeed(options.speed ?? 1);
  let automatic = options.autoplay === undefined && speed !== 0;
  let wantsPlay = (options.autoplay ?? !motion?.matches) && speed !== 0;
  if (!speed) speed = 1;
  let ended = false;
  let destroyed = false;
  let onscreen = true;
  let raf: number | null = null;
  let last: number | null = null;
  let time = clockTime(options.time ?? initialTime(), solved);
  let look = options.look || DEFAULT_LOOK;
  let palette = options.palette || null;
  let face = options.face || null;
  let view = options.view;
  let azimuthOffsetDeg = options.azimuthOffsetDeg ?? 0;
  let elevOffsetDeg = options.elevOffsetDeg ?? 0;

  mounts.get(container)?.();
  const ui = createPlayerUI(container, {
    toggle: () => isPlaying() ? pause() : play(),
    step: stepPose,
    seek(phase) {
      if (!solved) return;
      pause();
      setTime(phase * solved.duration);
    },
  });
  const { stage, canvas } = ui;
  ui.controls(options.controls !== false);
  ui.tag.hidden = options.showLabel === false;
  if (options.aspectRatio) stage.style.aspectRatio = options.aspectRatio;
  applyPalette();

  function initialTime() {
    if (!solved) return 0;
    if (motion?.matches && !wantsPlay) return solved.poseTimes[solved.move.definingPose].time;
    return speed < 0 && !solved.move.loop ? solved.duration : 0;
  }
  function applyPalette() {
    ui.palette(getPalette(palette) || getLook(look).palette);
  }
  function isPlaying() {
    return !!solved && wantsPlay && !ended && !destroyed;
  }
  function draw() {
    if (!solved || destroyed) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const frame = renderFrameToCanvas(canvas, solved, {
      time, look, palette, face, view, azimuthOffsetDeg, elevOffsetDeg, width, height,
    });
    ui.frame(solved, frame, time);
  }
  function schedule() {
    if (!isPlaying() || !onscreen || document.hidden) {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = last = null;
    } else if (raf === null) {
      raf = requestAnimationFrame(tick);
    }
  }
  function tick(ts: number) {
    raf = null;
    if (!solved || !isPlaying()) return;
    if (last !== null) {
      const dt = Math.min(0.1, Math.max(0, (ts - last) / 1000));
      time = clockTime(time + dt * speed, solved);
      if (!solved.move.loop && (speed > 0 ? time >= solved.duration : time <= 0)) {
        ended = true;
        ui.status(solved, false);
      }
      draw();
    }
    last = ts;
    schedule();
  }
  function sync() {
    ui.status(solved, isPlaying());
    last = null;
    schedule();
  }
  function play() {
    if (destroyed || isPlaying()) return;
    automatic = false;
    wantsPlay = true;
    ended = false;
    if (solved && !solved.move.loop && (speed > 0 ? time >= solved.duration : time <= 0)) {
      time = speed > 0 ? 0 : solved.duration;
      draw();
    }
    sync();
  }
  function pause() {
    if (destroyed) return;
    automatic = wantsPlay = false;
    sync();
  }
  function stepPose(delta: number) {
    if (!solved || !delta || !Number.isInteger(delta)) return;
    pause();
    const poses = solved.poseTimes;
    const n = poses.length;
    const next = poses.findIndex((p) => p.time > time + 1e-6);
    let from = (next < 0 ? n : next) - 1;
    if (delta < 0 && time - poses[from].time > 1e-6) from++;
    const index = ((from + delta) % n + n) % n;
    setTime(poses[index].time);
  }
  function setMove(move: MoveInput | SolvedMove, { keepTime = false } = {}) {
    if (destroyed) return;
    solved = prepare(move);
    ended = false;
    time = keepTime ? clockTime(time, solved) : initialTime();
    sync();
    draw();
  }
  function clearMove(message = '') {
    if (destroyed) return;
    solved = null;
    ended = false;
    time = 0;
    sync();
    ui.clear(message);
  }
  function setTime(seconds: number) {
    time = clockTime(seconds, solved);
    last = null;
    draw();
  }
  function setSpeed(value: number) {
    if (playbackSpeed(value) === 0) return pause();
    speed = value;
  }
  function setLook(value: LookInput) {
    look = value;
    applyPalette();
    draw();
  }
  function setPalette(value: PaletteInput) {
    palette = value;
    applyPalette();
    draw();
  }
  function setFace(value: FaceInput) {
    face = value;
    draw();
  }
  function setView(value: View | 'auto' | null) {
    view = value;
    draw();
  }
  function setAngle(azimuth: number, elevation = 0) {
    if (!Number.isFinite(azimuth) || !Number.isFinite(elevation)) throw new RangeError('Expected finite angles');
    azimuthOffsetDeg = azimuth;
    elevOffsetDeg = elevation;
    draw();
  }
  function setControls(visible: boolean) {
    ui.controls(visible);
    draw();
  }
  function onMotionChange() {
    if (!automatic) return;
    wantsPlay = !motion.matches;
    if (!wantsPlay) time = initialTime();
    sync();
    draw();
  }
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
  const visibility = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
    onscreen = entries[entries.length - 1].isIntersecting;
    schedule();
  });

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    schedule();
    visibility?.disconnect();
    resize?.disconnect();
    document.removeEventListener('visibilitychange', schedule);
    motion?.removeEventListener?.('change', onMotionChange);
    ui.root.remove();
    mounts.delete(container);
  }

  mounts.set(container, destroy);
  try {
    resize?.observe(stage);
    visibility?.observe(stage);
    document.addEventListener('visibilitychange', schedule);
    motion?.addEventListener?.('change', onMotionChange);
    sync();
    draw();
  } catch (error) {
    destroy();
    throw error;
  }

  return {
    play, pause, isPlaying, stepPose, setMove, clearMove, setTime, setSpeed, setLook, setPalette, setFace, setView, setAngle, setControls,
    getTime: () => time, getSolved: () => solved, getCanvas: (): Canvas => canvas, destroy,
  };
}

// register <posable-player> custom element when running in a browser
if (typeof customElements !== 'undefined' && !customElements.get('posable-player')) {
  class PosablePlayerElement extends HTMLElement implements PlayerElement {
    static observedAttributes = ['move', 'look', 'palette', 'face', 'view', 'paused', 'controls', 'turn', 'speed'];
    private _move: MoveInput | SolvedMove | null = null;
    private _player: Player | null = null;

    private _look?: LookInput;
    private _palette?: PaletteInput;
    private _face?: FaceInput;
    private _view?: View | 'auto' | null;

    private numberAttribute(name: string, fallback: number) {
      const value = this.getAttribute(name)?.trim();
      return value && Number.isFinite(+value) ? +value : fallback;
    }

    private cancelLookup() {
      document.removeEventListener('DOMContentLoaded', this.readMove);
      window.removeEventListener('load', this.readMove);
    }

    // a catalog script later in the same document can still supply an id.
    private readMove = () => {
      this.cancelLookup();
      const player = this._player;
      if (!player || this._move) return;
      const key = this.getAttribute('move')?.trim();
      if (!key) return player.clearMove();
      try {
        let input: MoveInput | undefined;
        if (key.startsWith('{')) input = JSON.parse(key);
        else {
          const catalog = (window as Window & { POSABLE_MOVES?: { moves: MoveInput[] } }).POSABLE_MOVES;
          const moves = catalog?.moves;
          input = moves?.find(m => m.category && m.category + '/' + m.id === key)
            ?? moves?.find(m => m.category === 'custom' && m.id === key)
            ?? moves?.find(m => m.id === key);
        }
        if (!input) {
          // defer scripts run while readyState is already interactive.
          if (document.readyState !== 'complete') {
            document.addEventListener('DOMContentLoaded', this.readMove, { once: true });
            window.addEventListener('load', this.readMove, { once: true });
            return player.clearMove();
          }
          return player.clearMove('Unknown move “' + key + '”');
        }
        const move = normalizeMove(input);
        if (move.schemaErrors.length) return player.clearMove(move.schemaErrors[0]);
        player.setMove(solveMove(move));
        this._move = input;
      } catch (error) {
        player.clearMove(error instanceof Error ? error.message : 'Invalid move');
      }
    };

    connectedCallback() {
      if (this._player) return;
      // assigning a property before customElements.define creates a shadowing own property.
      for (const key of ['move', 'look', 'palette', 'face', 'view']) {
        if (!Object.prototype.hasOwnProperty.call(this, key)) continue;
        const value = Reflect.get(this, key);
        Reflect.deleteProperty(this, key);
        Reflect.set(this, key, value);
      }
      this._player = mountPlayer(this, {
        move: this._move ?? undefined, look: this.look, palette: this.palette,
        face: this.face, view: this.view, controls: this.getAttribute('controls') !== 'false',
        autoplay: this.hasAttribute('paused') ? false : undefined,
        speed: this.numberAttribute('speed', 1),
        azimuthOffsetDeg: this.numberAttribute('turn', 0),
        aspectRatio: this.getAttribute('aspect-ratio') || undefined,
      });
      if (this.hasAttribute('move')) this.readMove();
    }
    attributeChangedCallback(name: string, before: string | null, after: string | null) {
      if (before === after) return;
      switch (name) {
        case 'move':
          this._move = null;
          this.readMove();
          break;
        case 'turn':
          this._player?.setAngle(this.numberAttribute('turn', 0));
          break;
        case 'speed':
          this._player?.setSpeed(this.numberAttribute('speed', 1));
          break;
        case 'look':
          this._look = undefined;
          this._player?.setLook(this.look);
          break;
        case 'palette':
          this._palette = undefined;
          this._player?.setPalette(this.palette);
          break;
        case 'face':
          this._face = undefined;
          this._player?.setFace(this.face);
          break;
        case 'view':
          this._view = undefined;
          this._player?.setView(this.view);
          break;
        case 'controls':
          this._player?.setControls(after !== 'false');
          break;
        case 'paused':
          if (after === null) this._player?.play();
          else this._player?.pause();
      }
    }
    disconnectedCallback() {
      this.cancelLookup();
      if (this._player) {
        this._player.destroy();
        this._player = null;
      }
    }
    set move(m: MoveInput | SolvedMove) {
      this.cancelLookup();
      this._move = m;
      if (this._player) this._player.setMove(m);
    }
    get move(): MoveInput | SolvedMove | null {
      return this._move || null;
    }
    get look() {
      return this._look ?? (this.getAttribute('look') || DEFAULT_LOOK);
    }
    set look(value: LookInput) {
      this._look = value;
      this._player?.setLook(value);
    }
    get palette() {
      return this._palette === undefined ? this.getAttribute('palette') : this._palette;
    }
    set palette(value: PaletteInput) {
      this._palette = value;
      this._player?.setPalette(value);
    }
    get face() {
      return this._face === undefined ? this.getAttribute('face') : this._face;
    }
    set face(value: FaceInput) {
      this._face = value;
      this._player?.setFace(value);
    }
    get view() {
      if (this._view !== undefined) return this._view;
      const view = this.getAttribute('view');
      return isView(view) || view === 'auto' ? view : null;
    }
    set view(value: View | 'auto' | null) {
      this._view = value;
      this._player?.setView(value);
    }
    get player() {
      return this._player;
    }
  }
  customElements.define('posable-player', PosablePlayerElement);
}
