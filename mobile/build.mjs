import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'dist');
await mkdir(path.join(out, 'data'), { recursive: true });
for (const name of ['styles.css', 'time-format.js', 'schedule-ui.js', 'i18n.js',
  'conferences.js', 'app.js', 'personal.js', 'catalog.js', 'catalog-ui.js']) {
  await copyFile(path.join(root, name), path.join(out, name));
}
// Native builds use system fonts and never need a network request to render.
const css = await readFile(path.join(out, 'styles.css'), 'utf8');
await writeFile(path.join(out, 'styles.css'), css.replace(/@import url\([^;]+;/g, ''));
for (const name of ['index.html', 'workshops.html']) {
  let html = await readFile(path.join(root, name), 'utf8');
  html = html.replace('width=device-width,initial-scale=1', 'width=device-width,initial-scale=1,viewport-fit=cover')
    .replace('<script defer src="app.js"></script><script defer src="personal.js"></script>', '<script defer src="native.js"></script>')
    .replace('</head>', '<link rel="stylesheet" href="mobile.css"></head>');
  await writeFile(path.join(out, name), html);
}
await copyFile(path.join(root, 'mobile/mobile.css'), path.join(out, 'mobile.css'));
await copyFile(path.join(root, 'data/sync-status.json'), path.join(out, 'data/sync-status.json'));
await build({ entryPoints: [path.join(root, 'mobile/native.mjs')], bundle: true,
  outfile: path.join(out, 'native.js'), format: 'iife', target: ['es2022'], legalComments: 'none' });
console.log('Mobile assets built in dist/ (bundled schedules work offline).');
