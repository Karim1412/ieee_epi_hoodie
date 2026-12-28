import * as THREE from '../../vendor/three/three.module.min.js';
import { shape } from './garment.js';
// For browsers with hardware acceleration off, project the actual garment mesh with
// a perspective-correct depth buffer. P stores screen x, y, inverse depth and rim.
export function createRaster(canvas, source, maxSize) {
  const context = canvas.getContext('2d');
  const readMap = (image) =>
    image.data ?? image.tex.getContext('2d').getImageData(0, 0, 2048, 1024).data;
  let map = readMap(source);
  function setMap(image) {
    map = readMap(image);
  }
  const main = shape(false),
    lateral = shape(true),
    distant = shape('distant'),
    P = new Float32Array(main.attributes.position.count * 4);
  let width, height, result, depth, pixels;
  const view = new THREE.Matrix4(),
    combined = new THREE.Matrix4(),
    matrix = new THREE.Matrix4(),
    position = new THREE.Vector3(),
    rotation = new THREE.Quaternion(),
    euler = new THREE.Euler(),
    scale = new THREE.Vector3();
  let focal = 0;
  function resize(w, h, limit = maxSize) {
    const r = Math.min(globalThis.devicePixelRatio || 1, Math.min(limit, maxSize) / Math.max(w, h));
    width = canvas.width = Math.max(1, Math.round(w * r));
    height = canvas.height = Math.max(1, Math.round(h * r));
    depth = new Float32Array(width * height);
    result = context.createImageData(width, height);
    pixels = result.data;
  }
  function start(camera) {
    depth.fill(0);
    pixels.fill(0);
    focal = (height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    view.copy(camera.matrixWorldInverse);
  }
  function draw(x, y, z, yaw, pitch, roll, extra, film, rgb) {
    scale.set(extra ? 0.91 : 1, extra ? 0.975 : 1, extra ? 0.91 : 1);
    matrix.compose(
      position.set(x, y, z),
      rotation.setFromEuler(euler.set(pitch, yaw, roll)),
      scale,
    );
    const M = combined.multiplyMatrices(view, matrix).elements;
    if (
      M[14] > 1.55 ||
      Math.abs(M[12]) > 1.75 + (Math.abs(M[14]) * width) / (2 * focal) ||
      Math.abs(M[13]) > 1.8 + (Math.abs(M[14]) * height) / (2 * focal)
    )
      return;
    // Projected size in pixels governs LOD even when the viewport rotates.
    const extent = (2 * focal) / Math.max(0.01, -M[14]);
    const g = extra ? (extent < 195 ? distant : lateral) : film && extent < 180 ? lateral : main,
      xyz = g.attributes.position.array,
      nrm = g.attributes.normal.array,
      uv = g.attributes.uv.array,
      idx = g.index.array;
    const edgeGain = film ? (extra ? 81 : 45) : 29;
    const red = rgb[0] / 255,
      green = rgb[1] / 255,
      blue = rgb[2] / 255;
    for (let i = 0, p = 0; i < xyz.length; i += 3, p += 4) {
      let X = xyz[i],
        Y = xyz[i + 1],
        Z = xyz[i + 2];
      const vx = X * M[0] + Y * M[4] + Z * M[8] + M[12];
      const vy = X * M[1] + Y * M[5] + Z * M[9] + M[13];
      const vz = -(X * M[2] + Y * M[6] + Z * M[10] + M[14]);
      const k = 1 / vz,
        pix = focal * k;
      P[p] = width * 0.5 + vx * pix;
      P[p + 1] = height * 0.5 - vy * pix;
      P[p + 2] = k;
      X = nrm[i];
      Y = nrm[i + 1];
      Z = nrm[i + 2];
      const nx = M[0] * X + M[4] * Y + M[8] * Z,
        ny = M[1] * X + M[5] * Y + M[9] * Z,
        nz = M[2] * X + M[6] * Y + M[10] * Z;
      const f = Math.max(
        0,
        1 - Math.abs((nz * vz - nx * vx - ny * vy) / Math.sqrt(vx * vx + vy * vy + vz * vz)),
      );
      P[p + 3] = (f * f * edgeGain + (film ? Math.max(0, ny) * 12 : 0)) * k;
    }
    for (let i = 0; i < idx.length; i += 3) {
      let a = idx[i] * 4,
        b = idx[i + 1] * 4,
        c = idx[i + 2] * 4;
      const ax = P[a],
        ay = P[a + 1],
        az = P[a + 2],
        bx = P[b],
        by = P[b + 1],
        bz = P[b + 2],
        cx = P[c],
        cy = P[c + 1],
        cz = P[c + 2];
      if (az < 0 || bz < 0 || cz < 0 || az > 15 || bz > 15 || cz > 15) continue;
      const ux = bx - ax,
        uy = by - ay,
        vx = cx - ax,
        vy = cy - ay,
        d = ux * vy - uy * vx;
      if (d >= -0.0001) continue;
      const l = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        r = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)));
      const top = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
        bottom = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)));
      if (l > r || top > bottom) continue;
      const au = uv[a >> 1] * az,
        av = uv[(a >> 1) + 1] * az,
        bu = uv[b >> 1] * bz - au,
        bv = uv[(b >> 1) + 1] * bz - av,
        cu = uv[c >> 1] * cz - au,
        cv = uv[(c >> 1) + 1] * cz - av;
      const rim = P[a + 3],
        ru = P[b + 3] - rim,
        rv = P[c + 3] - rim,
        uz = bz - az,
        vz = cz - az;
      const du = vy / d,
        dv = -uy / d;
      for (let py = top; py <= bottom; py++) {
        let u = ((l - ax) * vy - (py - ay) * vx) / d,
          v = (ux * (py - ay) - uy * (l - ax)) / d;
        for (let px = l, k = py * width + l; px <= r; px++, k++, u += du, v += dv) {
          if (u < -0.0001 || v < -0.0001 || u + v > 1.0001) continue;
          const z = az + uz * u + vz * v;
          if (depth[k] > z) continue;
          depth[k] = z;
          const invZ = 1 / z;
          const tx = 2048 * (au + u * bu + v * cu) * invZ - 0.5;
          const ty = 1024 * (1 - (av + u * bv + v * cv) * invZ) - 0.5;
          const j = 4 * ((tx | 0) + 2048 * (ty | 0));
          const light = (rim + ru * u + rv * v) * invZ;
          const m = k * 4;
          if (extra) {
            pixels[m] = map[j] + red * light;
            pixels[m + 1] = map[j + 1] + green * light;
            pixels[m + 2] = map[j + 2] + blue * light;
          } else {
            // Bilinear filtering keeps the print stable while the camera moves.
            const fx = tx - (tx | 0),
              fy = ty - (ty | 0);
            const br = fx * fy,
              bl = fy - br,
              tr = fx - br,
              tl = 1 - bl - tr - br;
            const bottom = j + 8192;
            for (let ch = 0; ch < 3; ch++) {
              const value =
                map[j + ch] * tl +
                map[j + 4 + ch] * tr +
                map[bottom + ch] * bl +
                map[bottom + 4 + ch] * br;
              pixels[m + ch] = value + light * (ch === 0 ? red : ch === 1 ? green : blue);
            }
          }
          pixels[m + 3] = 255;
        }
      }
    }
  }
  function end() {
    context.putImageData(result, 0, 0);
  }
  return { resize, start, draw, end, setMap };
}
