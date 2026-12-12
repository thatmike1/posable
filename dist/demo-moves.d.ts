import type { Move } from './esm/index.js';
declare global {
  var POSABLE_MOVES: {
    attribution: { source: string; upstream: string; license: string; copyright: string };
    categories: { id: string; name: string }[];
    moves: (Move & { id: string; name: string; category: string })[];
  };
}
