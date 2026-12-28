import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera } from '../vendor/three/three.module.min.js';
import { shape, makeJacket } from '../src/graphics/garment.js';
import { createRaster } from '../src/graphics/software-renderer.js';
import { smooth } from '../src/animation/easing.js';

test('the camera transition clamps outside its interval and moves monotonically', () => {
  assert.equal(smooth(2, 6, -1), 0);
  assert.equal(smooth(2, 6, 4), 0.5);
  assert.equal(smooth(2, 6, 9), 1);
  for (let n = 0; n < 60; n++) assert.ok(smooth(2, 6, n / 10) <= smooth(2, 6, (n + 1) / 10));
});

test('all three levels of garment detail have valid indices, normals, colours and texture coordinates', () => {
  for (const coarse of ['distant', true, false]) {
    const mesh = shape(coarse);
    const count = mesh.attributes.position.count;
    assert.ok(count > (coarse === 'distant' ? 200 : 1000));
    for (const name of ['position', 'normal', 'color', 'uv']) {
      const attribute = mesh.getAttribute(name);
      assert.equal(attribute.count, count);
      assert.ok(attribute.array.every(Number.isFinite));
    }
    assert.ok(mesh.attributes.uv.array.every((n) => n >= 0 && n <= 1));
    assert.equal(mesh.index.count % 3, 0);
    assert.ok(mesh.index.array.every((n) => n < count));
    assert.equal(shape(coarse), mesh);
  }
  assert.ok(shape(true).index.count < shape(false).index.count / 5);
  assert.ok(shape('distant').index.count < shape(true).index.count / 3);
});

test('lower detail meshes retain the silhouette and scene placement', () => {
  const reference = shape(false);
  reference.computeBoundingBox();
  for (const level of [true, 'distant']) {
    const mesh = shape(level);
    mesh.computeBoundingBox();
    for (const boundary of ['min', 'max'])
      assert.ok(mesh.boundingBox[boundary].distanceTo(reference.boundingBox[boundary]) < 0.04);
  }
});

test('the studio hoodie includes the tape, instanced teeth and pull', () => {
  const jacket = makeJacket({ texture: null });
  assert.equal(jacket.children.length, 3);
  assert.ok(jacket.children[1].isInstancedMesh);
  assert.equal(jacket.children[1].count, 145);
  assert.equal(makeJacket({ texture: null }, true).children.length, 0);
});

test('the software fallback draws a narrower silhouette when turned sideways', () => {
  const texture = new Uint8ClampedArray(2048 * 1024 * 4).fill(100);
  const source = { tex: { getContext: () => ({ getImageData: () => ({ data: texture }) }) } };
  let drawn;
  const context = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }),
    putImageData: (img) => {
      drawn = img.data;
    },
  };
  const renderer = createRaster({ getContext: () => context }, source, 120);
  renderer.resize(120, 120);
  const camera = new PerspectiveCamera(29, 1, 0.05, 45);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  const pixels = (yaw) => {
    renderer.start(camera);
    renderer.draw(0, 0, 0, yaw, 0, 0, false, false, [80, 170, 250]);
    renderer.end();
    let count = 0;
    for (let i = 3; i < drawn.length; i += 4) if (drawn[i]) count++;
    return count;
  };
  const front = pixels(Math.PI),
    side = pixels(Math.PI / 2);
  assert.ok(side > 100 && front > side * 1.5);
});

test('the GLB contains a textured hoodie and a twelve second rotation', () => {
  const bytes = readFileSync(new URL('../models/ascent-hoodie.glb', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const data = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.equal(data.meshes.length, 4);
  assert.equal(data.images[0].mimeType, 'image/png');
  assert.equal(data.animations[0].channels[0].target.path, 'rotation');
  const time = data.accessors[data.animations[0].samplers[0].input];
  assert.deepEqual(time.max, [12]);
});
