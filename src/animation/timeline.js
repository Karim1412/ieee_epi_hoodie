import { eyes, nearestEye, eyePath, tracker } from './optics.js';
import { createCornea } from '../graphics/cornea.js';
import { createBird } from './eagle.js';
import { createRail } from './runway.js';
import { getFabric } from '../graphics/textures.js';
import { lighting } from '../config.js';
import { $, $$, reducedMotion as reduce } from '../ui/dom.js';
import { clamp, smooth as tween } from './easing.js';

const title = $('#title'),
  bird = $('#raptor'),
  macro = $('#macro'),
  model = $('#model'),
  mount = $('#valley'),
  photos = $('#onBody');
const rail = $('#runway'),
  snow = $('#flakes'),
  ctx = snow.getContext('2d'),
  shade = $('.bottomShade');
const head = $('#bird3d'),
  scrub = $('#scrub'),
  pauseBtn = $('#pauseFilm');
const plate = $('#approach');
const plateContext = plate.getContext('2d');
const eagleImage = $('#eagle');
let constrained = false,
  slowCount = 0;
const lensScene = createCornea($('#cornea'), $('#catchlights'), $('#iris'));
const headX = tracker(12.6),
  headY = tracker(12.6),
  eyeX = tracker(36),
  eyeY = tracker(36);
let eye = eyes.right,
  gazeX = 0,
  gazeY = 0,
  followX = 0,
  followY = 0;
let departure;
export function selectEye(pointerX) {
  eye = nearestEye(pointerX, frameWidth / 2 + followX);
}
let flying,
  railScene,
  frameWidth,
  frameHeight,
  aspect,
  dpr,
  bW,
  bH,
  bT,
  x = 0,
  y = 0,
  tx = 0,
  ty = 0,
  pan = 0,
  hand,
  flurries = [],
  pal = [128, 213, 252],
  before = performance.now(),
  time = 0;
const FILM_SECONDS = Number(scrub.max) / 1000;
let cur = 'home',
  filmTime = 0,
  paused = false,
  onFinish,
  look = 'back',
  lastFrame = 0,
  visible = true;
