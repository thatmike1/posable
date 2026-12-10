// Look registry: the clean seam between Figure/Solver and visual rendering.
// Any Look adapter implementing { id, name, summary, palette, render(ctx, state) }
// can be swapped in without changing moves, skeleton, solver, or player.

import { inkLook } from './ink.js';
import { facetLook } from './facet.js';
import { chalkLook } from './chalk.js';

const registry = new Map([
  [inkLook.id, inkLook],
  [facetLook.id, facetLook],
  [chalkLook.id, chalkLook],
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
  return registry.get(id) || registry.get('ink');
}

export function listLooks() {
  return [...registry.values()];
}

export { inkLook, facetLook, chalkLook };
