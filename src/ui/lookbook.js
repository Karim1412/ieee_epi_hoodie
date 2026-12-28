import { $, $$, icon } from './dom.js';
import { images, photos } from '../config.js';

export function initLookbook() {
  const light = $('#lightbox'),
    photoEl = $('#photoFull');
  let showing = 'all',
    index = 0,
    zoom = 1,
    dx = 0,
    dy = 0,
    drag;
  function visible() {
    return photos.filter((p) => showing === 'all' || showing === p.kind);
  }
  function plates(filter) {
    showing = filter;
    for (const btn of $$('[data-filter]'))
      btn.setAttribute('aria-pressed', filter === btn.dataset.filter);
    $('#plates').innerHTML = '';
    visible().forEach((p, i) => {
      const btn = document.createElement('button');
      btn.className = 'plate';
      btn.style.animationDelay = i * 45 + 'ms';
      const position =
        'width:' +
        (1122 / p.w) * 100 +
        '%;height:auto;left:' +
        (50 - (p.x / p.w) * 100) +
        '%;top:' +
        (50 - (p.y / p.w) * 100) +
        '%;transform-origin:' +
        (p.x / 1122) * 100 +
        '% ' +
        (p.y / 1402) * 100 +
        '%';
      btn.innerHTML =
        '<span class="platePic"><img draggable="false" loading="lazy" src="' +
        images[p.source] +
        '" alt="" style="' +
        position +
        '"></span><span class="plateLabel">' +
        p.name +
        icon('zoom') +
        '</span>';
      btn.onclick = () => {
        light.showModal();
        open(i);
      };
      $('#plates').append(btn);
    });
  }
  for (const b of $$('[data-filter]')) b.onclick = () => plates(b.dataset.filter);
  plates('all');
  function open(n) {
    const list = visible();
    index = (n + list.length) % list.length;
    const p = list[index];
    photoEl.src = images[p.source];
    photoEl.alt = p.name + ' of the IEEE EPI SB hoodie';
    $('#plateName').textContent = p.name;
    zoom = 1;
    dx = dy = 0;
    paint();
  }
  function paint() {
    const p = visible()[index],
      view = $('#photoView'),
      w = view.clientWidth,
      h = view.clientHeight;
    const body = p.kind === 'body';
    const size = body ? Math.min(w / 1122, h / 1402) : Math.min(w / p.w, h / p.w);
    const scale = size * zoom;
    let x = (body ? 0 : 561 - p.x) * scale + dx,
      y = (body ? 0 : 701 - p.y) * scale + dy;
    const maxX = Math.max(0, (1122 * scale - w) / 2),
      maxY = Math.max(0, (1402 * scale - h) / 2);
    x = Math.min(maxX, Math.max(-maxX, x));
    y = Math.min(maxY, Math.max(-maxY, y));
    photoEl.style.width = 1122 * scale + 'px';
    photoEl.style.transform = 'translate(-50%,-50%) translate(' + x + 'px,' + y + 'px)';
    view.classList.toggle('zoomed', zoom > 1);
    $('#zoomPhoto').innerHTML = icon(zoom === 1 ? 'zoom' : 'minus');
    $('#zoomPhoto').setAttribute('aria-label', zoom === 1 ? 'Zoom in' : 'Zoom out');
  }
  const toggle = () => {
    zoom = zoom === 1 ? 1.95 : 1;
    dx = dy = 0;
    paint();
  };
  $('#zoomPhoto').onclick = toggle;
  const v = $('#photoView');
  v.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY, dx, dy };
    v.setPointerCapture(e.pointerId);
  };
  v.onpointermove = (e) => {
    if (drag && zoom > 1) {
      dx = drag.dx + (e.clientX - drag.x);
      dy = drag.dy + (e.clientY - drag.y);
      paint();
    }
  };
  v.onpointerup = (e) => {
    if (!drag) return;
    const delta = e.clientX - drag.x;
    if (Math.hypot(delta, e.clientY - drag.y) < 6) toggle();
    else if (zoom === 1 && Math.abs(delta) > 48) open(index - Math.sign(delta));
    drag = null;
  };
  v.onpointercancel = () => (drag = null);
  $('#prev').onclick = () => open(index - 1);
  $('#next').onclick = () => open(index + 1);
  light.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') open(index - 1);
    if (e.key === 'ArrowRight') open(index + 1);
  };
  window.addEventListener('resize', () => {
    if (light.open) paint();
  });
}
