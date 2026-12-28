import * as T from '../../vendor/three/three.module.min.js';
import { gl } from '../graphics/webgl.js';
import { vertexShader, fragmentShader } from '../graphics/eagle-shaders.js';
import { createProjection } from '../graphics/software-optics.js';
import { smooth, clamp } from './easing.js';
import { eyes } from './optics.js';

const sq = (x) => x * x;
// The bill, crown, brow ridges and recessed sockets share one depth field.
export function relief(u, h) {
  const a = Math.abs(u - 0.509);
  const dome = Math.sqrt(Math.max(0.01, 1 - sq(a / 0.37) - sq((h - 0.403) / 0.57)));
  const bump = (cx, cy, rx, ry) => Math.exp(-sq((a - cx) / rx) - sq((h - cy) / ry));
  return (
    0.24 * dome +
    0.123 * bump(0, 0.493, 0.047, 0.136) +
    0.049 * bump(0, 0.625, 0.024, 0.071) +
    0.036 * bump(0.146, 0.269, 0.1, 0.049) -
    0.032 * bump(0.126, 0.339, 0.051, 0.042) +
    0.022 * bump(0.21, 0.52, 0.13, 0.07) +
    0.028 * bump(0.145, 0.724, 0.094, 0.23)
  );
}
function pose(t, x, y, b, gx, gy) {
  const sway = Math.sin(t * 0.72) * 0.013 + Math.sin(t * 1.48) * 0.006;
  const yaw = x * 0.326 + b * sway;
  const pitch = y * 0.209 + b * Math.sin(t * 0.69) * 0.021;
  const roll = Math.sin(t * 0.44) * 0.012 * b - x * 0.04;
  const blink = b * (1 - smooth(0.008, 0.099, Math.abs(((t + 1.4) % 6.75) - 4.85)));
  const glance = b * (smooth(0.04, 0.15, t % 5.72) - smooth(0.42, 0.67, t % 5.72));
  return {
    yaw,
    pitch,
    roll,
    blink,
    dx: gx * 0.0072 + 0.0016 * glance + b * 0.00054 * Math.sin(t * 1.2),
    dy: gy * 0.0065 + b * 0.0011 * Math.cos(t * 0.9),
    lift: b * Math.sin(t * 1.63) * 0.0028,
  };
}

function softwareBird(canvas, source) {
  const surface = createProjection(canvas, source, 860);
  const cols = 152,
    rows = 116;
  const depths = Float32Array.from({ length: (cols + 1) * (rows + 1) }, (_, n) =>
    relief((n % (cols + 1)) / cols, Math.floor(n / (cols + 1)) / rows),
  );
  function depth(u, v) {
    const x = clamp(u) * (cols - 0.0001),
      y = clamp(v) * (rows - 0.0001);
    const i = (x | 0) + (cols + 1) * (y | 0),
      j = i + cols + 1;
    return (
      (depths[i] + (depths[i + 1] - depths[i]) * (x % 1)) * (1 - (y % 1)) +
      (depths[j] + (depths[j + 1] - depths[j]) * (x % 1)) * (y % 1)
    );
  }
  function draw(t, x, y, b, gx, gy) {
    const { yaw, pitch, roll, blink, dx, dy, lift } = pose(t, x, y, b, gx, gy);
    const sy = Math.sin(yaw),
      cy = Math.cos(yaw) - 1,
      sp = Math.sin(pitch),
      cp = Math.cos(pitch) - 1;
    surface.draw((u, v, p) => {
      const head = (1 - smooth(0.5, 0.91, v)) * (1 - smooth(0.32, 0.48, Math.abs(u - 0.51)));
      let qx = u,
        qy = v;
      // Invert the depth displacement by fixed-point iteration.
      for (let i = 0; i < 3; i++) {
        const z = depth(qx, qy) - 0.145,
          px = ((qx - 0.5) * 4) / 3,
          py = 0.5 - qy;
        qx = u - 0.75 * head * (px * cy + z * sy - roll * py);
        qy = v + head * (py * cp - z * sp + roll * px + lift);
      }
      const eye = qx > 0.51 ? eyes.right : eyes.left;
      const a = ((qx - eye.u) * 4) / 3,
        c = qy - eye.v;
      const rim = 1 - smooth(0.023, 0.041, Math.sqrt(a * a + c * c));
      const exposed = rim * smooth(-0.004, 0.003, c + 0.66 * eye.sign * a + 0.005);
      const lid = blink * exposed * (1 - smooth(-0.003, 0.006, c - 0.055 * blink + 0.007));
      p.u = qx - exposed * dx;
      p.v = qy - exposed * dy;
      p.light = (1 + 0.21 * (qx - 0.5) * x + 0.02 * b * Math.sin(t * 0.7)) * (1 - 0.79 * lid);
      p.alpha = 1;
    });
    canvas.parentElement.classList.add('live');
  }
  return { resize: surface.resize, draw, software: true };
}

export function createBird(canvas, source) {
  const renderer = gl(canvas, false);
  if (!renderer) return softwareBird(canvas, source);
  const camera = new T.OrthographicCamera(-2 / 3, 2 / 3, 0.5, -0.5, 0.1, 8);
  camera.position.set(0, 0, 3);
  const scene = new T.Scene();
  const geom = new T.PlaneGeometry(4 / 3, 1, 152, 116);
  const v = geom.attributes.position;
  for (let i = 0; i < v.count; i++) v.setZ(i, relief(v.getX(i) * 0.75 + 0.5, 0.5 - v.getY(i)));
  const texture = new T.Texture(source);
  texture.needsUpdate = true;
  texture.colorSpace = T.NoColorSpace;
  const uni = {
    art: { value: texture },
    t: { value: 0 },
    aim: { value: new T.Vector2() },
    breath: { value: 1 },
    poseAngles: { value: new T.Vector3() },
    gaze: { value: new T.Vector2() },
    blink: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: uni,
    depthWrite: false,
    vertexShader,
    fragmentShader,
  });
  scene.add(new T.Mesh(geom, material));
  canvas.addEventListener('webglcontextlost', () => canvas.parentElement.classList.remove('live'));
  return {
    resize(w, h) {
      const r = Math.min(1.7, devicePixelRatio, 1540 / Math.max(w, 1));
      renderer.setSize(Math.max(1, Math.floor(w * r)), Math.max(1, Math.floor(h * r)), false);
    },
    draw(t, x, y, b, gx, gy) {
      if (renderer.getContext().isContextLost()) return;
      const { yaw, pitch, roll, dx, dy, blink } = pose(t, x, y, b, gx, gy);
      uni.t.value = t;
      uni.aim.value.set(x, y);
      uni.gaze.value.set(dx, dy);
      uni.poseAngles.value.set(yaw, pitch, roll);
      uni.blink.value = blink;
      uni.breath.value = b;
      renderer.render(scene, camera);
      canvas.parentElement.classList.add('live');
    },
  };
}
