// Look registry: the clean seam between Figure/Solver and visual rendering.
// Two built-in looks: "blocky" (default) and "round". Any custom Look adapter
// implementing { id, name, summary, palette, render(ctx, state) } can be registered.

import { blockyLook } from './blocky.js';
import { roundLook } from './round.js';
import { PALETTES, PALETTE_KEYS, getPalette, listPalettes, registerPalette } from './primitives.js';

export const DEFAULT_LOOK = 'blocky';

const registry = new Map([
  [blockyLook.id, blockyLook],
  [roundLook.id, roundLook],
]);

export function registerLook(look) {
  if (!look || !look.id || typeof look.render !== 'function') {
    throw new Error('Look must provide { id, render(ctx, state) }');
  }
  registry.set(look.id, look);
  return look;
}

export function getLook(id) {
  if (id && typeof id === 'object' && typeof id.render === 'function') return id;
  return registry.get(id) || registry.get(DEFAULT_LOOK);
}

export function listLooks() {
  return [...registry.values()];
}

export { DEFAULT_FACE, getFace, listFaces, registerFace } from './faces.js';
export { blockyLook, roundLook, PALETTES, PALETTE_KEYS, getPalette, listPalettes, registerPalette };
