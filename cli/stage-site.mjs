#!/usr/bin/env node
// build the public directory from an allowlist. require a new directory so
// a previous preview, source map or portfolio bundle can never hitch a ride.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT } from './library.mjs';

if (process.argv.length !== 3) throw Error('Usage: node cli/stage-site.mjs <new directory>');
const dest = resolve(process.argv[2]);
mkdirSync(dest);
copyFileSync(join(ROOT, 'LICENSE'), join(dest, 'LICENSE.txt'));
for (const dir of ['assets', 'dist']) mkdirSync(join(dest, dir));

const files = [
  'THIRD_PARTY_NOTICES.md',
  'dist/posable.js', 'dist/demo-moves.js', 'dist/demo-tools.js', 'dist/landing.js',
  'pages/assets/pose.svg', 'pages/assets/pages.css', 'pages/assets/figtree.css', 'pages/assets/figtree-OFL.txt',
  'pages/assets/header.js', 'pages/assets/downloads.js', 'pages/assets/baseline.js',
  'pages/before-after.css', 'pages/before-after.js', 'pages/docs.css',
  'pages/landing.css', 'pages/demo.css', 'pages/demo.js', 'pages/gallery.css', 'pages/gallery.js',
];
for (const file of files) copyFileSync(join(ROOT, file), join(dest, file.replace(/^pages\//, '')));

for (const name of ['index.html', 'demo.html', 'customize.html', 'looks.html', 'palettes.html', 'docs.html', 'before-after.html']) {
  const page = readFileSync(join(ROOT, 'pages', name), 'utf8')
    .replaceAll('src="../dist/', 'src="dist/')
    .replace('href="../THIRD_PARTY_NOTICES.md"', 'href="THIRD_PARTY_NOTICES.md"')
    .replace('href="../AUTHORING.md"', 'href="https://github.com/thatmike1/posable/blob/main/AUTHORING.md"')
    .replace('href="../LICENSE"', 'href="LICENSE.txt"');
  writeFileSync(join(dest, name), page);
}
console.log(join(dest, 'index.html'));
