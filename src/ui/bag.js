import { $, $$, icon, reducedMotion } from './dom.js';
import { product, colours, colourById } from '../config.js';
import {
  readBag,
  adjust,
  lines,
  total,
  summary,
  lineKey,
  canValidate,
  validateBag,
} from '../state/bag.js';
import { getFabric } from '../graphics/textures.js';
import { paintSwatch } from '../graphics/dye.js';

function localState() {
  try {
    return readBag(localStorage.getItem(product.storageKey));
  } catch {
    return readBag(null);
  }
}

function makeRow(colour, size) {
  const row = document.createElement('div');
  row.className = 'bagRow';
  row.style.setProperty('--swatch', colour.swatch);
  row.innerHTML =
    '<span class="miniPic"><canvas aria-hidden="true"></canvas></span><div><h3></h3><p></p></div>';
  const preview = $('canvas', row);
  getFabric().then((source) => {
    if (source && preview.isConnected) paintSwatch(preview, source, colour);
  });
  $('h3', row).textContent = product.name;
  $('p', row).textContent = colour.name + (size ? ' / ' + size : '');
  return row;
}
function button(name, symbol, action) {
  const control = document.createElement('button');
  control.setAttribute('aria-label', name);
  control.innerHTML = icon(symbol);
  control.onclick = action;
  return control;
}

