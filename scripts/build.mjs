// The source tree works on GitHub Pages as-is. This optional release combines
// the JS and CSS requests and excludes developer tools and the offline GLB.
import { build, transform } from 'esbuild';
import { cp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'dist');
const read = (name) => readFile(join(root, name), 'utf8');
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);
let html = await read('index.html');

// Read the cascade order from the source page. This keeps both entry points in sync.
const links = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)];
const styles = links.map((link) => link[0].match(/href="([^"]+)"/)[1]);
if (!styles.length || !html.includes('src="./src/main.js"')) throw Error('Missing page entries');
const input = (await Promise.all(styles.map(read)))
  .join('\n')
  .replaceAll('../../assets/', './assets/');
const { code: css } = await transform(input, { loader: 'css', minify: true, target: 'es2020' });
const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'esm',
  target: 'es2020',
  legalComments: 'inline',
});
const js = outputFiles[0].contents;
const bundleName = 'ascent-' + hash(js) + '.js';
const stylesName = 'ascent-' + hash(css) + '.css';
for (const [i, link] of links.entries()) {
  html = html.replace(link[0], i === 0 ? `<link rel="stylesheet" href="./${stylesName}">` : '');
}
html = html.replace('src="./src/main.js"', `src="./${bundleName}"`);
html = html.replace(/<div id="localHint"[\s\S]*?<\/script>/, '');
if (/(?:src|href)="\.\/src\//.test(html)) throw Error('Unbundled source path in page');

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await Promise.all([
  cp(join(root, 'assets'), join(out, 'assets'), { recursive: true }),
  cp(join(root, 'vendor/three/THREE-LICENSE.txt'), join(out, 'THREE-LICENSE.txt')),
  writeFile(join(out, '.nojekyll'), ''),
  writeFile(join(out, 'index.html'), html),
  writeFile(join(out, bundleName), js),
  writeFile(join(out, stylesName), css),
]);
console.log(
  'Built dist/ with ' + styles.length + ' combined stylesheets and one JavaScript bundle.',
);
