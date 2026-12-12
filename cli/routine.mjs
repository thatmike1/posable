export { createSearch } from './search.mjs';

// standalone HTML for a small selection of exercises. only the library and the
// serialized catalog enter script context. titles, instructions and IDs are text.
const escapeHTML = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const style = `
*{box-sizing:border-box}
body{margin:0 auto;padding:clamp(16px,5vw,56px);max-width:1120px;color:#362339;background:#fffafb;font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
h1,h2{margin:0;line-height:1.13;letter-spacing:-.03em;text-wrap:balance}
h1{font-size:clamp(30px,5vw,48px)}
h2{font-size:clamp(24px,3vw,32px)}
article{display:grid;grid-template-columns: minmax(0,1.3fr) minmax(0,1fr);align-items:center;gap:4%;padding:36px 0;border-top:1px solid #e8dae1}
aside,p{margin:12px 0 0;color:#884064;font-weight:650}
aside{color:#8e214c}
.watch{margin:0 0 12px}
ol{margin:16px 0 0;padding-left:1.4em}
li{padding-left:.2em;margin-bottom:.6em}
li::marker{font-weight:650;color:#944269}
nav{display:flex;flex-wrap:wrap;gap:0 24px;margin:12px 0 16px}
a{display:inline-flex;align-items:center;min-height:44px;color:#8e214c;text-underline-offset:4px;transition:color .15s}
a:hover,a:focus-visible{color:#38132d}
article:only-child{padding-top:0;border-top:0}
@media(max-width:720px){article{grid-template-columns:minmax(0,1fr);gap:18px;padding:24px 0}}
@media(prefers-reduced-motion:reduce){a{transition:none}}
`;

export function playerTag(move, options = {}) {
  const attrs = ['look', 'palette', 'view', 'turn', 'speed']
    .filter(key => options[key] != null && options[key] !== '')
    .map(key => ` ${key}="${escapeHTML(options[key])}"`).join('');
  const key = options.inline
    ? "'" + JSON.stringify(move).replace(/&/g, '&amp;').replace(/'/g, '&#39;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;') + "'"
    : '"' + escapeHTML(move.category + '/' + move.id) + '"';
  return `<posable-player${attrs} move=${key}></posable-player>`;
}

export function embedCode(move, options) {
  const caution = options.steps.filter(s => s.startsWith('!Watch only'))
    .map(s => '<p><strong>' + escapeHTML(s.slice(1)) + '</strong></p>\n').join('');
  return '<script src="posable.js"></script>\n' + caution + playerTag(move, options);
}

export function routinePage(script, moves, options) {
  const { title } = options;
  if (/<\/script|<!--/i.test(script)) throw new Error('Unexpected HTML delimiter in script');
  const multiple = moves.length > 1 || !!title;
  const heading = title || (multiple ? 'Exercises' : moves[0].name);
  const links = moves.map((m, i) => `<a href="#move-${i + 1}">${escapeHTML(m.name)}</a>`);
  const nav = moves.length > 1 ? '<nav aria-label="Exercises">' + links.join('') + '</nav>' : '';
  const articles = moves.map((move, i) => {
    const { name, amount, steps = [] } = move;
    const watch = steps.filter(s => s.startsWith('!Watch only')).map(s => `<aside class="watch">${escapeHTML(s.slice(1))}</aside>`);
    const notes = steps.filter(s => s.startsWith('!') && !s.startsWith('!Watch only')).map(s => `<aside>${escapeHTML(s.slice(1))}</aside>`);
    const cues = steps.filter(s => !s.startsWith('!')).map(s => `<li>${escapeHTML(s)}</li>`);
    const tag = multiple ? 'h2' : 'h1';
    return `<article id="move-${i + 1}">
<div>${watch.join('')}${playerTag(move, options)}</div>
<div><${tag}>${escapeHTML(name)}</${tag}>
${amount ? '<p>' + escapeHTML(amount) + '</p>' : ''}
${notes.join('')}
${cues.length ? '<ol>' + cues.join('') + '</ol>' : ''}</div>
</article>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHTML(heading)}</title>
<style>${style}</style>
<script>${script}</script>
</head><body><main>
${multiple ? '<h1>' + escapeHTML(heading) + '</h1>' : ''}${nav}
${articles.join('\n')}
</main></body></html>\n`;
}
