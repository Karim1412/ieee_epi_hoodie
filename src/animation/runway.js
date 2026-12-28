import * as T from '../../vendor/three/three.module.min.js';
import { createRaster } from '../graphics/software-renderer.js';
import { getFabric } from '../graphics/textures.js';
import { makeJacket } from '../graphics/garment.js';
import { gl } from '../graphics/webgl.js';
import { smooth } from './easing.js';

// Rack count is even so the main jacket is centered at index 0.
const PI = Math.PI,
  N = 40,
  R = 4.95;
const ring = new T.Group(),
  camera = new T.PerspectiveCamera(47, 1, 0.08, 100);
const ang = (i, t) =>
  i === 0 ? 0 : Math.sign(i) * (0.256 - 0.059 * smooth(3.8, 5.5, t)) + (i * (PI * 2 - 0.55)) / N;
const hangers = [];
function setupRack(asset) {
  const coat = makeJacket(asset, true),
    main = makeJacket(asset);
  const steel = new T.MeshPhongMaterial({ color: 0x88aac5, shininess: 91, specular: 0xe2f7ff });
  const rail = new T.Mesh(new T.TorusGeometry(R, 0.032, 12, 156), steel);
  rail.rotation.x = PI * 0.5;
  rail.position.y = 1.29;
  const seam = new T.Mesh(
    new T.TorusGeometry(R + 0.021, 0.01, 6, 128),
    new T.MeshBasicMaterial({ color: 0xa1d6f1 }),
  );
  seam.rotation.x = PI * 0.5;
  seam.position.y = 1.31;
  ring.add(rail, seam);
  const hookPts = [
    [0, 0.927, 0],
    [0, 1.131, 0],
    [0.049, 1.212, 0],
    [0.067, 1.28, 0],
    [0.042, 1.34, 0],
    [-0.031, 1.34, 0],
    [-0.064, 1.265, 0],
  ].map((p) => new T.Vector3(...p));
  const hook = new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(hookPts), 21, 0.009, 7, false),
    steel,
  );
  for (let i = 0; i < 5; i++) {
    const a = i * PI * 0.4 + 0.38;
    const support = new T.Mesh(new T.CylinderGeometry(0.007, 0.007, 6, 6), steel);
    support.position.set(Math.sin(a) * R, 4.29, -Math.cos(a) * R);
    ring.add(support);
  }
  for (let i = -N / 2 + 1; i <= N / 2; i++) {
    const g = new T.Group();
    const mesh = i === 0 ? main : coat.clone();
    g.add(mesh, hook.clone());
    if (i !== 0) g.scale.set(0.91, 0.975, 0.91);
    hangers.push({ i, g, mesh });
    ring.add(g);
  }
}
// Share the same overhead dive, approach and exit across both renderers.
function compose(t, aspect) {
  const overhead = smooth(2.36, 3.65, t),
    dive = smooth(3.52, 5.84, t),
    approach = smooth(5.13, 7.24, t);
  const pass = smooth(6.85, 9.05, t),
    turn = 1.45 * (1 - smooth(2.41, 5.28, t)) - 0.047 * Math.sin(smooth(4, 7, t) * PI);
  const factor = Math.max(1, 1 / aspect);
  const high = (34 * (1 - overhead) + 16.25 * overhead) * factor;
  const height = high * (1 - dive) + (0.09 - 0.08 * approach) * dive;

  const distance =
    -0.08 +
    0.54 * Math.sin(dive * PI) +
    dive * (0.62 - 0.8 * approach) -
    0.62 * approach -
    6.86 * pass +
    (factor - 1) * 1.25 * dive * (1 - pass);
  const lookZ = -R * dive;
  const cx =
    0.52 * Math.sin(smooth(3.95, 6.06, t) * PI) + 0.13 * dive + 0.98 * smooth(6.75, 8.4, t);
  camera.position.set(cx, height, distance);
  camera.up.set(0, dive, -(1 - dive));
  camera.lookAt(0.28 * pass, 0.12 * (1 - dive) - 0.05 * dive, lookZ - 2.8 * pass);
  camera.updateMatrixWorld();
  const pose = (i) => {
    let a = ang(i, t);
    const fan = smooth(3.84, 5.08, t);
    if (i) a -= Math.sign(i) * 0.071 * (1 - fan);
    a += turn;
    const x = R * Math.sin(a),
      z = -R * Math.cos(a);
    const orientation = i
      ? -a + Math.sign(i) * (1.39 + 0.1 * Math.cos(i * 1.38) + 0.07 * Math.sin(t * 2.8 + i * 0.56))
      : -a + 0.18 * (1 - dive) - 0.04 * approach;
    return { x, z, o: orientation, tilt: (i ? 0.018 : 0.009) * Math.sin(i * 2.2 + t * 1.87) };
  };
  return { pose, dive, turn, pass, approach };
}
export function createRail(onReady) {
  let settled = false,
    compact = false;
  const canvas = document.querySelector('#hangar'),
    fallback = document.querySelector('#hangerBackup');
  let renderer = gl(canvas),
    raster,
    scene,
    asset,
    light,
    key,
    back,
    ctx,
    width,
    height,
    screen;
  if (renderer) {
    scene = new T.Scene();
    key = new T.DirectionalLight(0xf8fbff, 2.6);
    key.position.set(-4, 6, 3);
    light = new T.HemisphereLight(0xcfe7ff, 0x557ca5, 1.17);
    back = new T.PointLight(0x5ac8ff, 102, 16, 1.85);
    back.position.set(1.6, 2.6, -6);
    const rim = new T.DirectionalLight(0x83caff, 3.15);
    rim.position.set(-4, 2, -6);
    scene.add(key, light, back, rim, ring);
  } else ctx = fallback.getContext('2d');
  getFabric().then((a) => {
    settled = true;
    if (!a) return;
    asset = a;
    if (renderer) setupRack(a);
    else {
      raster = createRaster(fallback, a, 1120);
      resize();
    }
    onReady?.();
  });
  function resize() {
    width = innerWidth;
    height = innerHeight;
    screen = width / height;
    camera.aspect = screen;
    camera.updateProjectionMatrix();
    if (renderer) {
      renderer.setPixelRatio(Math.min(1.55, devicePixelRatio || 1, 1960 / Math.max(width, height)));
      renderer.setSize(width, height, false);
    } else if (raster) {
      raster.resize(width, height, compact ? 784 : undefined);
      width = fallback.width;
      height = fallback.height;
    }
  }
  resize();
  function draw(t, pal, constrained = false) {
    if (!renderer && constrained !== compact) {
      compact = constrained;
      resize();
    }
    if (!asset) return;
    const params = compose(t, screen);
    if (!renderer) {
      softRing(t, pal, params);
      return;
    }
    back.color.setRGB(...pal.map((c) => (c / 255) ** 2));
    for (const { i, g, mesh } of hangers) {
      const { x, z, o, tilt } = params.pose(i);
      g.position.set(x - 0.26 * (i === 0 ? params.pass : 0), 0, z);
      g.rotation.set(tilt, o, tilt * 0.87);
      mesh.rotation.z = tilt * 1.4;
      g.visible = !(params.dive > 0.55 && Math.abs(i) > 12);
    }
    renderer.render(scene, camera);
  }
  function softRing(t, pal, { pose, dive, pass }) {
    if (!raster) return;
    raster.start(camera);
    const rods = [];
    for (let i = -N / 2 + 1; i <= N / 2; i++) {
      if (dive > 0.55 && Math.abs(i) > 12) continue;
      let { x, z, o, tilt } = pose(i);
      if (i === 0) x -= 0.26 * pass;
      raster.draw(x, 0, z, o, tilt, tilt * 2.27, i !== 0, true, pal);
      rods.push([x, z, o]);
    }
    raster.end();
    const point = (x, y, z) => {
      const v = new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      const k = (height * 0.5) / Math.tan((camera.fov * Math.PI) / 360) / -v.z;
      return { x: width * 0.5 + v.x * k, y: height * 0.5 - v.y * k, k };
    };
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let [x, z, o] of rods) {
      const p = point(x, 0.975, z),
        h = point(x, 1.287, z);
      if (h.k < 0 || h.k > height * 1.75 || p.k < 0 || p.k > height * 1.75) continue;
      ctx.strokeStyle = '#b7c8d2';
      ctx.lineWidth = Math.max(0.95, h.k * 0.013);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo((h.x + p.x) / 2, (h.y + p.y) / 2);
      const sign = o < 0 ? 1 : -1;
      ctx.bezierCurveTo(
        h.x + sign * h.k * 0.165,
        h.y - h.k * 0.02,
        h.x - sign * h.k * 0.07,
        h.y - h.k * 0.14,
        h.x - sign * h.k * 0.054,
        h.y,
      );
      ctx.stroke();
    }
    let next = true;
    ctx.beginPath();
    for (let i = -160; i <= 160; i++) {
      let a = (i / 160) * PI,
        p = point(R * Math.sin(a), 1.29, -R * Math.cos(a));
      if (p.k > 0 && p.k < height * 1.5) {
        if (next) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
        next = false;
      } else next = true;
    }
    const k = point(0, 1.29, -R).k;
    const shine = ctx.createLinearGradient(0, 0, width, 0);
    for (const [v, c] of [
      [0, '#7f939f'],
      [0.03, '#fcfeff'],
      [0.12, '#4c596b'],
      [0.22, '#b9e0ff'],
      [0.48, '#3b5b78'],
      [0.58, '#e1edf4'],
      [0.74, '#7894b0'],
      [0.95, '#fff'],
      [1, '#70829d'],
    ])
      shine.addColorStop(v, c);
    if (k > 0 && k < height * 2) {
      for (let [scale, c] of [
        [0.048, '#27313b'],
        [0.035, shine],
        [0.005, '#f6fdff'],
      ]) {
        ctx.lineWidth = Math.max(0.6, k * scale);
        ctx.strokeStyle = c;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return { draw, resize, ready: () => settled, failed: () => settled && !asset };
}
