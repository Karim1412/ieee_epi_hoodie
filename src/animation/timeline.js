import { createBird } from './eagle.js';
import { createRail } from './runway.js';
import { getFabric } from '../graphics/textures.js';
import { lighting } from '../config.js';
import { $, $$, reducedMotion as reduce } from '../ui/dom.js';
import { clamp, smooth as tween, mix, step } from './easing.js';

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
  if (!railScene) railScene = createRail();
}
export function seek(t) {
  filmTime = clamp(t / 1000, 0, FILM_SECONDS);
  draw(0);
}
export function pause(val = !paused) {
  paused = val;
  pauseBtn.setAttribute('aria-label', val ? 'Play film' : 'Pause film');
  pauseBtn.querySelector('use').setAttribute('href', val ? '#play' : '#pause');
}
// Time is in seconds. Intervals overlap so the next scene is visible before each fade.
function draw(dt) {
  if (cur !== 'home' && cur !== 'summit' && cur !== 'film') return;
  const t = filmTime,
    film = cur === 'film',
    on = cur === 'summit';
  const reveal = tween(7.12, 7.89, t),
    camera = tween(7, FILM_SECONDS, t);
  const dim = tween(0.55, 1.34, t),
    v = 1 - dim * (1 - tween(5.5, 8.8, t));
  const pull = 1 - tween(0, 0.85, t);
  const sx = reduce ? 0 : x,
    sy = reduce ? 0 : y;
  const landscape = 1.05 + tween(0, 1.8, t) * 0.34 - 0.16 * camera;
  const shift = on ? pan : 0;
  mount.style.transform =
    'translate3d(' +
    ((on ? shift * 6 : 0) - sx * (1 + camera * 1.8)) +
    '%,' +
    -sy * 1.3 +
    '%,0) scale(' +
    landscape +
    ')';
  mount.style.opacity = v;
  shade.style.opacity = film
    ? Math.max(0.12, 1 - tween(0, 0.77, t) + tween(9.5, FILM_SECONDS, t))
    : '';
  if (t < 2.26) {
    const z = tween(0.04, 1.84, t);
    const zoom = Math.exp(z * Math.log(9.8 * Math.max(1, (frameHeight / bH) * 0.91)));
    const bx = (0.5 - 0.6367) * bW,
      by = frameHeight * 0.5 - (bT + 0.3305 * bH);
    const motion = reduce ? 0 : Math.cos(time * 0.95) * 0.26;
    bird.style.transform =
      'translate3d(calc(-50% + ' +
      (bx * tween(0, 1.58, t) + sx * 6 * pull) +
      'px),' +
      (by * tween(0, 1.58, t) + (sy * 3 + motion * 4) * pull) +
      'px,0) scale(' +
      zoom +
      ')';
    show(bird, 1 - tween(1.91, 2.25, t));
    if (flying) flying.draw(time, sx * pull, sy * pull, pull);
    else
      $('#eagle').style.transform =
        'perspective(1400px) rotateY(' +
        sx * 3.6 * pull +
        'deg) rotateX(' +
        -sy * 2 * pull +
        'deg)';
    title.style.transform =
      'translate3d(' +
      -sx * 0.48 +
      '%,' +
      (-sy * 1.3 - tween(0, 0.94, t) * 12) +
      '%,0) scale(' +
      (1 + z * 0.41) +
      ')';
    show(title, 1 - tween(0.06, 0.76, t));
  } else {
    show(bird, 0);
    show(title, 0);
  }
  if (t > 1.01 && t < 3.65) {
    const a = tween(1.07, 1.76, t),
      scale0 = 1.02 * Math.max(frameWidth / 1.777 / frameHeight, 1);
    const startScale = clamp((9.8 * bH * 0.083) / (frameHeight * scale0 * 1.11), 0.25, 0.95);
    const k =
      mix(0.24, startScale, tween(0.87, 1.76, t)) +
      tween(1.44, 2.5, t) * 1.19 +
      Math.pow(step(2.23, 3.62, t), 2) * 3.45;
    macro.style.maskImage = k > 1.56 ? 'none' : '';
    const pivotX = (0.5 + 0.002) * frameWidth,
      pivotY = frameHeight * 0.5;
    macro.style.transformOrigin = pivotX + 'px ' + pivotY + 'px';
    macro.style.transform = 'scale(' + k + ')';
    show(macro, a * (1 - tween(2.57, 3.57, t)));
  } else show(macro, 0);
  const rackVis = tween(2.35, 3.4, t) * (1 - tween(8.25, 9.05, t));
  show(rail, rackVis);
  if (rackVis > 0)
    rail.style.setProperty('--mist', 0.39 + 0.61 * tween(4.56, 6, t) - tween(6, 7.45, t));
  if (rackVis > 0 && railScene) railScene.draw(t, pal);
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
  if (cur !== 'film' && now - lastFrame < (reduce ? 150 : 1000 / 48)) return;
  const filmStep = clamp((now - before) / 1000, 0, 0.42);
  const dt = Math.min(0.12, filmStep);
  before = lastFrame = now;
  time += dt;
  x += (tx - x) * (1 - Math.exp(-dt * 5.8));
  y += (ty - y) * (1 - Math.exp(-dt * 5.8));
  if (cur === 'film') {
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
    if (e.pointerType === 'mouse' || hand) {
      tx = (e.clientX / frameWidth) * 2 - 1;
      ty = (e.clientY / frameHeight) * 2 - 1;
    }
    if (hand) {
      pan = clamp(hand.p + ((e.clientX - hand.x) / frameWidth) * 3.6, -1, 1);
      if (reduce) draw(0);
    }
  });
  document.documentElement.addEventListener('pointerleave', () => (tx = ty = 0));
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
  if (window.requestIdleCallback) window.requestIdleCallback(() => getFabric(), { timeout: 1500 });
  else setTimeout(getFabric, 450);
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
