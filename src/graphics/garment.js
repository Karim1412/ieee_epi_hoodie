import * as THREE from '../../vendor/three/three.module.min.js';
import { smooth, clamp, mix } from '../animation/easing.js';
import { body, arm, hood, interpolate, exp } from './pattern.js';

// Full studio geometry, nearby rail garments and distant silhouettes share UVs.
let fine, coarse, distant;
export function shape(lod = false) {
  const far = lod === 'distant';
  if (far && distant) return distant;
  if (lod && !far && coarse) return coarse;
  if (!lod && fine) return fine;
  const positions = [],
    indices = [],
    uvs = [],
    colors = [];
  function surface(rows, kind, side, cols, n) {
    const isArm = kind === 'arm',
      isHood = kind === 'hood';
    cols = far ? (isArm ? 3 : 4) : lod ? Math.max(5, Math.round(cols / 5)) : cols;
    n = lod ? Math.max(7, Math.round(n / 5)) : n;
    for (const face of [1, -1]) {
      const first = positions.length / 3;
      const hset = new Set(
        rows.filter((_, i) => !far || i % 3 === 0 || i === rows.length - 1).map((r) => r[0]),
      );
      if (!lod) for (let j = 0; j <= n; j++) hset.add(mix(rows[0][0], rows.at(-1)[0], j / n));
      const stack = [...hset].sort((a, b) => a - b);
      for (let j = 0; j < stack.length; j++) {
        const h = stack[j],
          rx = interpolate(rows, h, 1),
          rz = interpolate(rows, h, 2),
          cx = side * interpolate(rows, h, 3),
          cz = interpolate(rows, h, 4);
        const maxV = cols + 1;
        for (let i = 0; i <= cols; i++) {
          const a = (i / cols - 0.5) * Math.PI,
            s = Math.sin(a),
            c = Math.max(0, Math.cos(a));
          let x = cx + rx * s,
            y = h,
            dz = rz * Math.pow(c, isArm ? 0.96 : 0.73);
          let u = x,
            v = h,
            shade = 1,
            edge = 1 - c;
          if (isArm) {
            const folds = smooth(500, 810, h) * (1 - smooth(858, 891, h));
            const wave =
              Math.sin(h * 0.105 + s * 1.48 + side) + 0.46 * Math.sin(h * 0.17 - s * 2 + side);
            dz += c * folds * 9 * wave;
            x += folds * wave * 3.45 * s;
            y += exp((h - 336) / 45) * (-side * s * 30) + folds * s * 7;
            dz += c * 1.4 * Math.sin(h * 0.057 + side * 4 + s * 2);
            x += side * Math.max(0, (h - 373) / 28) * 0.42;
            shade *= 0.78 + 0.22 * smooth(-0.75, 0.65, side * s);
            if (h > 880) dz += Math.sin(s * 28) * 0.5 * c;
          } else if (isHood) {
            const g = exp((h - 145) / 66);
            dz +=
              c * (Math.cos(0.103 * h + 2.1 * s) * 4.5 * g + 2.4 * Math.sin(6 * s)) * Math.abs(s);
            if (face === -1) {
              dz -= c * 44 * exp((h - 105) / 61);
              shade *= 0.77;
            } else dz -= c * 2.8 * exp(x / 6);
            if (h < 88) v = Math.max(v, 70 + Math.pow(s, 6) * 20);
            u *= 0.957;
          } else {
            const lower = exp((h - 787) / 94),
              outside = smooth(114, 228, Math.abs(x));
            const wrinkles =
              lower * (Math.sin(0.055 * h + 0.025 * x) + 0.35 * Math.sin(0.105 * h + 0.02 * x)) * 6;
            dz +=
              c *
              (wrinkles +
                outside * 6 * Math.sin(0.048 * h + 0.04 * x) +
                3 * Math.sin(x * 0.05 + h * 0.009));
            if (face === -1) {
              dz +=
                c *
                (exp(x / 7) * 4.0 +
                  smooth(573, 600, h) *
                    (1 - smooth(820, 865, h)) *
                    6 *
                    (1 - smooth(144, 191, Math.abs(x))));
              if (h > 850) u *= 0.986;
            } else {
              shade *= 1 - 0.22 * exp((h - 251) / 65) * exp(x / 166);
              u += 3;
            }
            shade *= 1 - 0.17 * outside;
            if (h > 880) dz += Math.sin(x * 0.73) * 0.5 * c;
            v = Math.min(v, 946);
          }
          const z = cz + face * dz;
          let px = face === 1 ? 400 + u : 1136 - u;
          if (isArm) {
            // Cylindrical sleeve projection stays continuous around the outer seam.
            const arc = Math.atan2(face * c, side * s);
            px = 1537 + 509 * (0.5 + arc / (2 * Math.PI));
            v = h;
          }
          const light = shade * (1 - 0.26 * edge);
          positions.push(x / 450, (508 - y) / 450, z / 450);
          uvs.push(px / 2048, 1 - v / 1024);
          colors.push(light, light, light);
          if (i < cols && j < stack.length - 1) {
            const A = first + j * maxV + i,
              B = A + 1,
              C = A + maxV,
              D = C + 1;
            if (face === 1) indices.push(A, C, B, B, C, D);
            else indices.push(A, B, C, B, D, C);
          }
        }
      }
    }
  }
  surface(body, 'body', 0, 54, 67);
  for (const sign of [-1, 1]) surface(arm, 'arm', sign, 31, 52);
  surface(hood, 'hood', 0, 38, 22);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const norm = g.attributes.normal,
    acc = new Map();
  for (let i = 0; i < norm.count; i++) {
    const id = [0, 1, 2].map((j) => Math.round(positions[3 * i + j] * 10000)).join(',');
    if (acc.has(id)) {
      const k = acc.get(id);
      const mean = new THREE.Vector3()
        .fromBufferAttribute(norm, i)
        .add(new THREE.Vector3().fromBufferAttribute(norm, k))
        .normalize();
      norm.setXYZ(i, mean.x, mean.y, mean.z);
      norm.setXYZ(k, mean.x, mean.y, mean.z);
    } else acc.set(id, i);
  }
  if (far) distant = g;
  else if (lod) coarse = g;
  else fine = g;
  return g;
}
export function makeJacket(asset, lod = false) {
  const mat = lod
    ? new THREE.MeshLambertMaterial({
        map: asset.texture,
        vertexColors: true,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        map: asset.texture,
        vertexColors: true,
        roughness: 0.91,
        metalness: 0.025,
        side: THREE.DoubleSide,
      });
  const obj = new THREE.Mesh(shape(lod), mat);
  if (!lod) {
    const steel = new THREE.MeshStandardMaterial({
      color: 0xadbbc7,
      metalness: 0.62,
      roughness: 0.41,
    });
    const seam = new THREE.MeshStandardMaterial({ color: 0x1b1e20, roughness: 0.89 });
    const lines = [];
    for (let y = 218; y <= 943; y += 5)
      lines.push(new THREE.Vector3(0, (508 - y) / 450, -(interpolate(body, y, 2) + 7) / 450));
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lines), 140, 0.0098, 7, false);
    const zipper = new THREE.Mesh(tube, seam);
    obj.add(zipper);
    const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.004, 0.008), steel, 145);
    for (let i = 0; i < 145; i++)
      teeth.setMatrixAt(
        i,
        new THREE.Matrix4().setPosition((i % 2 ? 1 : -1) * 0.002, lines[i].y, lines[i].z - 0.008),
      );
    obj.add(teeth);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0031, 8, 28), steel);
    loop.scale.y = 2.55;
    loop.position.set(0, 0.566, -0.291);
    obj.add(loop);
  }
  return obj;
}
