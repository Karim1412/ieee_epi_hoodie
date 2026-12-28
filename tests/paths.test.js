import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { images, photos, lighting, defaultLight } from '../src/config.js';

const root = new URL('../', import.meta.url);
const read = (url) => readFileSync(url, 'utf8');
const entry = new URL('index.html', root);
const page = read(entry);

function local(source, base = entry) {
  assert.ok(!source.startsWith('/') && !source.includes(':'), 'Use a relative URL for ' + source);
  const url = new URL(source, base);
  assert.ok(url.href.startsWith(root.href), 'Link escapes project root');
  assert.ok(statSync(url).isFile(), url.pathname);
  return url;
}

test('GitHub project URLs resolve for every script, stylesheet, font and image', () => {
  const refs = [...page.matchAll(/\b(?:href|src)="([^"#]+)"/g)].map((result) => local(result[1]));
  const sheets = refs.filter((url) => url.pathname.endsWith('.css'));
  assert.equal(sheets.length, 6);
  for (const file of sheets) {
    for (const match of read(file).matchAll(/url\(\s*['"]?([^#'")\s]+)/g)) local(match[1], file);
  }
  for (const name of Object.values(images)) assert.ok(statSync(local(name)).size > 0);
  for (const shot of photos) assert.ok(images[shot.source]);
});

test('browser imports resolve through checked-in modules without a package install', () => {
  const visited = new Set();
  function visit(module) {
    if (visited.has(module.href)) return;
    visited.add(module.href);
    const source = read(module);
    for (const match of source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)) {
      visit(local(match[1], module));
    }
  }
  visit(local('./src/main.js'));
  assert.ok(visited.has(new URL('vendor/three/three.core.min.js', root).href));
  assert.ok(visited.has(new URL('src/graphics/garment.js', root).href));
});

test('all component IDs are unique and all navigation targets exist', () => {
  const ids = Array.from(page.matchAll(/\sid="([^"]+)"/g), (match) => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const match of page.matchAll(/(?:data-go="|href="#|aria-controls=")([^"]+)"/g)) {
    assert.ok(ids.includes(match[1]), match[1]);
  }
  for (const id of ['home', 'film', 'summit', 'lookbook', 'product']) assert.ok(ids.includes(id));
});

test('each lighting choice has a style palette and a usable colour', () => {
  const css = read(local('./src/styles/base.css'));
  assert.ok(lighting.some((option) => option.key === defaultLight));
  for (const option of lighting) {
    assert.ok(
      css
        .replaceAll('"', '')
        .replaceAll("'", '')
        .includes('data-light=' + option.key),
    );
    assert.ok(
      option.rgb.length === 3 && option.rgb.every((channel) => channel >= 0 && channel <= 255),
    );
  }
});
