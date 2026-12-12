// two custom moves share an id with Desk Break. keep both entries and use
// the custom version first, just like the stretching page.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

export function loadLibrary(root = ROOT) {
  const dbDir = join(root, 'moves', 'desk-break');
  const catalog = json(join(dbDir, 'catalog.json'));
  const local = [{ id: 'custom', name: 'Custom (Mike’s stretching)' }];
  // a comparison checkout can predate the strength exercises.
  if (existsSync(join(root, 'moves', 'strength'))) local.push({ id: 'strength', name: 'Strength' });
  const authored = local.flatMap(({ id }) => {
    const dir = join(root, 'moves', id);
    return readdirSync(dir).filter(name => name.endsWith('.json')).sort()
      .map(name => ({ ...json(join(dir, name)), category: id }));
  });
  return {
    attribution: catalog.attribution,
    categories: [...local, ...catalog.categories.map(({ id, name }) => ({ id, name }))],
    moves: [...authored, ...catalog.categories.flatMap(({ file }) => json(join(dbDir, file)).moves)],
  };
}

export function moveJSON(data) {
  // keep angles and lists of joint names on one line. only match simple
  // tokens between real newlines, never spaces or escapes inside a label.
  return JSON.stringify(data, null, 2).replace(
    /\[\n(?: +(?:-?\d[\d.e+-]*|"[\w-]+"),?\n)+ +\]/g,
    list => list.replace(/\s+/g, '').replaceAll(',', ', '),
  ) + '\n';
}

export function readMove(file, id) {
  const raw = json(file);
  const items = raw?.exercises ?? raw?.moves;
  if (!Array.isArray(items)) {
    if (id && id !== raw?.id) throw new Error(`Move id "${id}" not found in "${file}"`);
    return raw;
  }
  if (!id) throw new Error(`File "${file}" contains ${items.length} moves. Pass --id <move-id>`);
  const found = items.find((m) => m?.id === id || (m?.category && `${m.category}/${m.id}` === id));
  if (!found) throw new Error(`Move id "${id}" not found in "${file}"`);
  return found;
}

export function byId(moves, key) {
  const move = moves.find((m) => m.id === key || `${m.category}/${m.id}` === key);
  if (!move) throw new Error(`Unknown move "${key}"`);
  return move;
}

// a library id can be category-qualified. --id selects one entry from a file.
export function loadMove(key, id) {
  if (existsSync(key) || key.endsWith('.json')) return readMove(key, id);
  if (id) throw new Error('--id needs a category file');
  return byId(loadLibrary().moves, key);
}

// the renderer and checker agree on the time of a pose, even for custom beats.
export function sampleTime({ pose, via, time }, { poseTimes, duration }) {
  if (via !== undefined && pose === undefined) throw new Error('--via needs --pose to select a transition');
  if (pose !== undefined && time !== undefined) throw new Error('Choose --time or --pose');
  if (pose !== undefined) {
    if (!/^\d+$/.test(pose) || !poseTimes[Number(pose)]) {
      throw new Error('--pose must be a zero-based index from 0 to ' + (poseTimes.length - 1));
    }
    const selected = poseTimes[Number(pose)];
    if (via === undefined) return Math.min(selected.time, duration);
    const points = selected.via;
    if (!points?.length) throw new Error('Pose ' + pose + ' has no waypoints');
    if (!/^\d+$/.test(via) || !points[Number(via)]) {
      throw new Error('--via must be a zero-based index from 0 to ' + (points.length - 1));
    }
    return Math.min(points[Number(via)].time, duration);
  }
  if (time === undefined) return undefined;
  if (!time.trim() || !Number.isFinite(+time) || +time < 0 || +time > duration + 1e-4) {
    throw new Error('--time must be between 0 and ' + duration + ' seconds');
  }
  return Math.min(+time, duration);
}

export function stepCount(value) {
  if (value === undefined) return 1;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error('--substeps must be a positive integer');
  return n;
}

export function frameRate(value) {
  if (value === undefined) return undefined;
  const fps = Number(value);
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) throw new Error('--fps must be 1..120');
  return fps;
}
