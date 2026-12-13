import type { PaletteOverrides } from '../../dist/esm/index.js';

// a bright costume against the paper of the page, with the original contact shadows.
export const costume = {
  base: 'sandstone', bgTop: 'transparent', bgBottom: 'transparent', grid: 'transparent', axis: 'transparent',
  torso: '#f14d70', head: '#ffc354', pelvis: '#522e6d', waist: '#391942', outline: '#321632',
  nearSide: '#ffc474', nearLower: '#ffce89', farSide: '#e68853', farLower: '#ffa95c',
  accentNear: '#9051b8', accentNearLower: '#b296ef', accentFar: '#61316d', accentFarLower: '#8a4b9b',
  mat: 'rgba(126,65,136,.10)', matBorder: 'transparent', joint: '#3e2549', chair: '#d3b7dc',
} satisfies PaletteOverrides;

export const motionPreference = () => matchMedia('(prefers-reduced-motion: reduce)');

// the two stages each keep their own time. hidden time never counts as movement.
export function clock(stage: Element, tick: (delta: number) => void, signal?: AbortSignal) {
  let visible = false, running = false, last = 0, request = 0;
  function refresh() {
    if (running && visible && !document.hidden && !signal?.aborted) {
      if (!request) request = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(request);
      request = last = 0;
    }
  }
  function frame(time: number) {
    request = 0;
    if (last) tick(Math.min(0.08, (time - last) / 1000));
    last = time;
    refresh();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  observer.observe(stage);
  document.addEventListener('visibilitychange', refresh, { signal });
  signal?.addEventListener('abort', () => {
    observer.disconnect();
    refresh();
  });
  return (play: boolean) => {
    running = play;
    refresh();
  };
}

export function prepare(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
