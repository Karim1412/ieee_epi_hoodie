import { $, $$, reducedMotion as reduced } from './ui/dom.js';
import { lighting, defaultLight, product } from './config.js';
import { initBag } from './ui/bag.js';
import { initLookbook } from './ui/lookbook.js';
import {
  startFilm,
  selectEye,
  display,
  setView,
  pause,
  seek,
  clock,
  setLighting,
} from './animation/timeline.js';
import { initStudio } from './ui/studio.js';

const body = document.body;
const $id = (id) => document.getElementById(id);
for (const element of $$('[data-product-name]')) element.textContent = product.name;
for (const control of $$('[data-close]')) {
  control.addEventListener('click', () => control.closest('dialog').close());
}

const scenes = ['home', 'film', 'summit', 'lookbook', 'product'];
let current = 'home',
  last = ['home'],
  timer,
  locked = 0,
  focus = false;
const chooseLight = (key) => {
  body.classList.add('switching');
  body.dataset.light = key;
  $$('.light').forEach((b) => b.setAttribute('aria-pressed', b.dataset.key === key));
  setLighting(key);
  clearTimeout(timer);
  timer = setTimeout(() => body.classList.remove('switching'), 1100);
};
for (const { key, label, hue } of lighting) {
  const btn = document.createElement('button');
  btn.className = 'light';
  btn.dataset.key = key;
  btn.style.setProperty('--hue', hue + 'deg');
  btn.innerHTML = '<span class="orb"></span>' + label;
  btn.setAttribute('aria-label', label + ' lighting');
  btn.addEventListener('click', () => chooseLight(btn.dataset.key));
  $('.lights').append(btn);
}
chooseLight(defaultLight);
const studio = initStudio();
initBag(go, studio);
initLookbook();
function setFocus(on) {
  focus = on;
  body.classList.toggle('focused', focus);
  $('#focus use').setAttribute('href', focus ? '#reduce' : '#expand');
  $('#focus span').textContent = focus ? 'Exit' : 'Focus';
  $('#focus').setAttribute('aria-pressed', focus);
  $('#focus').setAttribute('aria-label', focus ? 'Exit focus mode' : 'Focus mode');
  for (const el of $$('.hud,.brand,.navLeft,#bagNav')) el.inert = focus;
}
// Only the active scene owns its rendering loop and keyboard controls.
function setPage(name, prev) {
  if (focus) setFocus(false);
  if (name === current && prev) return;
  $('#experience').style.cursor = '';
  const shop = name === 'product' || name === 'lookbook';
  current = name;
  body.dataset.scene = name;
  for (const page of scenes) $id(page).hidden = page !== name;
  $('#experience').hidden = shop;
  $('#replayFilm').hidden = shop;
  $('#goBack').hidden = !shop;
  $('#lookNav').hidden = name === 'lookbook';
  $('#focus').hidden = shop;
  $('header').inert = name === 'film';
  if (shop && prev !== false) $id(name).scrollTop = 0;
  studio.visible(name === 'product');
  locked = performance.now() + 740;
  display(name);
  if (name === 'film') startFilm(() => go('summit'));
  if (name === 'home' && prev !== null && !reduced) {
    $('#title').animate(
      [
        { opacity: 0.25, transform: 'scale(1.06) translateY(-3%)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 880, easing: 'cubic-bezier(.17,.84,.26,1)' },
    );
    $('#eagleBody').animate(
      [
        { transform: 'scale(.93) translateY(5%)', opacity: 0.32 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 1250, easing: 'cubic-bezier(.16,.79,.15,1)' },
    );
  }
  if (name === 'film') $('#skip').focus({ preventScroll: true, focusVisible: false });
  else if (prev && document.activeElement?.closest('[hidden]')) document.activeElement.blur();
}
function go(name) {
  for (const dialog of $$('dialog[open]')) dialog.close();
  if (name === 'home') last = ['home'];
  else if (name === 'film') last = ['home', 'film'];
  else if (name === 'summit') last = ['home', 'summit'];
  else if (last.includes(name)) last = last.slice(0, last.indexOf(name) + 1);
  else last.push(name);
  setPage(name, true);
}
function back() {
  if (focus) {
    setFocus(false);
    return;
  }
  if (last.length > 1) last.pop();
  setPage(last.at(-1), false);
}
function enter() {
  go(reduced ? 'summit' : 'film');
}
for (const el of $$('[data-go]')) el.addEventListener('click', () => go(el.dataset.go));
$('#enter').onclick = enter;
$('#replayFilm').onclick = () => go('film');
$('#goBack').onclick = back;
$('#focus').onclick = () => setFocus(!focus);
$('#skip').onclick = () => go('summit');
$('#pauseFilm').onclick = () => pause();
$('#scrub').addEventListener('input', (e) => seek(+e.currentTarget.value));
// A scrub respects the user's play/pause choice and also handles keyboard input.
let resume = false;
const finishSeek = () => {
  if (resume) pause(false);
  resume = false;
};
$('#scrub').addEventListener('pointerdown', (event) => {
  resume = $('#pauseFilm').getAttribute('aria-label') === 'Pause film';
  $('#scrub').setPointerCapture(event.pointerId);
  pause(true);
});
$('#scrub').addEventListener('pointerup', finishSeek);
$('#scrub').addEventListener('pointercancel', finishSeek);
$('#scrub').addEventListener('keydown', (event) => {
  if (['Home', 'End', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(event.key))
    pause(true);
});
for (const b of $$('[data-look]'))
  b.onclick = () => {
    setView(b.dataset.look);
  };
function modalActive() {
  return !!$('dialog[open]');
}
function advance(d) {
  if (current === 'home' && d > 0) enter();
  else if (current === 'summit') go(d > 0 ? 'lookbook' : 'home');
}
let px = 0,
  py = 0,
  lastWheel = -100;
window.addEventListener(
  'wheel',
  (e) => {
    if (modalActive() || e.ctrlKey || Math.abs(e.deltaY) < 3) return;
    if (current === 'home' || current === 'summit') {
      e.preventDefault();
      let now = performance.now(),
        since = now - lastWheel;
      lastWheel = now;
      if ((now >= locked || current === 'home') && since > 160) advance(e.deltaY);
    }
  },
  { passive: false },
);
$('#experience').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button,input')) return;
  px = e.clientX;
  py = e.clientY;
});
$('#experience').addEventListener('pointerup', (e) => {
  if (e.target.closest('button,input') || current === 'film' || modalActive()) return;
  const dx = e.clientX - px,
    dy = e.clientY - py;
  if (Math.abs(dy) > 49 && Math.abs(dy) > Math.abs(dx) * 1.4) advance(-dy);
  else if (current === 'home' && Math.hypot(dx, dy) < 12) {
    const b = $('#raptor').getBoundingClientRect();
    if (e.clientX > b.left && e.clientX < b.right && e.clientY > b.top) {
      selectEye(e.clientX);
      enter();
    }
  }
});
$('#experience').addEventListener('pointermove', (e) => {
  if (current !== 'home') return;
  const b = $('#raptor').getBoundingClientRect();
  $('#experience').style.cursor =
    e.clientX > b.left && e.clientX < b.right && e.clientY > b.top ? 'pointer' : '';
});
window.addEventListener('keydown', (e) => {
  if (modalActive() || e.metaKey || e.altKey || e.ctrlKey) return;
  if (e.key === 'Escape') {
    back();
    return;
  }
  if (e.target.matches('input,textarea,summary,[tabindex="0"]')) return;
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('button')) return;
  if (current === 'film' && e.key === ' ') {
    e.preventDefault();
    pause();
    return;
  }
  if (current === 'film' && e.key === 'Enter') {
    go('summit');
    return;
  }
  if (!['home', 'summit'].includes(current)) return;
  if (e.key.toLowerCase() === 'f') setFocus(!focus);
  if ([' ', 'ArrowDown', 'PageDown', 'Enter'].includes(e.key)) {
    e.preventDefault();
    advance(1);
  }
  if (e.key === 'ArrowUp' || e.key === 'PageUp') advance(-1);
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    if (current === 'summit') setView(e.key === 'ArrowRight' ? 'front' : 'back');
    else {
      const lights = $$('.light'),
        n = lights.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
      lights[(n + (e.key === 'ArrowLeft' ? lights.length - 1 : 1)) % lights.length].click();
    }
  }
});
$('#enter span').textContent = matchMedia('(pointer: coarse)').matches
  ? 'Swipe to enter'
  : 'Scroll to enter';
setPage('home', false);
clock();
