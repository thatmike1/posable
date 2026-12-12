import type { Attribution, Move } from './esm/index.js';
declare global {
  var POSABLE_MOVES: {
    attribution: Attribution;
    categories: { id: string; name: string }[];
    moves: (Move & { id: string; name: string; category: string })[];
  };
}
