// use the same search in the offline library and in the authoring command.
// index once so we can reuse the cleaned names and cues as the user types.
function words(text) {
  return text.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function createSearch(moves) {
  const entries = moves.map(move => {
    const id = words(move.id);
    const name = words(move.name);
    const key = words(move.category + '/' + move.id);
    const support = move.support ?? (move.seated ? 'chair' : '');
    const tags = words([name, key, support, move.equipment].join(' '));
    const cues = (move.steps ?? []).map(text => ({ text, value: words(text) }));
    return { move, id, key, name, tags, cues };
  });
  return function search(query, category) {
    const term = words(query);
    const parts = term.split(' ');
    const matches = text => parts.every(part => text.includes(part));
    const results = [];
    for (const { move, id, key, name, tags, cues } of entries) {
      if (category && move.category !== category) continue;
      let rank, cue;
      if (!term || key === term || id === term || name === term) rank = 0;
      else if (tags.includes(term)) rank = 1;
      else if (matches(tags)) rank = 2;
      else {
        const phrase = cues.find(c => c.value.includes(term));
        const hit = phrase || cues.find(c => matches(c.value)) ||
          cues.find(c => matches(tags + ' ' + c.value));
        if (!hit) continue;
        cue = hit.text;
        rank = phrase ? 3 : 4;
      }
      results.push({ move, rank, cue });
    }
    // stable sorting keeps equally good matches in library order, including the two bird dogs.
    return results.sort((a, b) => a.rank - b.rank);
  };
}
