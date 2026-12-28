import * as T from '../../vendor/three/three.module.min.js';
import { gl } from '../graphics/webgl.js';
import { vertexShader, fragmentShader } from '../graphics/eagle-shaders.js';

// A relief mesh with a protruding hooked bill, deep eye sockets, brow ridge and layered crown.
export function createBird(canvas, source) {
  const renderer = gl(canvas, false);
  if (!renderer) return null;
  const camera = new T.OrthographicCamera(-2 / 3, 2 / 3, 0.5, -0.5, 0.1, 8),
    scene = new T.Scene();
  camera.position.set(0, 0, 3);
  const geom = new T.PlaneGeometry(4 / 3, 1, 152, 116);
  const v = geom.attributes.position;
  const sq = (x) => x * x;
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i) * 0.75 + 0.5,
      h = 0.5 - v.getY(i);
    const a = Math.abs(u - 0.509);
    const dome = Math.sqrt(Math.max(0.01, 1 - sq(a / 0.37) - sq((h - 0.403) / 0.57)));
    const bump = (cx, cy, rx, ry) => Math.exp(-sq((a - cx) / rx) - sq((h - cy) / ry));
    const z =
      0.24 * dome +
      0.123 * bump(0, 0.493, 0.047, 0.136) +
      0.049 * bump(0, 0.625, 0.024, 0.071) +
      0.036 * bump(0.146, 0.269, 0.1, 0.049) -
      0.032 * bump(0.126, 0.339, 0.051, 0.042) +
      0.022 * bump(0.21, 0.52, 0.13, 0.07) +
      0.028 * bump(0.145, 0.724, 0.094, 0.23);
    v.setZ(i, z);
  }
  const texture = new T.Texture(source);
  texture.needsUpdate = true;
  texture.colorSpace = T.NoColorSpace;
  const uni = {
    art: { value: texture },
    t: { value: 0 },
    aim: { value: new T.Vector2() },
    breath: { value: 1 },
  };
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: uni,
    depthWrite: false,
    vertexShader,
    fragmentShader,
  });
  const obj = new T.Mesh(geom, material);
  scene.add(obj);
  canvas.addEventListener('webglcontextlost', () => canvas.parentElement.classList.remove('live'));
  return {
    resize(w, h) {
      const r = Math.min(1.6, devicePixelRatio, 1540 / Math.max(w, 1));
      renderer.setSize(Math.max(1, Math.floor(w * r)), Math.max(1, Math.floor(h * r)), false);
    },
    draw(t, x, y, b) {
      if (renderer.getContext().isContextLost()) return;
      uni.t.value = t;
      uni.aim.value.set(x, y);
      uni.breath.value = b;
      renderer.render(scene, camera);
      if (!canvas.parentElement.classList.contains('live'))
        canvas.parentElement.classList.add('live');
    },
  };
}
