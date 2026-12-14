import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './library.mjs';

export const projectLicense = readFileSync(join(ROOT, 'LICENSE'), 'utf8').trimEnd();
export const projectNotice = `/*! Posable

${projectLicense}
*/`;

const notices = readFileSync(join(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8');
const notice = notices.match(/\x60{3}text\n([\s\S]*?)\x60{3}/)?.[1];
if (!notice) throw new Error('Missing Desk Break permission notice');

export function deskBreakNotice(parts) {
  return `/* third-party notice for the ${parts} derived from Desk Break
https://github.com/shlomorsh/desk-break

${notice}*/`;
}

export function deskBreakAttribution(attribution) {
  return { ...attribution, notice: notice.trimEnd() };
}

export function catalogParts({ moves, categories, attribution }) {
  // keep user data out of comments. escape HTML script delimiters even for external scripts,
  // so pasting the whole script inline is safe. preserve "__proto__" as an ordinary JSON key.
  const imported = moves.some(m => m.source === 'desk-break');
  const data = { attribution: imported ? deskBreakAttribution(attribution) : undefined, categories, moves };
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  const header = imported ? deskBreakNotice('move data') + '\n' : '';
  return { prefix: header + 'window.POSABLE_MOVES = ', json, suffix: ';\n' };
}

export function catalogScript(input, { withPlayer = false } = {}) {
  const { prefix, json, suffix } = catalogParts(input);
  const value = json.includes('"__proto__":') ? 'JSON.parse(' + JSON.stringify(json) + ')' : json;
  // a pack with the player already carries the project licence.
  return (withPlayer ? '' : projectNotice + '\n') + prefix + value + suffix;
}