function show(el, amount) {
  el.style.opacity = amount.toFixed(4);
  el.style.visibility = amount > 0.0001 ? 'visible' : 'hidden';
}
function size() {
  frameWidth = innerWidth;
  frameHeight = innerHeight;
  aspect = frameWidth / frameHeight;
  dpr = Math.min(1.6, devicePixelRatio || 1);
  snow.width = Math.round(frameWidth * dpr);
  snow.height = Math.round(frameHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bW = bird.offsetWidth;
  bH = bird.offsetHeight;
  bT = bird.offsetTop;
  flurries = Array.from(
    { length: Math.round(clamp((frameWidth * frameHeight) / 4100, 90, 390)) },
    () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() ** 3,
      phase: Math.random() * 6.28,
      alpha: 0.19 + Math.random() * 0.64,
    }),
  );
  const plateDpr = Math.min(dpr, 1640 / Math.max(frameWidth, frameHeight));
  plate.width = Math.round(frameWidth * plateDpr);
  plate.height = Math.round(frameHeight * plateDpr);
  plateContext.setTransform(plate.width / frameWidth, 0, 0, plate.height / frameHeight, 0, 0);
  lensScene.resize(frameWidth, frameHeight);
  flying?.resize(bW, bH);
  railScene?.resize();
  if ((cur === 'home' || cur === 'film' || cur === 'summit') && bW > 0) draw(0);
}
function weather(dt, alpha, fall) {
  ctx.clearRect(0, 0, frameWidth, frameHeight);
  if (alpha <= 0 || (reduce && cur !== 'film')) return;
  const gust = 0.8 + 0.32 * Math.cos(time * 0.51);
  for (const p of flurries) {
    const r = p.r,
      z = 0.34 + r * 1.55;
    p.x += dt * z * (0.008 + 0.003 * Math.cos(p.phase + time * 0.7)) * gust * fall;
    p.y += dt * z * (0.018 + 0.014 * r) * fall;
    if (p.y > 1.02) p.y = -0.025;
    if (p.x > 1.02) p.x = -0.025;
    const px = p.x * frameWidth + Math.sin(time * 0.7 + p.phase) * 12 - x * z * 11,
      py = p.y * frameHeight - y * z * 6;
    const radius = 0.33 + r * 1.32;
    ctx.globalAlpha = alpha * p.alpha * (0.66 + 0.29 * Math.sin(p.phase + time * 1.06));
    ctx.fillStyle = p.phase < 3.6 ? '#ebf5ff' : 'rgb(' + pal.join(',') + ')';
    if (r > 0.84) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.49);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.7, radius * (1.1 + fall * 0.6), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else ctx.fillRect(px, py, radius * 1.45, radius * 1.45);
  }
  ctx.globalAlpha = 1;
}
export function setLighting(n) {
  pal = lighting.find((light) => light.key === n).rgb;
}
function switchPortrait(n) {
  look = n;
  $('#backPhoto').setAttribute('opacity', n === 'back' ? 1 : 0);
  $('#frontPhoto').setAttribute('opacity', n === 'front' ? 1 : 0);
  for (const b of $$('[data-look]')) b.setAttribute('aria-pressed', b.dataset.look === look);
}
export function setView(n) {
  if (look === n) return;
  switchPortrait(n);
  if (!reduce)
    model.animate(
      [
        { opacity: 1, filter: 'blur(0)' },
        { opacity: 0.15, filter: 'blur(9px)' },
        { opacity: 1, filter: 'blur(0)' },
      ],
      { duration: 620, easing: 'ease-in-out' },
    );
}
export function display(n) {
  cur = n;
  if (n === 'home' || n === 'summit' || n === 'film') {
    if (n === 'home') eye = eyes.right;
    if (n === 'film') {
      departure = { x, y, gazeX, gazeY, time };
      lensScene.prepare();
    }
    if (n === 'home' || n === 'film') {
      filmTime = 0;
      pan = 0;
      switchPortrait('back');
    } else filmTime = FILM_SECONDS;
    if (!bW || bird.offsetWidth !== bW) size();
    draw(0);
  }
}
export function startFilm(cb) {
  onFinish = cb;
  filmTime = 0;
  before = performance.now();
  pause(false);
  if (!railScene)
    railScene = createRail(() => {
      if (cur === 'film' && paused) draw(0);
    });
}
export function seek(t) {
  filmTime = clamp(t / 1000, 0, FILM_SECONDS);
  draw(0);
}
export function pause(val = !paused) {
  paused = val;
  pauseBtn.setAttribute('aria-label', val ? 'Play film' : 'Pause film');
  pauseBtn.querySelector('use').setAttribute('href', val ? '#play' : '#pause');
  if (val && constrained && cur === 'film') draw(0);
}
// Time is in seconds. Intervals overlap so the next scene is visible before each fade.
function flight(t, sx, sy) {
  const film = cur === 'film';
  const lens = eyePath(t, frameWidth, frameHeight, bW, bH, bT, eye);
  const { pull, zoom, cx, cy } = lens;
  if (lens.birdOpacity > 0) {
    const clockTime = film ? departure.time + t : time;
    const breath = reduce ? 0 : Math.cos(clockTime * 0.95) * 2;
    // The head follows in world space. The lettering moves on its own slower,
    // deeper plane. Lock the optical axis before resolving the macro plate.
    const ax = (film ? departure.x : sx) * pull,
      ay = (film ? departure.y : sy) * pull;
    followX = ax * Math.min(68, bW * 0.067);
    followY = ay * Math.min(36, bH * 0.048) + breath * pull;
    const offsetX = cx - frameWidth * 0.5 - (eye.u - 0.5) * bW + followX;
    const offsetY = cy - bT - eye.v * bH + followY;
    // Once the head settles, crop from the full source into a viewport-sized
    // canvas. This bounds GPU layers even at the closest point of the dive.
    if (pull === 0 && eagleImage.naturalWidth) {
      show(bird, 0);
      show(plate, lens.birdOpacity);
      const pixelW = eagleImage.naturalWidth / (zoom * bW);
      const pixelH = eagleImage.naturalHeight / (zoom * bH);
      plateContext.clearRect(0, 0, frameWidth, frameHeight);
      plateContext.drawImage(
        eagleImage,
        eye.u * eagleImage.naturalWidth - cx * pixelW,
        eye.v * eagleImage.naturalHeight - cy * pixelH,
        frameWidth * pixelW,
        frameHeight * pixelH,
        0,
        0,
        frameWidth,
        frameHeight,
      );
    } else {
      show(plate, 0);
      bird.style.transformOrigin = eye.u * 100 + '% ' + eye.v * 100 + '%';
      bird.style.transform =
        'translate3d(calc(-50% + ' + offsetX + 'px),' + offsetY + 'px,0) scale(' + zoom + ')';
      show(bird, lens.birdOpacity);
      if (flying && pull > 0 && !reduce) {
        const dx = film ? departure.gazeX : gazeX,
          dy = film ? departure.gazeY : gazeY;
        flying.draw(clockTime, ax, ay, pull, dx * pull, dy * pull);
      } else {
        head.parentElement.classList.remove('live');
      }
    }
    const typeX = ax * Math.min(42, frameWidth * 0.021);
    const typeY = ay * Math.min(24, frameHeight * 0.026);
    title.style.transform =
      'perspective(' +
      Math.max(frameWidth * 1.55, 860) +
      'px) translate3d(' +
      typeX +
      'px,calc(' +
      typeY +
      'px - ' +
      tween(0, 0.95, t) * 13 +
      '%),0) rotateY(' +
      ax * 2.85 +
      'deg) rotateX(' +
      -ay * 4.8 +
      'deg) scale(' +
      (1 + tween(0, 1.74, t) * 0.48) +
      ')';
    show(title, 1 - tween(0.06, 0.76, t));
  } else {
    show(bird, 0);
    show(plate, 0);
    show(title, 0);
  }
  show(macro, lens.lensOpacity);
  if (lens.lensOpacity > 0) lensScene.draw(lens, t, constrained && !paused);
  if (lens.railOpacity > 0) {
    const aperture = lens.pupil / lens.railScale;
    const shiftX = cx - frameWidth * 0.5,
      shiftY = cy - frameHeight * 0.5;
    const mask =
      'radial-gradient(circle at center,black ' +
      aperture * 0.79 +
      'px,transparent ' +
      aperture * 0.996 +
      'px)';
    rail.style.maskImage = mask;
    rail.style.transform =
      'translate3d(' + shiftX + 'px,' + shiftY + 'px,0) scale(' + lens.railScale + ')';
  }
  return lens.railOpacity;
}
function draw(dt) {
  if (cur !== 'home' && cur !== 'summit' && cur !== 'film') return;
  const t = filmTime,
    film = cur === 'film',
    on = cur === 'summit';
  const reveal = tween(7.12, 7.89, t),
    camera = tween(7, FILM_SECONDS, t);
  const dim = tween(0.55, 1.34, t),
    v = 1 - dim * (1 - tween(5.5, 8.8, t));
  const sx = reduce ? 0 : x,
    sy = reduce ? 0 : y;
  const landscape = 1.05 + tween(0, 1.8, t) * 0.34 - 0.16 * camera;
  const shift = on ? pan : 0;
  mount.style.transform =
    'translate3d(' +
    ((on ? shift * 6 : 0) - sx * (1.84 + camera * 0.96)) +
    '%,' +
    -sy * 1.86 +
    '%,0) scale(' +
    landscape +
    ')';
  mount.style.opacity = v;
  shade.style.opacity = film
    ? Math.max(0.12, 1 - tween(0, 0.77, t) + tween(9.5, FILM_SECONDS, t))
    : '';
  let rackVis;
  if (t < 3.74) rackVis = flight(t, sx, sy);
  else {
    show(bird, 0);
    show(plate, 0);
    show(title, 0);
    show(macro, 0);
    rail.style.maskImage = 'none';
    rail.style.transform = 'none';
    rackVis = 1 - tween(8.25, 9.05, t);
  }
  show(rail, rackVis);
  if (rackVis > 0)
    rail.style.setProperty(
      '--mist',
      0.63 - 0.24 * tween(2.8, 3.95, t) + 0.61 * tween(4.56, 6, t) - tween(6, 7.45, t),
    );
  if (rackVis > 0 && railScene) railScene.draw(t, pal, constrained && !paused);
  show(photos, reveal);
  if (t > 7.1) {
    const scale = 0.52 + 0.48 * camera;
    let mx = (1 - camera) * 0.062 * frameWidth + (shift * 0.016 + sx * 0.011) * frameWidth;
    const bottom = model.offsetTop + model.offsetHeight * (0.47 + 0.53 * scale);
    let my = Math.max(0, frameHeight - bottom + 6) * (1 - tween(9.4, FILM_SECONDS, t)) + sy * 4;
    model.style.transform =
      'translate3d(calc(-50% + ' + mx + 'px),' + my + 'px,0) scale(' + scale + ')';
  }
  weather(
    dt,
    (0.74 - 0.62 * tween(0.35, 1.1, t) + 0.68 * tween(5.05, 9.25, t)) *
      (1 - tween(1.12, 1.7, t) + tween(3.6, 4.6, t)),
    1 + 3 * tween(6, 8.7, t) * (1 - tween(8.7, FILM_SECONDS, t)),
  );
  if (film) {
    scrub.value = Math.round(t * 1000);
    scrub.style.setProperty('--played', Math.min((t / FILM_SECONDS) * 100, 100) + '%');
  }
}
function animate(now) {
  requestAnimationFrame(animate);
  if (
    !visible ||
    cur === 'product' ||
    cur === 'lookbook' ||
    document.querySelector('dialog[open]')
  ) {
    before = now;
    return;
  }
  if (cur === 'film' && paused) {
    before = now;
    return;
  }
  const idleInterval = flying?.software && cur === 'home' ? 1000 / 34 : 1000 / 65;
  if (cur !== 'film' && now - lastFrame < (reduce ? 150 : idleInterval)) return;
  // Adapt only the software path, and always restore full detail on pause.
  // Count sustained slow frames so an isolated shader compile cannot lower quality.
  const elapsed = (now - before) / 1000;
  if (cur === 'film' || cur === 'home') {
    slowCount = clamp(slowCount + (elapsed > 0.062 ? 1 : -0.25), 0, 9);
    if (slowCount > 3) constrained = true;
    if (cur === 'home' && slowCount === 0) constrained = false;
  }
  const filmStep = clamp(elapsed, 0, constrained ? 0.32 : 0.18);
  const dt = Math.min(0.12, filmStep);
  before = lastFrame = now;
  time += dt;
  const aimX = reduce ? 0 : Math.tanh(1.37 * tx) / 0.879;
  const aimY = reduce ? 0 : Math.tanh(1.37 * ty) / 0.879;
  x = headX(aimX, dt);
  y = headY(aimY, dt);
  gazeX = eyeX(aimX, dt);
  gazeY = eyeY(aimY, dt);
  if (cur === 'film') {
    // On a slow connection, hold the sharpest frame until the next layer
    // decodes. Skip a broken asset cleanly and keep Skip and Pause available.
    if (filmTime < 0.74 && filmTime + filmStep >= 0.74 && !$('#iris').complete) return;
    if (filmTime >= 0.74 && filmTime < 2 && $('#iris').complete && !$('#iris').naturalWidth)
      filmTime = 3.74;
    if (filmTime >= 1.91 && filmTime < 7.1 && !railScene?.ready()) return;
    if (filmTime >= 1.91 && filmTime < 7.1 && railScene?.failed()) filmTime = 7.95;
    filmTime += filmStep;
    if (filmTime >= FILM_SECONDS) {
      onFinish?.();
      return;
    }
  }
  if (!reduce || cur === 'film') draw(dt);
}
export function clock() {
  size();
  window.addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    before = performance.now();
  });
  document.addEventListener('pointermove', (e) => {
    if (cur === 'home' || cur === 'summit' || hand) {
      tx = (e.clientX / frameWidth) * 2 - 1;
      ty = (e.clientY / frameHeight) * 2 - 1;
    }
    if (hand) {
      pan = clamp(hand.p + ((e.clientX - hand.x) / frameWidth) * 3.6, -1, 1);
      if (reduce) draw(0);
    }
  });
  const centre = () => {
    tx = ty = 0;
  };
  window.addEventListener('blur', centre);
  document.documentElement.addEventListener('pointerleave', centre);
  document.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') centre();
  });
  document.addEventListener('pointercancel', centre);
  $('#skyDrag').onpointerdown = (e) => {
    hand = { p: pan, x: e.clientX, y: e.clientY };
    $('#skyDrag').setPointerCapture(e.pointerId);
  };
  $('#skyDrag').onpointerup = (e) => {
    if (
      hand &&
      Math.abs(e.clientX - hand.x) > 65 &&
      Math.abs(e.clientY - hand.y) < 60 &&
      e.pointerType === 'touch'
    )
      setView(look === 'back' ? 'front' : 'back');
    hand = null;
  };
  $('#skyDrag').onpointercancel = () => (hand = null);
  // Warm up the atlas after the page has had a chance to paint.
  const warm = () => {
    getFabric();
    if (!reduce) lensScene.prepare();
  };
  if (window.requestIdleCallback) window.requestIdleCallback(warm, { timeout: 1500 });
  else setTimeout(warm, 450);
  if (!reduce) {
    $('#eagle')
      .decode()
      .then(() => {
        flying = createBird(head, $('#eagle'));
        flying?.resize(bW, bH);
      })
      .catch(() => {});
  }
  animate(performance.now());
}
