import { createRaster } from '../graphics/software-renderer.js';
import * as T from '../../vendor/three/three.module.min.js';
import { makeJacket } from '../graphics/garment.js';
import { getFabric } from '../graphics/textures.js';
import { gl } from '../graphics/webgl.js';
import { $, $$, reducedMotion as reduced } from './dom.js';
import { clamp } from '../animation/easing.js';
import { createDyeStudio } from '../graphics/dye.js';
import { product as catalog, colourById } from '../config.js';

const TAU = Math.PI * 2;
export function initStudio() {
  const zone = $('#spinZone'),
    frame = $('#mannequin'),
    auto = $('#auto');
  const pointers = new Map();
  let finishId = catalog.defaultColour;
  let materialFor;
  function setColour(id) {
    if (!colourById(id) || finishId === id) return;
    finishId = id;
    if (!ready) return;
    const finish = materialFor(id);
    if (renderer) product.material.map = finish.texture;
    else backup.setMap(finish);
    dirt = true;
    if (shown && !reduced) {
      frame.animate([{ opacity: 0.78 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    }
  }
  let shown = false,
    ready = false,
    initiated = false,
    rotation = 0,
    desired = 0,
    pitch = 0,
    tilt = 0,
    scale = 1,
    zoom = 1,
    velocity = 0,
    spin = false;
  let x = 0,
    y = 0,
    dist = 0,
    renderer,
    scene,
    camera,
    product,
    backup,
    start = 0,
    last = 0,
    dirt = true,
    frameId;
  function refresh() {
    if (!ready || !shown) return;
    const w = frame.clientWidth,
      h = frame.clientHeight;
    if (!w || !h) return;
    if (renderer) {
      renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1, 1750 / Math.max(w, h)));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    } else backup.resize(w, h);
    dirt = true;
  }
  async function init() {
    initiated = true;
    // Keep the packshot visible if texture loading fails.
    const source = await getFabric();
    if (!source) {
      initiated = false;
      cancelAnimationFrame(frameId);
      return;
    }
    materialFor = createDyeStudio(source);
    const initial = materialFor(finishId);
    camera = new T.PerspectiveCamera(29, 1, 0.05, 45);
    renderer = gl($('#turntable'));
    if (renderer) {
      scene = new T.Scene();
      product = makeJacket(initial);
      const soft = new T.HemisphereLight(0xffffff, 0xafcce2, 1.31);
      const lamp = (x, y, z, color, amount) => {
        const l = new T.DirectionalLight(color, amount);
        l.position.set(x, y, z);
        scene.add(l);
      };
      lamp(-2, 3, 5, 0xffffff, 1.46);
      lamp(1.7, 0, 3, 0xb1d3fa, 0.75);
      lamp(-2, 1, -3, 0x74cfff, 4.5);
      lamp(2.6, 1, -2.2, 0x91bfff, 3.7);
      scene.add(soft, product);
    } else backup = createRaster($('#turntableBackup'), initial, 1200);
    ready = true;
    refresh();
  }
  const pad = (v) => ((v % TAU) + TAU) % TAU;
  function render(now) {
    if (!shown) return;
    frameId = requestAnimationFrame(render);
    if (!ready) return;
    const dt = Math.min(0.052, (now - last) / 1000);
    last = now;
    if (
      !dirt &&
      !spin &&
      Math.abs(desired - rotation) +
        Math.abs(pitch - tilt) +
        Math.abs(scale - zoom) +
        Math.abs(velocity) <
        0.0001
    )
      return;
    if (spin) desired += dt * 0.55;
    if (!pointers.size) {
      desired += velocity * dt;
      velocity *= Math.exp(-5.8 * dt);
    }
    const snap = reduced ? 1 : 1 - Math.exp(-dt * (pointers.size ? 29 : 10));
    rotation += (desired - rotation) * snap;
    pitch += (tilt - pitch) * snap;
    scale += (zoom - scale) * snap;
    const a = pad(rotation),
      side = Math.min(a, TAU - a);
    const degrees = side < Math.PI / 4 ? '0' : side > (3 * Math.PI) / 4 ? '180' : '90';
    for (const b of $$('[data-deg]')) b.setAttribute('aria-pressed', b.dataset.deg === degrees);
    const ratio = frame.clientWidth / Math.max(1, frame.clientHeight);
    const fit = Math.min(0.814, ratio * 1.02) * scale;
    camera.position.z = 1 / (Math.tan((Math.PI * 29) / 360) * fit) + 0.19;
    if (renderer) {
      product.rotation.set(pitch, rotation, 0, 'XYZ');
      renderer.render(scene, camera);
    } else {
      camera.updateMatrixWorld();
      backup.start(camera);
      backup.draw(0, 0, 0, rotation, pitch, 0, false, false, [83, 171, 249]);
      backup.end();
    }
    $('#pack').hidden = true;
    dirt = false;
  }
  function toggle(v) {
    spin = v;
    auto.setAttribute('aria-pressed', v);
    dirt = true;
  }
  function stopSpin() {
    velocity = 0;
    toggle(false);
  }
  function view(deg) {
    stopSpin();
    tilt = 0;
    zoom = 1;
    changeZ(0);
    const to = (deg * Math.PI) / 180,
      delta = pad(to - rotation + Math.PI) - Math.PI;
    desired = rotation + (Math.abs(delta + Math.PI) < 0.01 ? Math.PI : delta);
  }
  function changeZ(v) {
    zoom = clamp(zoom + v, 0.78, 1.82);
    dirt = true;
    $('#away').disabled = zoom <= 0.78;
    $('#closer').disabled = zoom >= 1.82;
  }
  const distance = () => {
    let [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  zone.onpointerdown = (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    zone.setPointerCapture(e.pointerId);
    x = e.clientX;
    y = e.clientY;
    start = performance.now();
    stopSpin();
    if (pointers.size === 2) dist = distance();
  };
  zone.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const d = distance();
      changeZ((d - dist) * 0.004);
      dist = d;
      return;
    }
    const dx = e.clientX - x,
      dy = e.clientY - y,
      now = performance.now();
    const turn = (dx * 5.2) / Math.min(900, Math.max(zone.clientWidth, 300));
    desired += turn;
    tilt = clamp(tilt + dy * 0.003, -0.21, 0.21);
    velocity = clamp((turn * 1000) / Math.max(13, now - start), -5.5, 5.5);
    x = e.clientX;
    y = e.clientY;
    start = now;
    dirt = true;
  };
  function release(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      const point = [...pointers.values()][0];
      x = point.x;
      y = point.y;
    }
    if (performance.now() - start > 65 || reduced) velocity = 0;
    tilt = 0;
  }
  zone.onpointerup = release;
  zone.onpointercancel = release;
  zone.ondblclick = () => changeZ(zoom > 1.1 ? 1 - zoom : 0.45);
  zone.onwheel = (e) => {
    if (e.ctrlKey || e.altKey) {
      e.preventDefault();
      changeZ(-e.deltaY * 0.002);
    }
  };
  zone.onkeydown = (e) => {
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      e.preventDefault();
      stopSpin();
      desired += ((k === 'ArrowLeft' ? -1 : 1) * Math.PI) / 8;
    }
    if (k === '+' || k === '=') changeZ(0.19);
    if (k === '-') changeZ(-0.19);
    if (k === 'Home') view(0);
  };
  auto.onclick = () => {
    velocity = 0;
    toggle(!spin);
  };
  $('#closer').onclick = () => changeZ(0.24);
  $('#away').onclick = () => changeZ(-0.24);
  for (const b of $$('[data-deg]')) b.onclick = () => view(Number(b.dataset.deg));
  new ResizeObserver(refresh).observe(frame);
  return {
    setColour,
    visible(v) {
      if (shown === v) return;
      shown = v;
      if (v) {
        if (!initiated) init();
        last = performance.now();
        rotation = reduced ? 0 : -0.54;
        desired = 0;
        scale = reduced ? 1 : 0.84;
        zoom = 1;
        tilt = pitch = 0;
        changeZ(0);
        refresh();
        frameId = requestAnimationFrame(render);
      } else {
        cancelAnimationFrame(frameId);
        pointers.clear();
        stopSpin();
      }
    },
  };
}
