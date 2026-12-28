import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coverage, makeDyeMap, tintCloth } from '../src/graphics/dye.js';
import { colours } from '../src/config.js';

test('paint excludes the chest mark, dark print details, zipper, and transparent edges', () => {
  assert.equal(coverage(1299, 346, 241, 241, 234), 0);
  assert.equal(coverage(355, 548, 8, 8, 9), 0);
  assert.equal(coverage(1136, 544, 14, 14, 14), 0);
  assert.equal(coverage(600, 789, 12, 14, 16), 1);
  assert.equal(makeDyeMap(new Uint8ClampedArray([18, 18, 18, 0]), 1)[0], 0);
});
test('dye keeps the weave and shadow detail, and can return to the original exactly', () => {
  const original = new Uint8ClampedArray([6, 6, 7, 255, 16, 16, 18, 255, 28, 28, 30, 255]);
  const map = makeDyeMap(original, 3);
  const dest = new Uint8ClampedArray(original.length);
  const previews = new Set();
  for (const colour of [...colours].reverse()) {
    tintCloth(original, map, colour.rgb, dest);
    assert.ok(dest[0] < dest[4] && dest[4] < dest[8]);
    previews.add(dest.toString());
  }
  assert.equal(previews.size, colours.length);
  assert.deepEqual(dest, original);
});
test('editable GLB offers all four materials and independent metal hardware', () => {
  const bytes = readFileSync(new URL('../models/ascent-hoodie.glb', import.meta.url));
  const scene = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  const type = 'KHR_materials_variants';
  assert.deepEqual(
    scene.extensions[type].variants.map((v) => v.name),
    colours.map((c) => c.name),
  );
  const mappings = scene.meshes[0].primitives[0].extensions[type].mappings;
  assert.equal(mappings.length, colours.length);
  for (const { material, variants } of mappings) {
    const index = scene.materials[material].pbrMetallicRoughness.baseColorTexture.index;
    assert.ok(scene.images[scene.textures[index].source]);
    assert.equal(variants[0], index);
  }
  for (const mesh of scene.meshes.slice(1)) assert.equal(mesh.primitives[0].extensions, undefined);
});
