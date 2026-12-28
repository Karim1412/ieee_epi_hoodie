import { CanvasTexture, SRGBColorSpace } from '../../vendor/three/three.module.min.js';
import { smooth } from '../animation/easing.js';
import { colourById, product } from '../config.js';

// Atlas coordinates are in source pixels. Leave the three screen-printed panels,
// chest lettering, white wing tips and zipper hardware under the original light.
export function coverage(x, y, r, g, b) {
  if (Math.abs(x - 1136) < (y < 278 ? 11 : 6) && y >= 216) return 0;
  const graphic = x > 202 && x < 625 && y > 245 && y < 710;
  const label = x >= 1180 && x < 1354 && y >= 298 && y < 395;
  if (graphic && y < 596) {
    if (x > 220 && x < 335 && y > 344 - 0.17 * (x - 220)) return 0;
    if (x > 342 && x < 468 && y > 311 - 0.116 * (x - 342)) return 0;
    if (x > 478 && x < 592 && y > 330 - 0.175 * (x - 478)) return 0;
  }
  if (graphic || label) return 1 - smooth(22, 46, Math.max(r, g, b));
  return 1;
}

// A single-channel response map encodes incident light. Build once per resolution.
// A soft shoulder rolls off blue rim light, while the original weave stays visible.
const response = Float32Array.from(
  { length: 256 },
  (_, n) => (0.29 + 0.97 * (1 - Math.exp(-Math.pow(n / 12.7, 1.13)))) * (1 - smooth(43, 126, n)),
);

export function makeDyeMap(bytes, width, scale = 1) {
  const weights = new Uint8Array(bytes.length / 4);
  for (let i = 0, p = 0; p < weights.length; p++, i += 4) {
    if (bytes[i + 3] < 8) continue;
    const x = ((p % width) + 0.5) * scale;
    const y = (Math.floor(p / width) + 0.5) * scale;
    const r = bytes[i],
      g = bytes[i + 1],
      b = bytes[i + 2];
    const tone = (r * 3 + g * 4 + b) >> 3;
    const mask = coverage(x, y, r, g, b);
    if (!mask) continue;
    // The front, back and packshots were lit separately. Blend the diffuse
    // exposure across their joins before restoring the weave and the ink.
    let light = response[tone];
    if (x > 146 && x < 679 && y > 204 && y < 778) {
      const d = Math.max(Math.abs(x - 410) / 255, Math.abs(y - 486) / 283);
      light += (0.965 - light) * 0.92 * (1 - smooth(0.775, 1, d));
    } else if (x > 1138 && x < 1410 && y > 257 && y < 441) {
      const d = Math.max(Math.abs(x - 1265) / 127, Math.abs(y - 345) / 87);
      light += (0.968 - light) * 0.93 * (1 - smooth(0.62, 1, d));
    }
    weights[p] = Math.round(192 * mask * light);
  }
  return weights;
}

export function tintCloth(base, weights, rgb, dest) {
  if (!rgb) {
    dest.set(base);
    return;
  }
  const r = (rgb[0] - 16) / 192,
    g = (rgb[1] - 16) / 192,
    b = (rgb[2] - 18) / 192;
  for (let i = 0, p = 0; p < weights.length; p++, i += 4) {
    const v = weights[p];
    dest[i] = base[i] + r * v;
    dest[i + 1] = base[i + 1] + g * v;
    dest[i + 2] = base[i + 2] + b * v;
    dest[i + 3] = base[i + 3];
  }
}

// One reusable output texture per studio. The film always retains its black atlas.
// The GLB exporter passes a Node surface to the same functions.
export function createDyeStudio(source, surface = () => document.createElement('canvas')) {
  const { width, height } = source.tex;
  const base = source.tex.getContext('2d').getImageData(0, 0, width, height).data;
  let weights, output, ctx, finish;
  const original = { ...source, data: base };
  return function fabric(id) {
    const colour = colourById(id);
    if (!colour || id === product.defaultColour) return original;
    if (!weights) {
      const tex = surface();
      tex.width = width;
      tex.height = height;
      ctx = tex.getContext('2d');
      output = ctx.createImageData(width, height);
      weights = makeDyeMap(base, width);
      const texture = new CanvasTexture(tex);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      finish = { tex, texture, data: output.data };
    }
    tintCloth(base, weights, colour.rgb, output.data);
    ctx.putImageData(output, 0, 0);
    finish.texture.needsUpdate = true;
    return finish;
  };
}

// Each thumbnail is only 192 × 256. No full-resolution atlas is kept per bag line.
const thumbs = new Map();
export function paintSwatch(canvas, source, colour) {
  canvas.width = 192;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!thumbs.has(colour.id)) {
    context.drawImage(source.tex, 0, 0, 768, 1024, 0, 0, 192, 256);
    const img = context.getImageData(0, 0, 192, 256);
    if (colour.rgb) tintCloth(img.data, makeDyeMap(img.data, 192, 4), colour.rgb, img.data);
    thumbs.set(colour.id, img);
  }
  context.putImageData(thumbs.get(colour.id), 0, 0);
}
