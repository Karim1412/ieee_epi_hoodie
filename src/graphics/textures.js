import * as THREE from '../../vendor/three/three.module.min.js';
import { smooth, clamp, mix } from '../animation/easing.js';
import { arm, interpolate, exp } from './pattern.js';
import { images } from '../config.js';

async function bitmap(key) {
  const img = new Image();
  img.src = images[key];
  await img.decode();
  return img;
}

// The browser and the GLB exporter use the same projection math.
// The exporter supplies a Node canvas and a local image reader.
export async function bakeFabric({
  load = bitmap,
  surface = () => document.createElement('canvas'),
  Outline = Path2D,
} = {}) {
  const [coat, back, front, profile] = await Promise.all([
    load('ascent'),
    load('back'),
    load('front'),
    load('profile'),
  ]);
  // Project the actual campaign artwork on the back and left chest of the 3D model.
  const tex = surface();
  tex.width = 2048;
  tex.height = 1024;
  const draw = tex.getContext('2d', { willReadFrequently: true });
  draw.drawImage(coat, 0, 0);
  draw.save();
  draw.clip(new Outline('M209 330 L314 309 490 295 583 249 617 300 612 712 206 712Z'));
  draw.drawImage(back, 362, 442, 420, 457, 207, 253, 409, 443);
  draw.restore();
  draw.drawImage(front, 616, 500, 170, 91, 1183, 299, 166, 91);
  // Bake one sleeve onto a continuous cylinder. The profile supplies the outside
  // of the arm while the two orthographic studio views supply its front and back.
  const aux = surface();
  aux.width = 1024;
  aux.height = 1536;
  const ref = aux.getContext('2d');
  ref.drawImage(profile, 0, 0);
  const profileRGB = ref.getImageData(0, 0, 1024, 1536).data;
  const garmentRGB = draw.getImageData(0, 0, 1536, 1024).data;
  const strip = draw.createImageData(512, 1024);
  for (let row = 0; row < 1024; row++) {
    const h = clamp(row, 192, 952),
      radius = interpolate(arm, h, 1),
      cx = interpolate(arm, h, 3);
    const sy = Math.round(h > 886 ? 1392 + (h - 886) * 1.59 : 184 + (h - 192) * 1.74);
    const sw = 78 + 28 * exp((h - 480) / 148) - 10 * smooth(520, 800, h) - 21 * smooth(850, 900, h);
    const center = 515 - 18 * smooth(216, 825, h);
    for (let col = 0; col < 512; col++) {
      const theta = (col / 511 - 0.5) * 2 * Math.PI,
        front = theta < 0,
        side = Math.cos(theta);
      const sx = center + sw * Math.sin(theta) * (0.72 + 0.28 * smooth(192, 292, h));
      // Sample the inner sleeve continuously around the arm instead of
      // stretching a single dark texel across the inside of each fold.
      const sc = cx + radius * (side < 0 ? side * 0.63 : Math.min(0.73, side));
      const angle = smooth(0.3, 0.82, side);
      const coatIndex = 4 * (1536 * Math.min(941, h) + Math.round(front ? 1136 + sc : 400 + sc));
      const profileIndex = 4 * (sy * 1024 + Math.round(sx)),
        target = 4 * (row * 512 + col);
      const inner =
        (1 - smooth(-0.72, -0.05, side)) * smooth(305, 443, h) * (1 - smooth(872, 896, h));
      const q = Math.max(angle * smooth(185, 240, h), inner * 0.91);
      for (let chan = 0; chan < 3; chan++) {
        const studio = garmentRGB[coatIndex + chan],
          outer = profileRGB[profileIndex + chan];
        strip.data[target + chan] = mix(studio, outer * (0.84 - 0.12 * inner), q);
      }
      strip.data[target + 3] = 255;
    }
  }
  draw.putImageData(strip, 1536, 0);
  const texture = new THREE.CanvasTexture(tex);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { tex, texture };
}

let cached;
export function getFabric() {
  if (!cached) {
    cached = bakeFabric().catch((error) => {
      cached = undefined;
      console.error('Could not load the hoodie textures.', error);
      return null;
    });
  }
  return cached;
}
