// Generate an editable glTF 2.0 turntable from the website's actual mesh and atlas.
// This optional file is independent of the browser animation.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import * as T from '../vendor/three/three.module.min.js';
import { createDyeStudio } from '../src/graphics/dye.js';
import { images, colours, product } from '../src/config.js';
import { makeJacket } from '../src/graphics/garment.js';
import { bakeFabric } from '../src/graphics/textures.js';
const root = new URL('../', import.meta.url);
const atlas = await bakeFabric({
  load: (key) => loadImage(fileURLToPath(new URL(images[key], root))),
  surface: () => createCanvas(1, 1),
  Outline: Path2D,
});
const hoodie = makeJacket(atlas);
const output = {
  asset: { version: '2.0', generator: 'IEEE EPI SB Ascent model export' },
  scene: 0,
  scenes: [{ name: 'Ascent', nodes: [0] }],
  nodes: [{ name: 'Ascent Zip-Up', children: [] }],
  meshes: [],
  accessors: [],
  bufferViews: [],
  materials: [],
  textures: [{ source: 0 }],
  images: [],
  animations: [],
  buffers: [],
};
const variantType = 'KHR_materials_variants';
output.extensionsUsed = [variantType];
output.extensions = { [variantType]: { variants: colours.map(({ name }) => ({ name })) } };
const fabric = createDyeStudio(atlas, () => createCanvas(1, 1));
const parts = [];
let offset = 0;
function addView(bytes, target) {
  const view = { buffer: 0, byteOffset: offset, byteLength: bytes.byteLength };
  if (target) view.target = target;
  const pad = (4 - (bytes.length % 4)) % 4;
  parts.push(bytes, Buffer.alloc(pad));
  offset += bytes.length + pad;
  return output.bufferViews.push(view) - 1;
}
function data(values, n, options = {}) {
  const array = options.index ? new Uint32Array(values) : new Float32Array(values);
  if (!array.every(Number.isFinite)) throw Error('Non-finite model data');
  const accessor = {
    bufferView: addView(Buffer.from(array.buffer), options.target),
    componentType: options.index ? 5125 : 5126,
    count: array.length / n,
    type: ['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'][n],
  };
  if (options.bounds) {
    accessor.min = Array(n).fill(Infinity);
    accessor.max = Array(n).fill(-Infinity);
    array.forEach((v, i) => {
      accessor.min[i % n] = Math.min(accessor.min[i % n], v);
      accessor.max[i % n] = Math.max(accessor.max[i % n], v);
    });
  }
  return output.accessors.push(accessor) - 1;
}
output.images.push({
  name: 'Ascent textile atlas',
  mimeType: 'image/png',
  bufferView: addView(atlas.tex.toBuffer('image/png')),
});
function exportPart(mesh, name, cloth) {
  const geom = mesh.geometry,
    attr = geom.attributes,
    pos = [],
    normals = [],
    uv = [],
    colors = [],
    indices = [];
  const world = new T.Matrix4(),
    instance = new T.Matrix4(),
    normal = new T.Matrix3(),
    v = new T.Vector3();
  mesh.updateMatrix();
  for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
    if (mesh.isInstancedMesh) mesh.getMatrixAt(k, instance);
    world.multiplyMatrices(mesh.matrix, instance);
    normal.getNormalMatrix(world);
    const base = pos.length / 3;
    for (let i = 0; i < attr.position.count; i++) {
      v.fromBufferAttribute(attr.position, i).applyMatrix4(world);
      pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normal);
      if (v.lengthSq() < 1e-8) v.set(0, 1, 0);
      normals.push(v.x, v.y, v.z);
      if (cloth) {
        uv.push(attr.uv.getX(i), 1 - attr.uv.getY(i));
        colors.push(attr.color.getX(i), attr.color.getY(i), attr.color.getZ(i));
      }
    }
    for (const item of geom.index.array) indices.push(item + base);
  }
  const attributes = {
    POSITION: data(pos, 3, { bounds: true, target: 34962 }),
    NORMAL: data(normals, 3, { target: 34962 }),
  };
  const mat = mesh.material;
  const pbr = {
    baseColorFactor: [mat.color.r, mat.color.g, mat.color.b, 1],
    roughnessFactor: mat.roughness,
    metallicFactor: mat.metalness,
  };
  if (cloth) {
    attributes.TEXCOORD_0 = data(uv, 2, { target: 34962 });
    attributes.COLOR_0 = data(colors, 3, { target: 34962 });
    pbr.baseColorTexture = { index: 0 };
  }
  const material =
    output.materials.push({
      name: name + ' finish',
      doubleSided: cloth,
      pbrMetallicRoughness: pbr,
    }) - 1;
  const primitive = {
    attributes,
    indices: data(indices, 1, { index: true, target: 34963 }),
    material,
  };
  if (cloth) {
    // The default material also works in readers that ignore optional glTF extensions.
    const mappings = colours.map(({ id, name }, index) => {
      if (id === product.defaultColour) return { material, variants: [index] };
      const bytes = fabric(id).tex.toBuffer('image/jpeg', 95);
      const image =
        output.images.push({ name, mimeType: 'image/jpeg', bufferView: addView(bytes) }) - 1;
      const uvIndex = output.textures.push({ source: image }) - 1;
      const next =
        output.materials.push({
          name: 'Hoodie / ' + name,
          doubleSided: true,
          pbrMetallicRoughness: { ...pbr, baseColorTexture: { index: uvIndex } },
        }) - 1;
      return { material: next, variants: [index] };
    });
    primitive.extensions = { [variantType]: { mappings } };
  }
  const id = output.meshes.push({ name, primitives: [primitive] }) - 1;
  output.nodes[0].children.push(output.nodes.push({ name, mesh: id }) - 1);
}
exportPart(hoodie, 'Hoodie', true);
hoodie.children.forEach((m, i) =>
  exportPart(m, ['Zipper tape', 'Zipper teeth', 'Zipper pull'][i], false),
);
const t = [],
  rotations = [];
for (let i = 0; i <= 16; i++) {
  const angle = (Math.PI * i) / 16;
  t.push(i * 0.75);
  rotations.push(0, Math.sin(angle), 0, Math.cos(angle));
}
output.animations.push({
  name: 'Ascent 360',
  channels: [{ sampler: 0, target: { node: 0, path: 'rotation' } }],
  samplers: [
    { input: data(t, 1, { bounds: true }), output: data(rotations, 4), interpolation: 'LINEAR' },
  ],
});
output.buffers.push({ byteLength: offset });
const json = Buffer.from(JSON.stringify(output), 'utf8');
const jsonPadded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const header = (values) => {
  const b = Buffer.alloc(4 * values.length);
  values.forEach((v, i) => b.writeUInt32LE(v, 4 * i));
  return b;
};
const result = Buffer.concat([
  header([0x46546c67, 2, 28 + jsonPadded.length + offset]),
  header([jsonPadded.length, 0x4e4f534a]),
  jsonPadded,
  header([offset, 0x004e4942]),
  ...parts,
]);
mkdirSync(new URL('models/', root), { recursive: true });
writeFileSync(new URL('models/ascent-hoodie.glb', root), result);
console.log(
  'Exported models/ascent-hoodie.glb with four mesh parts, material variants and a 12-second turntable.',
);