export function initBag(go, studio) {
  const bag = $('#bagDrawer');
  let state = localState();
  let size = null,
    noticeTimer,
    stored = false;

  function sync() {
    const count = total(state.items);
    $('#bagNum').textContent = '(' + count + ')';
    $('#bagNav').setAttribute(
      'aria-label',
      'Open bag, ' + count + (count === 1 ? ' item' : ' items'),
    );
    const saved = state.saved.includes(state.colour);
    $('#save').setAttribute('aria-pressed', saved);
    const selected = colourById(state.colour);
    $('#save').setAttribute(
      'aria-label',
      (saved ? 'Unsave ' : 'Save ') + selected.name + ' hoodie',
    );
    $('[data-product-colour]').textContent = selected.name;
    for (const chip of $$('#palette button'))
      chip.setAttribute('aria-pressed', chip.dataset.id === state.colour);
    studio.setColour(state.colour);
  }

  function persist() {
    sync();
    try {
      localStorage.setItem(product.storageKey, JSON.stringify(state));
      stored = true;
    } catch {
      stored = false;
    }
  }
  window.addEventListener('storage', (event) => {
    if (event.key !== product.storageKey && event.key !== null) return;
    state = readBag(event.newValue);
    stored = !!event.newValue;
    sync();
    if (bag.open) render();
  });

  function notify(message) {
    clearTimeout(noticeTimer);
    $('#notice').textContent = message;
    $('#notice').classList.add('show');
    noticeTimer = setTimeout(() => $('#notice').classList.remove('show'), 1600);
  }
  function choose(colour) {
    state.colour = colour;
    $('#err').textContent = '';
    persist();
  }
  for (const { id, name, swatch } of colours) {
    const chip = document.createElement('button');
    chip.setAttribute('aria-label', name);
    chip.title = name;
    chip.dataset.id = id;
    chip.style.setProperty('--swatch', swatch);
    chip.onclick = () => {
      choose(id);
      const page = $('#product');
      // Keep the result and the chosen swatch in the same phone viewport.
      if (matchMedia('(max-width:800px) and (orientation:portrait)').matches && page.scrollTop > 60)
        page.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
    };
    $('#palette').append(chip);
  }
  for (const option of product.sizes) {
    const select = document.createElement('button');
    select.textContent = option;
    select.setAttribute('aria-pressed', 'false');
    select.onclick = () => {
      size = option;
      $('#err').textContent = '';
      for (const el of $$('#sizes button')) el.setAttribute('aria-pressed', el === select);
    };
    $('#sizes').append(select);
  }

  function renderItem({ key, colour, size, quantity }) {
    const row = makeRow(colour, size);
    const label = colour.name + ' ' + size;
    $('#bagItems').append(row);
    if (state.confirmed) {
      const qty = document.createElement('strong');
      qty.textContent = '× ' + quantity;
      row.append(qty);
      return;
    }
    const controls = document.createElement('div');
    controls.className = 'qty';
    const change = (delta) => {
      adjust(state, key, delta);
      persist();
      render();
      const replacement = $$('#bagItems button').find(
        (b) => b.dataset.line === key && b.dataset.delta === String(delta) && !b.disabled,
      );
      (
        replacement || ($('#validateBag').disabled ? $('#continueShopping') : $('#validateBag'))
      ).focus({ preventScroll: true });
    };
    const less = button('Decrease ' + label + ' quantity', 'minus', () => change(-1));
    const more = button('Increase ' + label + ' quantity', 'add', () => change(1));
    less.dataset.line = more.dataset.line = key;
    less.dataset.delta = '-1';
    more.dataset.delta = '1';
    more.disabled = quantity >= product.maxPerSize;
    const amount = document.createElement('output');
    amount.textContent = quantity;
    amount.setAttribute('aria-label', 'Quantity of ' + label);
    controls.append(less, amount, more);
    $('h3', row).parentElement.append(controls);
    row.append(button('Remove ' + label, 'close', () => change(-quantity)));
  }

  function renderSaved() {
    const section = $('#savedItems');
    section.replaceChildren();
    section.hidden = !!state.confirmed || !state.saved.length;
    if (section.hidden) return;
    const heading = document.createElement('h3');
    heading.textContent = 'Saved';
    section.append(heading);
    for (const id of state.saved) {
      const colour = colourById(id);
      const row = makeRow(colour);
      const sizes = document.createElement('button');
      sizes.className = 'under';
      sizes.textContent = 'Select size';
      sizes.setAttribute('aria-label', 'Select size for ' + colour.name);
      sizes.onclick = () => {
        choose(id);
        go('product');
        $('#sizes').scrollIntoView({ block: 'center' });
        $('#sizes button').focus({ preventScroll: true });
      };
      $('h3', row).parentElement.append(sizes);
      row.append(
        button('Remove saved ' + colour.name + ' hoodie', 'close', () => {
          state.saved = state.saved.filter((value) => value !== id);
          persist();
          render();
          $('#continueShopping').focus();
        }),
      );
      section.append(row);
    }
  }

  function render() {
    const count = total(state.items);
    const done = !!state.confirmed;
    bag.classList.toggle('confirmed', done);
    $('#bagTitle').textContent = count ? 'Your bag (' + count + ')' : 'Your bag';
    $('#bagItems').innerHTML = count ? '' : '<p class="empty">Your bag is empty.</p>';
    $('#validation').hidden = !done;
    $('#confirmationNote').textContent =
      (stored ? 'Saved in this browser.' : 'Kept in this tab only.') + ' No order has been sent.';
    $('#validateBag').hidden = done;
    $('#validateBag').disabled = !canValidate(state.items);
    $('#editBag').hidden = !done;
    $('#bagNotice').hidden = !count;
    $('#bagNotice').textContent = done
      ? 'Share this summary with ' + product.branch + ' to check colour and size availability.'
      : 'Validate your colours, sizes and quantities on this device. This won’t place an order.';
    $('#copyText').hidden = true;
    $('#bagActions').hidden = !count;
    const download = $('#downloadBag');
    download.hidden = !done;
    if (done) {
      const text = '\ufeff' + summary(state.items) + '\n';
      download.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
    } else download.removeAttribute('href');
    $('#copyBag').innerHTML = 'Copy selection' + icon('copy');
    $('#continueShopping').textContent = count ? 'Continue exploring' : 'Explore the hoodie';
    for (const item of lines(state.items)) renderItem(item);
    renderSaved();
  }
  function openBag() {
    render();
    bag.showModal();
    bag.scrollTop = 0;
  }

  $('#toBag').onclick = () => {
    if (!size) {
      $('#err').textContent = 'Choose a size to add the hoodie.';
      $('#sizes button').focus();
      return;
    }
    if (!adjust(state, lineKey(state.colour, size), 1)) {
      $('#err').textContent = 'This colour and size are already at the maximum quantity.';
      return;
    }
    $('#err').textContent = '';
    persist();
    openBag();
  };
  $('#save').onclick = () => {
    const id = state.colour;
    const saved = state.saved.includes(id);
    state.saved = saved ? state.saved.filter((value) => value !== id) : [...state.saved, id];
    persist();
    notify(colourById(id).name + (saved ? ' removed from saved' : ' saved to your bag'));
  };
  $('#fitBtn').onclick = () => {
    $('#fit').hidden = !$('#fit').hidden;
    $('#fitBtn').setAttribute('aria-expanded', !$('#fit').hidden);
  };
  $('#bagNav').onclick = openBag;
  bag.addEventListener('click', (event) => {
    if (event.target === bag) bag.close();
  });
  $('#continueShopping').onclick = () => (total(state.items) ? bag.close() : go('product'));

  $('#validateBag').onclick = () => {
    if (!validateBag(state)) return;
    persist();
    render();
    bag.scrollTop = 0;
    $('#confirmation').focus({ preventScroll: true });
  };
  $('#editBag').onclick = () => {
    state.confirmed = null;
    persist();
    render();
    bag.scrollTop = 0;
    $('#bagItems button')?.focus({ preventScroll: true });
  };
  $('#copyBag').onclick = async () => {
    const text = summary(state.items);
    try {
      await navigator.clipboard.writeText(text);
      $('#copyBag').innerHTML = 'Selection copied' + icon('check');
    } catch {
      const fallback = $('#copyText');
      fallback.hidden = false;
      fallback.value = text;
      fallback.focus();
      fallback.select();
      $('#copyBag').textContent = 'Copy the selected text';
    }
  };
  stored = !!state.confirmed;
  sync();
}
