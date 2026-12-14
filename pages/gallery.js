(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const requested = POSABLE_MOVES.moves.find(m => m.category + '/' + m.id === query.get('move'));
  const turn = Math.max(-180, Math.min(180, Number(query.get('turn')) || 0));
  const rate = Number(query.get('speed'));
  const speed = [-1, .25, .5, 1, 1.5, 2].includes(rate) ? rate : 1;
  let figures;
  const entries = [
    ['custom/standing-side-stretch', 'Side stretch', 'One hand rests on the hip as the other passes the head.'],
    ['custom/bird-dog', 'Bird dog', 'The palm and opposite knee stay grounded.'],
    ['custom/glute-bridge', 'Glute bridge', 'Both heels stay down as the hips rise.'],
    ['floor-lying/knee-to-chest-single', 'Knee to chest', 'The hands meet the shin from opposite sides.'],
    ['back-spine/seated-cat-cow', 'Seated cat-cow', 'The back rounds above a fixed seat.', 0],
    ['hips-legs/mini-squat', 'Mini squat', 'The knees bend over planted feet.', 1],
    ['custom/tendon-glides', 'Finger glides', 'The wrists stay still through five hand shapes.'],
    ['custom/couch-knee-drives', 'Seated knee drives', 'The hands stay on the cushion as the knees alternate.'],
  ].map(([key, title, description, index]) => {
    const raw = POSABLE_MOVES.moves.find(m => m.category + '/' + m.id === key);
    return { key, title, description, index: index ?? raw.definingPose ?? 1, raw };
  });
  if (requested) {
    const key = query.get('move');
    const index = entries.findIndex(e => e.key === key);
    const entry = index < 0
      ? { key, title: requested.name, description: 'Selected exercise', index: requested.definingPose ?? 0, raw: requested }
      : entries.splice(index, 1)[0];
    entries.unshift(entry);
  }
  const looks = ['blocky', 'round'].map(id => Posable.getLook(id));
  const palettes = ['sandstone', 'aubergine', 'graphite', 'ink', 'linen', 'forest', 'warm', 'sage'].map(id => Posable.getPalette(id));
  const examples = $('examples'), play = $('play'), highlight = $('highlight'), stills = $('stills');
  const camera = $('camera'), scheme = $('scheme'), palette = $('palette'), exercise = $('exercise');
  const label = p => p.id[0].toUpperCase() + p.id.slice(1);
  let tiles = [], accent = true, playing = false, elapsed = 0, last = null, raf = null;
  const solved = new Map();

  function solve(entry) {
    const id = entry.key + (accent ? '/accent' : '');
    if (!solved.has(id)) {
      const move = Posable.normalizeMove(entry.raw);
      if (!accent) {
        move.focus = null;
        for (const pose of move.poses) {
          pose.focus = null;
          for (const via of pose.via || []) via.focus = null;
        }
      }
      solved.set(id, Posable.solveMove(move));
    }
    return solved.get(id);
  }

  function add(parent, kind, text, cls) {
    const el = document.createElement(kind);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  }

  function tile(parent, entry, look, colour) {
    const view = camera.value;
    const link = add(parent, 'a', null, 'tile');
    const params = new URLSearchParams({ move: entry.key, look: look.id, view });
    if (turn) params.set('turn', turn);
    if (speed !== 1) params.set('speed', speed);
    if (colour) params.set('palette', colour.id);
    link.href = 'demo.html?' + params;
    link.setAttribute('aria-label', [entry.title, look.name, (colour || look.palette).name].join(', ') + ' in the player');
    const canvas = add(link, 'canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const caption = add(link, 'span', figures ? look.name : entry.title);
    if (figures && !colour) add(caption, 'small', label(look.palette));
    tiles.push({ canvas, entry, look: look.id, palette: colour?.id, view });
  }

  function figurePair(entry) {
    const section = add(examples, 'section');
    add(section, 'h2', entry.title);
    add(section, 'p', entry.description);
    const pair = add(section, 'div', null, 'pair');
    const shared = palette.value ? Posable.getPalette(palette.value) : null;
    for (const look of looks) tile(pair, entry, look, shared);
  }

  function colourRow(colour, selected) {
    const section = add(examples, 'section');
    const title = add(section, 'div', null, 'title');
    add(title, 'h2', colour.name);
    const defaultFor = looks.find(l => l.palette.id === colour.id);
    add(title, 'span', label(colour) + ' · ' + (defaultFor ? defaultFor.name + ' default' : colour.mode));
    const swatches = add(title, 'div', null, 'swatches');
    for (const [label, key] of [['Background', 'bgBottom'], ['Near limb', 'nearSide'], ['Torso', 'torso'], ['Far limb', 'farSide'], ['Accent', 'accentNear']]) {
      const sample = add(swatches, 'span');
      sample.title = label + ' ' + colour[key];
      sample.setAttribute('aria-label', sample.title);
      sample.setAttribute('role', 'img');
      sample.style.background = colour[key];
    }
    const pair = add(section, 'div', null, 'pair');
    for (const look of looks) {
      const strip = add(pair, 'div', null, 'strip');
      add(strip, 'h3', look.name);
      for (const entry of selected) tile(strip, entry, look, colour);
    }
  }

  function rebuild() {
    examples.replaceChildren();
    tiles = [];
    examples.classList.remove('single');
    if (figures) entries.forEach(figurePair);
    else {
      const selected = exercise.value ? entries.filter(e => e.key === exercise.value) : entries.slice(0, 4);
      examples.classList.toggle('single', selected.length === 1);
      for (const p of palettes) {
        const isDefault = looks.some(l => l.palette.id === p.id);
        if (scheme.value === 'both' || p.mode === scheme.value || (scheme.value === 'defaults' && isDefault)) colourRow(p, selected);
      }
    }
    draw(true);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      examples.animate([{ opacity: .55 }, { opacity: 1 }], 160);
    }
  }

  // read dimensions before drawing. while playing, skip offscreen rows and
  // use the same time for both looks, even after scrolling or switching tabs.
  function draw(all = false) {
    const boxes = tiles.map(t => t.canvas.getBoundingClientRect());
    for (const [i, tile] of tiles.entries()) {
      const { top, bottom, width, height } = boxes[i];
      if (!width || !height || (!all && (top > innerHeight || bottom < 0))) continue;
      const s = solve(tile.entry);
      const offset = (elapsed * speed) % s.duration;
      const time = (s.poseTimes[tile.entry.index].time + offset + s.duration) % s.duration;
      Posable.renderFrameToCanvas(tile.canvas, s, { time, look: tile.look, palette: tile.palette, view: tile.view, azimuthOffsetDeg: turn,
        width: Math.round(width), height: Math.round(height), dpr: Math.min(2, devicePixelRatio) });
    }
  }
  function tick(stamp) {
    raf = null;
    if (!playing || document.hidden) return;
    if (last !== null) elapsed += (stamp - last) / 1000;
    last = stamp;
    draw();
    raf = requestAnimationFrame(tick);
  }
  function schedule() {
    last = null;
    if (raf !== null) cancelAnimationFrame(raf);
    raf = playing && !document.hidden ? requestAnimationFrame(tick) : null;
  }
  document.addEventListener('visibilitychange', schedule);
  function setPlaying(next) {
    playing = next;
    play.textContent = playing ? 'Pause' : 'Play';
    stills.disabled = !playing && elapsed === 0;
    schedule();
    draw(!playing);
  }
  play.onclick = () => setPlaying(!playing);
  stills.onclick = () => {
    elapsed = 0;
    setPlaying(false);
  };
  highlight.onclick = () => {
    accent = !accent;
    highlight.setAttribute('aria-pressed', String(accent));
    draw(true);
  };
  for (const p of palettes) palette.add(new Option(label(p), p.id));
  for (const e of entries) exercise.add(new Option(e.title, e.key));
  if (requested) exercise.value = entries[0].key;
  else if (matchMedia('(max-width: 720px)').matches) exercise.value = entries[1].key;
  if (palettes.some(p => p.id === query.get('palette'))) palette.value = query.get('palette');
  const view = query.get('view');
  if (Object.hasOwn(Posable.VIEW_PRESETS, view)) {
    if (![...camera.options].some(o => o.value === view)) camera.add(new Option(label({ id: view }), view));
    camera.value = view;
  }
  camera.onchange = palette.onchange = scheme.onchange = exercise.onchange = rebuild;
  function compare() {
    figures = location.hash ? location.hash !== '#palettes' : !requested;
    document.body.dataset.gallery = figures ? 'looks' : 'palettes';
    $('figures').setAttribute('aria-pressed', String(figures));
    $('palettes').setAttribute('aria-pressed', String(!figures));
    rebuild();
  }
  for (const mode of ['figures', 'palettes']) {
    $(mode).onclick = () => {
      history.replaceState(null, '', '#' + mode);
      compare();
    };
  }
  window.addEventListener('resize', () => draw(true));
  compare();
})();
