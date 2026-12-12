(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { moves, categories } = POSABLE_MOVES;
  const query = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const param = key => hash.get(key) ?? (hash.has('move') ? null : query.get(key));
  const pageSize = 10;
  let downloadUrl, selected;
  const keyOf = m => m.category + '/' + m.id;
  const matches = (m, id) => m.id === id || keyOf(m) === id;
  const simplify = value => value.toLowerCase().replace(/[-_–]/g, ' ').replace(/\s+/g, ' ').trim();
  const names = new Map(categories.map(c => [c.id, c.id === 'custom' ? 'Stretching routine' : c.name]));
  const list = $('move-list'), search = $('search-input'), filter = $('cat-select');
  const palette = $('pal-select'), view = $('view'), turn = $('turn'), speed = $('speed');
  const problem = $('problem'), browse = $('browse');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let active = moves.find(m => matches(m, param('move'))) ?? moves[0];
  let page = Math.floor(moves.indexOf(active) / pageSize), version = 0, currentSource;
  let look = Posable.listLooks().find(l => l.id === param('look'))?.id ?? Posable.DEFAULT_LOOK;
  const viewNames = { 'three-quarter': 'Three-quarter', upper: 'Upper body', focus: 'Close-up' };
  const displayView = id => viewNames[id] || id[0].toUpperCase() + id.slice(1);
  const timeLabel = seconds => Number(seconds.toFixed(3)) + 's';

  filter.add(new Option('All categories (' + moves.length + ')', 'all'));
  for (const [id, name] of names) {
    const n = moves.filter(m => m.category === id).length;
    filter.add(new Option(name + ' (' + n + ')', id));
  }
  search.placeholder = 'Search ' + moves.length + ' moves';
  for (const p of Posable.listPalettes()) {
    const option = new Option(p.id[0].toUpperCase() + p.id.slice(1), p.id);
    option.title = p.name;
    palette.add(option);
  }
  for (const name of Object.keys(Posable.VIEW_PRESETS)) view.add(new Option(displayView(name), name));
  if (Posable.getPalette(param('palette'))) palette.value = param('palette');
  if (Object.prototype.hasOwnProperty.call(Posable.VIEW_PRESETS, param('view'))) view.value = param('view');
  if (Array.from(speed.options).some(option => option.value === param('speed'))) speed.value = param('speed');
  const player = Posable.mountPlayer($('player-mount'), {
    look, palette: palette.value || null, view: view.value, controls: true, speed: Number(speed.value),
  });
  const canvas = $('player-mount').querySelector('canvas');

  function remember() {
    updateSnippet();
    if (!active) return;
    const saved = new URLSearchParams({ move: keyOf(active), look, palette: palette.value, view: view.value });
    if (turn.valueAsNumber) saved.set('turn', turn.value);
    if (speed.value !== '1') saved.set('speed', speed.value);
    history.replaceState(null, '', '#' + saved.toString());
  }
  function showProblem(message = '') {
    problem.hidden = !message;
    problem.textContent = message;
  }
  function button(text) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    return b;
  }
  function setAngle(n) {
    turn.value = n;
    $('degrees').value = turn.value + '°';
    player.setAngle(Number(turn.value));
  }
  function describe() {
    const solved = player.getSolved(), move = solved.move;
    const auto = view.value === 'auto';
    const angle = auto && move.camera ? 'Custom angle' : displayView(auto ? Posable.defaultViewFor(solved) : view.value) + ' view';
    const count = move.poses.length;
    $('move-sub').textContent = [currentSource, angle, timeLabel(solved.duration), count + (count === 1 ? ' pose' : ' poses')].join(' · ');
  }
  function jumpTo(time) {
    player.pause();
    player.setTime(time);
    $('player-mount').scrollIntoView({ block: 'nearest' });
  }
  function times(solved) {
    const list = $('moments');
    list.replaceChildren();
    const add = (point, index, step) => {
      const via = step !== undefined;
      const b = button('');
      const number = document.createElement('span');
      number.textContent = via ? '↳' : index;
      if (via) number.setAttribute('aria-hidden', 'true');
      const time = document.createElement('span');
      const hold = via ? 0 : point.holdEnd - point.time;
      time.textContent = timeLabel(point.time) + (hold > 0 ? ' · Hold ' + timeLabel(hold) : '');
      const label = via ? `[${index}] via [${step}]` + (point.autoLabel ? '' : ' · ' + point.label) : point.label;
      b.append(number, label, time);
      b.onclick = () => jumpTo(point.time);
      list.append(b);
    };
    for (const pose of solved.poseTimes) {
      add(pose, pose.index);
      for (const [i, via] of (pose.via ?? []).entries()) add(via, pose.index, i);
    }
  }
  function show(raw, solved, fileName) {
    const report = Posable.checkSolvedMove(solved);
    const move = solved.move;
    player.setMove(solved);
    setAngle(0);
    $('move-title').textContent = move.name;
    document.title = move.name + ' · Posable';
    currentSource = fileName ?? names.get(raw.category);
    describe();
    times(solved);
    const watch = $('watch');
    const steps = $('steps-list');
    watch.textContent = '';
    steps.replaceChildren();
    for (const cue of move.steps) {
      if (cue.startsWith('!Watch only')) {
        watch.textContent = cue.slice(1);
        continue;
      }
      const row = document.createElement('li');
      if (cue.startsWith('!')) {
        row.className = 'hint';
        const lead = document.createElement('strong');
        lead.textContent = 'Note ';
        row.append(lead, cue.slice(1));
      } else row.textContent = cue;
      steps.append(row);
    }
    watch.hidden = !watch.textContent;
    steps.parentNode.hidden = !steps.children.length;
    const details = $('checks'), diagnostics = $('diagnostics');
    diagnostics.replaceChildren();
    const counts = [];
    for (const [name, items] of [['error', report.errors], ['warning', report.warnings]]) {
      if (items.length) counts.push(items.length + ' ' + name + (items.length === 1 ? '' : 's'));
      for (const item of items) {
        const node = Number.isFinite(item.time) ? button('') : document.createElement('p');
        node.textContent = item.message;
        if (node.tagName === 'BUTTON') {
          node.title = 'Pause here';
          node.onclick = () => jumpTo(item.time);
        }
        diagnostics.append(node);
      }
    }
    details.open = counts.length > 0;
    $('findings').hidden = !counts.length;
    $('findings').textContent = 'Review ' + counts.join(' and ') + ' ↓';
    $('check-pill').textContent = counts.length ? 'Move check · ' + counts.join(', ') : 'Move check passed';
    const m = report.metrics;
    $('metrics-line').textContent = 'Bone stretch ' + m.maxBoneStretchCm + ' cm · Lowest point ' + m.lowestFloorCm +
      ' cm · Loop gap ' + m.loopSeamCm + ' cm · Largest turn per frame ' + m.maxStepJumpDeg + '°';
    $('data').open = false;
    selected = raw.source === 'desk-break' && !raw.attribution
      ? { ...raw, attribution: POSABLE_MOVES.attribution } : raw;
    updateSnippet();
    const json = JSON.stringify(selected, null, 2);
    $('json').textContent = json;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    const download = $('download');
    download.href = downloadUrl = URL.createObjectURL(new Blob([json + '\n'], { type: 'application/json' }));
    download.download = (move.id.replace(/[^\w-]/g, '-').slice(0, 100) || 'move') + '.json';
    showProblem();
    for (const b of list.children) b.setAttribute('aria-current', String(!fileName && keyOf(raw) === b.dataset.id));
  }
  $('findings').onclick = () => {
    $('checks').open = true;
    $('check-pill').focus();
    $('checks').scrollIntoView({ block: 'nearest' });
  };
  function choose(raw) {
    version++;
    active = raw;
    show(raw, Posable.solveMove(Posable.normalizeMove(raw)));
    remember();
    if (browse.getAttribute('aria-expanded') === 'true' && browse.offsetWidth) {
      browse.setAttribute('aria-expanded', 'false');
      browse.focus();
    }
  }
  function renderList(reset = false) {
    if (reset) page = 0;
    const term = simplify(search.value);
    const words = term.split(' ');
    const visible = moves.filter(m => {
      if (filter.value !== 'all' && filter.value !== m.category) return false;
      const tags = simplify([m.name, keyOf(m), m.support, m.equipment].join(' '));
      return words.every(word => tags.includes(word));
    });
    if (term) {
      const exact = m => simplify(m.id) === term || simplify(m.name) === term;
      visible.sort((a, b) => Number(exact(b)) - Number(exact(a)));
    }
    const first = page * pageSize, end = Math.min(visible.length, first + pageSize);
    $('previous').disabled = page === 0;
    $('next').disabled = end >= visible.length;
    $('lib-count').textContent = (end ? (first + 1) + '–' + end + ' of ' : '') + visible.length + (visible.length === 1 ? ' move' : ' moves');
    $('empty').hidden = visible.length > 0;
    const rows = visible.slice(first, end).map(m => {
      const b = button(m.name);
      b.className = 'move-item';
      b.dataset.id = keyOf(m);
      b.setAttribute('aria-current', String(active === m));
      const tag = document.createElement('span');
      tag.className = 'move-tag';
      tag.textContent = m.category === 'custom' ? 'routine' : m.view || 'full';
      b.append(tag);
      b.onclick = () => choose(m);
      return b;
    });
    const replacing = list.hasChildNodes();
    list.replaceChildren(...rows);
    if (replacing && !reduce.matches) list.animate([{ opacity: 0.55 }, { opacity: 1 }], 145);
  }
  for (const item of Posable.listLooks()) {
    const b = button(item.name);
    b.dataset.look = item.id;
    b.setAttribute('aria-pressed', String(item.id === look));
    b.onclick = () => {
      look = item.id;
      for (const other of $('look-seg').children) other.setAttribute('aria-pressed', String(other === b));
      player.setLook(look);
      remember();
    };
    $('look-seg').append(b);
  }
  palette.onchange = () => { player.setPalette(palette.value || null); remember(); };
  view.onchange = () => { setAngle(0); player.setView(view.value); describe(); remember(); };
  speed.onchange = () => { player.setSpeed(Number(speed.value)); remember(); };
  search.oninput = filter.onchange = () => renderList(true);
  search.onkeydown = e => {
    if (!e.isComposing && e.key === 'Enter' && list.firstChild) list.firstChild.click();
  };
  $('library').onkeydown = e => {
    if (e.key === 'Escape' && browse.getAttribute('aria-expanded') === 'true' && !search.value) {
      browse.click();
      browse.focus();
    }
  };
  $('clear').onclick = () => {
    search.value = '';
    filter.value = 'all';
    renderList(true);
    search.focus();
  };
  $('previous').onclick = () => { page--; renderList(); };
  $('next').onclick = () => { page++; renderList(); };
  browse.onclick = () => {
    const opening = browse.getAttribute('aria-expanded') !== 'true';
    browse.setAttribute('aria-expanded', String(opening));
    if (opening) search.focus();
  };
  turn.oninput = () => setAngle(Number(turn.value));
  turn.onchange = remember;
  $('reset').onclick = () => { setAngle(0); remember(); };
  let startX, startAngle;
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    startX = e.clientX;
    startAngle = Number(turn.value);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (e.isPrimary && canvas.hasPointerCapture(e.pointerId)) {
      setAngle(Math.round(startAngle + (startX - e.clientX) * 280 / canvas.clientWidth));
    }
  };
  canvas.onlostpointercapture = remember;

  // reuse the same exercise template as the command line. local pages have no server.
  const source = $('posable-script').posableSource;
  const snippet = $('snippet'), message = $('export-status');
  const fileStem = () => $('download').download.replace(/\.json$/, '');
  const settings = () => ({
    inline: true, steps: player.getSolved().move.steps,
    look, palette: palette.value, view: view.value, turn: turn.value, speed: speed.value,
  });
  function updateSnippet() {
    if (!$('export').open) return;
    message.textContent = '';
    snippet.value = PosableRoutine.embedCode(selected, settings());
  }
  $('export').ontoggle = updateSnippet;
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(snippet.value);
      message.textContent = 'HTML copied.';
    } catch {
      snippet.focus();
      snippet.select();
      message.textContent = 'HTML selected. Use Copy to put it on your clipboard.';
    }
  };
  function save(blob, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  $('save-script').onclick = () => {
    if (!source) {
      message.textContent = 'Copy dist/posable.js from the library folder.';
      return;
    }
    save(new Blob([source], { type: 'text/javascript' }), 'posable.js');
  };
  $('save-page').onclick = () => {
    if (!source) {
      message.textContent = 'This browser cannot copy the script. Use the HTML snippet below.';
      return;
    }
    const { name, steps } = player.getSolved().move;
    const html = PosableRoutine.routinePage(source, [{ ...selected, name, steps }], settings());
    save(new Blob([html], { type: 'text/html' }), fileStem() + '.html');
  };
  $('save-pose').onclick = () => {
    const image = document.createElement('canvas');
    const filename = fileStem() + '.png';
    Posable.renderFrameToCanvas(image, player.getSolved(), {
      width: 1600, height: 1200, dpr: 1, time: player.getTime(), look,
      palette: palette.value || null, view: view.value, azimuthOffsetDeg: turn.valueAsNumber,
    });
    image.toBlob(blob => {
      if (blob) save(blob, filename);
      else message.textContent = 'This browser could not save the image.';
    });
  };

  async function loadFile(file) {
    if (!file) return;
    const ticket = ++version;
    try {
      const text = await file.text();
      if (ticket !== version) return;
      const raw = JSON.parse(text);
      if (Array.isArray(raw?.moves) || Array.isArray(raw?.exercises)) throw new Error('Open a single move JSON file.');
      const move = Posable.normalizeMove(raw);
      if (move.schemaErrors.length) throw new Error(move.schemaErrors.join('\n'));
      const solved = Posable.solveMove(move);
      show(raw, solved, file.name);
      active = null;
      history.replaceState(null, '', '#local');
      $('move-title').scrollIntoView({ block: 'nearest' });
    } catch (error) {
      if (ticket === version) {
        showProblem(file.name + ' could not be opened. ' + error.message);
        problem.scrollIntoView({ block: 'nearest' });
      }
    }
  }
  const input = $('file');
  $('open').onclick = () => input.click();
  input.onchange = () => { loadFile(input.files[0]); input.value = ''; };
  document.addEventListener('dragover', e => {
    if (e.dataTransfer.types.includes('Files')) e.preventDefault();
  });
  document.addEventListener('drop', e => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    loadFile(e.dataTransfer.files[0]);
  });
  renderList();
  show(active, Posable.solveMove(Posable.normalizeMove(active)));
  if (Number.isFinite(Number(param('turn')))) setAngle(Number(param('turn')));
  if (param('move') && !matches(active, param('move'))) showProblem('Move not found. Showing ' + active.name + ' instead.');
})();
