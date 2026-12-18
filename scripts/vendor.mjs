// Copies third-party libraries and fonts from node_modules into docs/ so the
// slides work offline and from any static host (no CDN at presentation time).
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const nm = path.join(root, 'node_modules');
const site = path.join(root, 'docs');

const copies = [
  ['gsap/dist/gsap.min.js', 'vendor/gsap.min.js'],
  ['matter-js/build/matter.min.js', 'vendor/matter.min.js'],
  ['pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css', 'fonts/pretendard/pretendard.css'],
  ['pretendard/dist/web/variable/woff2-dynamic-subset', 'fonts/pretendard/woff2-dynamic-subset'],
  ['@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2', 'fonts/space-grotesk-latin-wght.woff2'],
  ['@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2', 'fonts/jetbrains-mono-400.woff2'],
  ['@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2', 'fonts/jetbrains-mono-700.woff2'],
  ['@fontsource-variable/space-grotesk/LICENSE', 'fonts/LICENSE-space-grotesk.txt'],
  ['@fontsource/jetbrains-mono/LICENSE', 'fonts/LICENSE-jetbrains-mono.txt'],
];

for (const [from, to] of copies) {
  const src = path.join(nm, from);
  const dst = path.join(site, to);
  if (!fs.existsSync(src)) {
    console.warn('skip (missing):', from);
    continue;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
  console.log('copied', to);
}
