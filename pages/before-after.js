(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const old = window.POSABLE_BEFORE;
  const catalog = window.POSABLE_MOVES.moves;
  const moves = old.moves;
  const captions = {
    'couch-figure-four': ['Couch figure four', 'The hands stay on the cushion as the chest tips forward. The crossed knee stays open.'],
    'couch-hip-rotations': ['Hip rotations', 'Both hands brace behind the hips while one knee turns inward at a time.'],
    'chair-back-extension': ['Chair extension', 'The hands rest behind the head. The chest opens over the back of the chair.'],
    'seated-spinal-twist': ['Seated twist', 'One hand reaches the chair back and the other meets the opposite knee. Both feet stay down.'],
    'neck-side-stretch-hand': ['Side neck stretch', 'Watch the hand come over the head as the ear tips toward the shoulder.'],
    'chair-neck-nod': ['Neck nod', 'The close view makes the dip of the chin easier to see. The shoulders stay level.'],
    'neck-half-circle': ['Neck half-circles', 'Follow the chin from shoulder to shoulder. The frame stays still for the whole arc.'],
    'shoulder-rolls-back': ['Shoulder rolls', 'Watch the shoulders lift, draw back and settle. The arms hang loose.'],
    'standing-side-stretch': ['Side stretch', 'The resting hand stays on the hip as the hips shift away from the reach.'],
    'standing-roll-down': ['Roll-down', 'The head drops first and comes up last. The arms hang as the hips move back.'],
    'standing-back-extension': ['Back extension', 'From behind, you can see both palms stay on the lower back as the chest lifts.'],
    'squat-w-to-y': ['Squat and reach', 'The elbows stay level as the forearms turn up. Both hands then reach into a Y.'],
    'arm-circles-small': ['Arm circles', 'The hands now circle forward and back as far as they travel up and down.'],
    'small-hops': ['Small hops', 'The heels lift first. Both feet leave together and land where they started.'],
    'pelvic-tilt-lying': ['Pelvic tilt', 'The small rock of the pelvis is easier to distinguish from a bridge. The feet stay flat.'],
    'knee-rolls': ['Knee rolls', 'The knees roll together while the shoulders stay down. The mat gives a fixed reference.'],
    'single-knee-hug-behind-knee': ['Single knee hug', 'Both hands reach behind the same knee. The other foot stays on the mat.'],
    'glute-bridge': ['Glute bridge', 'The hips rise toward the line from shoulder to knee. The heels and palms stay on the floor.'],
    'cat-cow': ['Cat and cow', 'The head follows the back as it rounds and arches. Watch the wrists and knees stay put.'],
    'bird-dog': ['Bird dog', 'The hand reaches first. The opposite leg follows while the supporting palm and knee stay down.'],
    'toe-raise': ['Toe raise', 'The old feet stayed flat. Now the toes rise around the heels.'],
    'calf-raise': ['Calf raise', 'The heels lift while the toes stay down. The hands rest on a chair back.'],
  };
  const extra = [
    ['tendon-glides', 'Tendon glides'],
    ['shake-out', 'Shake-out'],
    ['couch-knee-drop', 'Knee drop'],
    ['couch-hip-lift', 'Hip lift'],
    ['couch-frog', 'Seated frog'],
    ['couch-knee-drives', 'Knee drives'],
  ];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const picker = $('move'), seek = $('scrub'), play = $('toggle');
  const before = $('before'), after = $('after');
  const cache = new Map(), previews = [];
  const shortcuts = document.querySelectorAll('.shortcuts button');
  const looks = document.querySelectorAll('[data-look]');
  let look = 'round', palette = 'sandstone';
  let index = 0, pair, phase = 0, speed = 1, playing = !reduced.matches;
  let previous, handle = 0, preview, visible = true, previewVisible = true, playAll = false;

  function solve(api, raw) {
    return api.solveMove(api.normalizeMove(raw));
  }
  function current(id) {
    return solve(Posable, catalog.find(m => m.id === id));
  }
  function draw(canvas, api, motion, time, camera) {
    api.renderFrameToCanvas(canvas, motion, {
      ...camera, time, look, palette, width: canvas.clientWidth, height: canvas.clientHeight,
      dpr: Math.min(2, window.devicePixelRatio || 1),
    });
  }

  // the couch transfer has more time now. map holds and paths separately
  // so both figures change sides together even while scrubbing backwards.
  function beforeTime(time) {
    const { left, right } = pair;
    let i = right.poseTimes.length - 1;
    while (i > 0 && right.poseTimes[i].time > time) i--;
    const from = right.poseTimes[i], to = left.poseTimes[i];
    if (time < from.holdEnd) {
      const progress = (time - from.time) / (from.holdEnd - from.time);
      return to.time + progress * (to.holdEnd - to.time);
    }
    const end = right.poseTimes[i + 1]?.time ?? right.duration;
    const otherEnd = left.poseTimes[i + 1]?.time ?? left.duration;
    const progress = end > from.holdEnd ? (time - from.holdEnd) / (end - from.holdEnd) : 1;
    return to.holdEnd + progress * (otherEnd - to.holdEnd);
  }
  // both players know the front and side views. the original player
  // predates the overhead preset, so tilt its front view to match.
  const views = {
    front: { view: 'front' }, side: { view: 'side' },
    back: { view: 'front', azimuthOffsetDeg: 180 },
    above: { view: 'front', elevOffsetDeg: Posable.VIEW_PRESETS.overhead.elevDeg - Posable.VIEW_PRESETS.front.elevDeg },
  };
  function drawPair() {
    const time = phase * pair.right.duration;
    const camera = views[$('angle').value];
    draw(before, old.api, pair.left, beforeTime(time), camera);
    draw(after, Posable, pair.right, time, camera);
    seek.value = Math.round(1000 * phase);
    seek.style.setProperty('--progress', phase * 100 + '%');
    seek.setAttribute('aria-valuetext', Math.round(100 * phase) + '%');
  }
  function redraw() {
    drawPair();
    for (const p of previews) draw(p.canvas, Posable, p.motion, p.time);
  }
  function update(now) {
    handle = 0;
    const delta = previous == null ? 0 : Math.min(0.1, (now - previous) / 1000);
    previous = now;
    if (playing && visible) {
      const progress = phase + delta * speed / pair.right.duration;
      if (playAll && progress >= 1) step(1);
      else {
        phase = progress % 1;
        drawPair();
      }
    }
    if (preview && previewVisible) {
      const p = preview;
      p.time = (p.time + delta) % p.motion.duration;
      draw(p.canvas, Posable, p.motion, p.time);
    }
    schedule();
  }
  function schedule() {
    const active = !document.hidden && ((playing && visible) || (preview && previewVisible));
    if (active && !handle) handle = requestAnimationFrame(update);
    if (!active) {
      cancelAnimationFrame(handle);
      handle = 0;
      previous = null;
    }
  }
  function choose(i) {
    index = (i + moves.length) % moves.length;
    const raw = moves[index], id = raw.id;
    // keep recently visited pairs for stepping back without retaining
    // every frame of every exercise after a trip through the playlist.
    pair = cache.get(id) ?? { left: solve(old.api, raw), right: current(id) };
    cache.delete(id);
    cache.set(id, pair);
    if (cache.size > 3) cache.delete(cache.keys().next().value);
    const [name, cue] = captions[id];
    before.setAttribute('aria-label', name + ' before');
    after.setAttribute('aria-label', name + ' after');
    picker.value = id;
    $('cue').textContent = cue;
    $('position').textContent = (index + 1) + ' of ' + moves.length;
    for (const button of shortcuts) button.setAttribute('aria-current', String(button.dataset.id === id));
    const key = pair.right.poseTimes[pair.right.move.definingPose] ?? pair.right.poseTimes[0];
    phase = playing ? 0 : key.time / pair.right.duration;
    previous = null;
    drawPair();
    schedule();
  }
  function setPlaying(active) {
    playing = active;
    const label = active ? 'Pause' : 'Play';
    play.setAttribute('aria-label', label);
    play.querySelector('span').textContent = label;
    play.querySelector('use').setAttribute('href', active ? '#pause' : '#play');
    schedule();
  }
  function setPreview(p) {
    if (preview) {
      preview.button.setAttribute('aria-pressed', 'false');
      preview.button.querySelector('use').setAttribute('href', '#play');
    }
    preview = p;
    if (p) {
      p.button.setAttribute('aria-pressed', 'true');
      p.button.querySelector('use').setAttribute('href', '#pause');
    }
    schedule();
  }
  function selectId(id) {
    const i = moves.findIndex(m => m.id === id);
    choose(Math.max(0, i));
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + moves[index].id);
  }
  function step(n) {
    selectId(moves[(index + n + moves.length) % moves.length].id);
  }

  for (const { id } of moves) picker.add(new Option(captions[id][0], id));
  picker.onchange = () => selectId(picker.value);
  $('angle').onchange = drawPair;
  $('forward').onclick = () => step(1);
  $('back').onclick = () => step(-1);
  for (const b of shortcuts) b.onclick = () => selectId(b.dataset.id);
  for (const b of looks) b.onclick = () => {
    look = b.dataset.look;
    for (const other of looks) other.setAttribute('aria-pressed', String(other === b));
    redraw();
  };
  $('theme').onclick = () => {
    const dark = palette === 'sandstone';
    palette = dark ? 'aubergine' : 'sandstone';
    $('theme').setAttribute('aria-pressed', String(dark));
    $('theme').querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
    document.body.toggleAttribute('data-dark', dark);
    redraw();
  };
  play.onclick = () => setPlaying(!playing);
  seek.oninput = () => {
    setPlaying(false);
    phase = seek.valueAsNumber / 1000;
    drawPair();
  };
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.5 : 1;
    $('speed').textContent = speed === 1 ? '1×' : '½×';
    $('speed').title = speed === 1 ? 'Switch to half speed' : 'Switch to normal speed';
    $('speed').setAttribute('aria-pressed', String(speed !== 1));
  };
  $('playlist').onclick = () => {
    playAll = !playAll;
    $('playlist').setAttribute('aria-pressed', String(playAll));
    $('playlist').title = playAll ? 'Repeat the current move' : 'Play each move in order';
    if (playAll) setPlaying(true);
  };
  for (const [id, title] of extra) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<canvas aria-hidden="true"></canvas><span><svg aria-hidden="true"><use href="#play"/></svg></span>';
    button.querySelector('span').append(title);
    const motion = current(id);
    const p = { button, canvas: button.firstChild, motion, time: motion.poseTimes[motion.move.definingPose]?.time ?? 0 };
    button.onclick = () => setPreview(preview === p ? null : p);
    previews.push(p);
    $('additions').append(button);
  }

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.matches('input, select')) return;
    if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === ' ' && !e.target.matches('button, a')) setPlaying(!playing);
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      setPlaying(false);
      setPreview(null);
    }
  });
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === before) visible = entry.isIntersecting;
      else previewVisible = entry.isIntersecting;
    }
    schedule();
  });
  visibility.observe(before);
  visibility.observe($('additions'));
  const resize = new ResizeObserver(redraw);
  resize.observe(before);
  resize.observe(previews[0].canvas);
  const restore = () => choose(Math.max(0, moves.findIndex(m => m.id === location.hash.slice(1))));
  addEventListener('hashchange', restore);
  restore();
  setPlaying(playing);
  redraw();
})();
