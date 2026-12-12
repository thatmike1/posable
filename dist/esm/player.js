import { normalizeMove } from './move.js';
import { solveMove } from './solver.js';
import { createCamera, defaultViewFor, isView } from './camera.js';
import { DEFAULT_LOOK, getLook, getPalette } from './looks/index.js';
const STYLES = `
.fp-root {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #1a1f28;
  user-select: none;
}
.fp-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 12px;
  background: #f4f3ef;
}
.fp-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.fp-pose-tag {
  position: absolute;
  left: 10px;
  bottom: 10px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.86);
  color: #1a1f28;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  pointer-events: none;
  backdrop-filter: blur(4px);
}
.fp-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-top: 8px;
  min-width: 0;
}
.fp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  height: 40px;
  padding: 0 10px;
  border: 1px solid rgba(26, 31, 40, 0.14);
  border-radius: 8px;
  background: #ffffff;
  color: #1a1f28;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, transform 120ms ease, border-color 140ms ease;
}
.fp-btn:hover {
  background: #f1f5fa;
  border-color: rgba(26, 31, 40, 0.28);
}
.fp-btn:active {
  transform: scale(0.97);
}
.fp-btn:focus-visible {
  outline: 2px solid var(--fp-accent, #d45534);
  outline-offset: 2px;
}
.fp-scrubber {
  flex: 1 1 70px;
  min-width: 0;
  accent-color: var(--fp-accent, #d45534);
  cursor: pointer;
}
.fp-time {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: #525d6d;
  min-width: 34px;
  text-align: right;
}
`;
let stylesInjected = false;
function ensureStyles() {
    if (stylesInjected || typeof document === 'undefined')
        return;
    const style = document.createElement('style');
    style.textContent = STYLES;
    document.head.appendChild(style);
    stylesInjected = true;
}
export function renderFrameToCanvas(canvas, solved, { time = 0, look = DEFAULT_LOOK, palette = null, face = null, view = null, azimuthOffsetDeg = 0, elevOffsetDeg = 0, width = null, height = null, dpr = null, } = {}) {
    const ratio = dpr || (typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1);
    const w = width || canvas.clientWidth || canvas.width / ratio || 360;
    const h = height || canvas.clientHeight || canvas.height / ratio || 270;
    const pxW = Math.round(w * ratio);
    const pxH = Math.round(h * ratio);
    if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx)
        throw new Error('Posable needs a 2D canvas');
    ctx.save();
    ctx.scale(ratio, ratio);
    const frame = solved.sampleAt(time);
    const activeView = view && view !== 'auto' ? view : defaultViewFor(solved);
    const camera = createCamera({
        view: activeView,
        bounds: solved.overallBounds,
        width: w,
        height: h,
        azimuthOffsetDeg,
        elevOffsetDeg,
    });
    const lookImpl = getLook(look);
    lookImpl.render(ctx, {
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
    ctx.restore();
    return frame;
}
export function mountPlayer(container, options = {}) {
    ensureStyles();
    const prefersReduced = typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let currentLook = options.look || DEFAULT_LOOK;
    let currentPalette = options.palette || null;
    let currentFace = options.face || null;
    let currentView = options.view && options.view !== 'auto' ? options.view : null;
    let speed = typeof options.speed === 'number' ? options.speed : 1;
    let azimuthOffsetDeg = options.azimuthOffsetDeg || 0;
    let elevOffsetDeg = options.elevOffsetDeg || 0;
    let solved = options.move ? solveMove(normalizeMove(options.move)) : null;
    let time = typeof options.time === 'number'
        ? options.time
        : (prefersReduced && solved ? getDefiningTime(solved) : 0);
    let playing = options.autoplay !== undefined ? Boolean(options.autoplay) : !prefersReduced;
    let wantPlay = playing;
    let showControls = options.controls !== false;
    let showLabel = options.showLabel !== false;
    let rafId = null;
    let lastTs = null;
    container.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'fp-root';
    const stage = document.createElement('div');
    stage.className = 'fp-stage';
    if (options.aspectRatio) {
        stage.style.aspectRatio = options.aspectRatio;
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'fp-canvas';
    stage.appendChild(canvas);
    const poseTag = document.createElement('div');
    poseTag.className = 'fp-pose-tag';
    if (!showLabel)
        poseTag.style.display = 'none';
    stage.appendChild(poseTag);
    root.appendChild(stage);
    let playBtn;
    let scrubber;
    let timeLabel;
    if (showControls) {
        const bar = document.createElement('div');
        bar.className = 'fp-controls';
        playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'fp-btn';
        playBtn.setAttribute('aria-label', 'Play or pause');
        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'fp-btn';
        prevBtn.textContent = 'Prev';
        prevBtn.setAttribute('aria-label', 'Previous pose');
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'fp-btn';
        nextBtn.textContent = 'Next';
        nextBtn.setAttribute('aria-label', 'Next pose');
        scrubber = document.createElement('input');
        scrubber.type = 'range';
        scrubber.className = 'fp-scrubber';
        scrubber.min = '0';
        scrubber.max = '1000';
        scrubber.value = '0';
        scrubber.setAttribute('aria-label', 'Move timeline');
        timeLabel = document.createElement('span');
        timeLabel.className = 'fp-time';
        playBtn.addEventListener('click', () => {
            if (playing)
                pause();
            else
                play();
        });
        prevBtn.addEventListener('click', () => stepPose(-1));
        nextBtn.addEventListener('click', () => stepPose(1));
        scrubber.addEventListener('input', () => {
            if (!solved || !scrubber)
                return;
            pause();
            time = (Number(scrubber.value) / 1000) * solved.duration;
            draw();
        });
        bar.append(playBtn, prevBtn, nextBtn, scrubber, timeLabel);
        root.appendChild(bar);
    }
    container.appendChild(root);
    function getDefiningTime(s) {
        const idx = Math.min(s.poseTimes.length - 1, Math.max(0, s.move.definingPose || 0));
        return s.poseTimes[idx] ? s.poseTimes[idx].time : 0;
    }
    function syncUI(frame) {
        if (showLabel && frame) {
            poseTag.textContent = frame.label || '';
            poseTag.style.display = frame.label ? '' : 'none';
        }
        if (playBtn) {
            playBtn.textContent = playing ? 'Pause' : 'Play';
        }
        if (scrubber && solved && solved.duration > 0) {
            scrubber.value = String(Math.round((time / solved.duration) * 1000));
        }
        if (timeLabel && solved) {
            timeLabel.textContent = `${time.toFixed(1)}s`;
        }
    }
    function draw() {
        if (!solved)
            return;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (!width || !height)
            return;
        const activePal = getPalette(currentPalette) || getLook(currentLook).palette;
        if (activePal && activePal.accentNear) {
            root.style.setProperty('--fp-accent', activePal.accentNear);
        }
        if (activePal && activePal.bgBottom)
            stage.style.background = activePal.bgBottom;
        const frame = renderFrameToCanvas(canvas, solved, {
            time,
            look: currentLook,
            palette: currentPalette,
            face: currentFace,
            view: currentView,
            azimuthOffsetDeg,
            elevOffsetDeg,
            width,
            height,
        });
        syncUI(frame);
    }
    function tick(ts) {
        if (!playing) {
            rafId = null;
            return;
        }
        if (lastTs !== null && solved) {
            const dt = Math.min(0.1, (ts - lastTs) / 1000) * speed;
            time += dt;
            if (solved.move.loop && solved.duration > 0) {
                time = time % solved.duration;
            }
            else if (time >= solved.duration) {
                time = solved.duration;
                playing = false;
            }
            draw();
        }
        lastTs = ts;
        if (playing) {
            rafId = requestAnimationFrame(tick);
        }
        else {
            rafId = null;
        }
    }
    function play() {
        wantPlay = true;
        if (!solved)
            return;
        if (!solved.move.loop && time >= solved.duration - 0.01)
            time = 0;
        playing = true;
        lastTs = null;
        syncUI();
        if (!rafId && typeof requestAnimationFrame !== 'undefined') {
            rafId = requestAnimationFrame(tick);
        }
    }
    function pause() {
        playing = false;
        wantPlay = false;
        if (rafId && typeof cancelAnimationFrame !== 'undefined') {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        syncUI();
    }
    function stepPose(delta) {
        if (!solved || solved.poseTimes.length === 0)
            return;
        pause();
        const list = solved.poseTimes;
        let nearest = 0;
        let best = Infinity;
        for (let i = 0; i < list.length; i++) {
            const d = Math.abs(list[i].time - time);
            if (d < best) {
                best = d;
                nearest = i;
            }
        }
        const nextIdx = (nearest + delta + list.length) % list.length;
        time = list[nextIdx].time;
        draw();
    }
    function setMove(rawMove, { keepTime = false } = {}) {
        solved = solveMove(normalizeMove(rawMove));
        if (!keepTime) {
            time = prefersReduced ? getDefiningTime(solved) : 0;
        }
        draw();
        if (wantPlay)
            play();
    }
    function setLook(lookId) {
        currentLook = lookId;
        draw();
    }
    function setPalette(p) {
        currentPalette = p || null;
        draw();
    }
    function setFace(f) {
        currentFace = f || null;
        draw();
    }
    function setView(viewName) {
        currentView = viewName === 'auto' ? null : viewName;
        draw();
    }
    function setTime(t) {
        time = t;
        draw();
    }
    function setSpeed(s) {
        speed = s;
    }
    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => draw());
        resizeObserver.observe(stage);
    }
    function destroy() {
        pause();
        if (resizeObserver)
            resizeObserver.disconnect();
        container.innerHTML = '';
    }
    if (solved) {
        draw();
        if (playing)
            play();
    }
    return {
        play,
        pause,
        stepPose,
        setMove,
        setLook,
        setPalette,
        setFace,
        setView,
        setTime,
        setSpeed,
        getSolved: () => solved,
        getCanvas: () => canvas,
        destroy,
    };
}
if (typeof customElements !== 'undefined' && !customElements.get('posable-player')) {
    class PosablePlayerElement extends HTMLElement {
        constructor() {
            super(...arguments);
            this._move = null;
            this._player = null;
        }
        connectedCallback() {
            if (this._player)
                return;
            this._player = mountPlayer(this, {
                move: this._move ?? undefined, look: this.look, palette: this.palette,
                face: this.face, view: this.view, controls: this.getAttribute('controls') !== 'false',
                autoplay: this.hasAttribute('paused') ? false : undefined,
                aspectRatio: this.getAttribute('aspect-ratio') || undefined,
            });
        }
        disconnectedCallback() {
            if (this._player) {
                this._player.destroy();
                this._player = null;
            }
        }
        set move(m) {
            this._move = m;
            if (this._player)
                this._player.setMove(m);
        }
        get move() {
            return this._move || null;
        }
        get look() {
            return this._look ?? (this.getAttribute('look') || DEFAULT_LOOK);
        }
        set look(value) {
            this._look = value;
            this._player?.setLook(value);
        }
        get palette() {
            return this._palette === undefined ? this.getAttribute('palette') : this._palette;
        }
        set palette(value) {
            this._palette = value;
            this._player?.setPalette(value);
        }
        get face() {
            return this._face === undefined ? this.getAttribute('face') : this._face;
        }
        set face(value) {
            this._face = value;
            this._player?.setFace(value);
        }
        get view() {
            if (this._view !== undefined)
                return this._view;
            const view = this.getAttribute('view');
            return isView(view) || view === 'auto' ? view : null;
        }
        set view(value) {
            this._view = value;
            this._player?.setView(value);
        }
        get player() {
            return this._player;
        }
    }
    customElements.define('posable-player', PosablePlayerElement);
}
