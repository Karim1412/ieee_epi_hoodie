import { $, $$, icon } from './dom.js';
import { product, images } from '../config.js';
import { readBag, adjust, total, summary } from '../state/bag.js';

function localState() {
  try {
    return readBag(localStorage.getItem(product.storageKey));
  } catch {
    return readBag(null);
  }
}

function makeRow() {
  const row = document.createElement('div');
  row.className = 'bagRow';
  row.innerHTML = '<span class="miniPic"><img alt=""></span><div><h3></h3><p></p></div>';
  $('img', row).src = images.ascent;
  $('h3', row).textContent = product.name;
  $('p', row).textContent = product.colour;
  return row;
}

function button(name, symbol, action) {
  const control = document.createElement('button');
  control.setAttribute('aria-label', name);
  control.innerHTML = icon(symbol);
  control.onclick = action;
  return control;
}

export function initBag(go) {
  const bag = $('#bagDrawer');
  const state = localState();
  const { items } = state;
  let selected = null;
  let noticeTimer;

  function persist() {
    const count = total(items);
    $('#bagNum').textContent = '(' + count + ')';
    $('#bagNav').setAttribute('aria-label', `Open bag, ${count} ${count === 1 ? 'item' : 'items'}`);
    $('#save').setAttribute('aria-pressed', state.saved);
    $('#save').setAttribute('aria-label', state.saved ? 'Remove saved hoodie' : 'Save hoodie');
    try {
      localStorage.setItem(product.storageKey, JSON.stringify(state));
    } catch {
      // Private browsing can disable storage. The current page still retains its state.
    }
  }

  function notify(message) {
    clearTimeout(noticeTimer);
    $('#notice').textContent = message;
    $('#notice').classList.add('show');
    noticeTimer = setTimeout(() => $('#notice').classList.remove('show'), 1600);
  }

  function renderItem(size) {
    const row = makeRow();
    const data = $('h3', row).parentElement;
    $('p', row).textContent += ' / ' + size;
    const controls = document.createElement('div');
    controls.className = 'qty';

    const change = (delta) => {
      adjust(items, size, delta);
      persist();
      render();
      const focus = $$('#bagItems button').find(
        (b) => b.dataset.size === size && b.dataset.delta === String(delta),
      );
      if (focus && !focus.disabled) focus.focus();
      else $('#continueShopping').focus({ preventScroll: true });
    };

    const less = button('Decrease ' + size + ' quantity', 'minus', () => change(-1));
    const more = button('Increase ' + size + ' quantity', 'add', () => change(1));
    less.dataset.size = more.dataset.size = size;
    less.dataset.delta = '-1';
    more.dataset.delta = '1';
    more.disabled = items[size] >= product.maxPerSize;
    const amount = document.createElement('input');
    amount.readOnly = true;
    amount.value = items[size];
    amount.setAttribute('aria-label', 'Quantity of ' + size);
    controls.append(less, amount, more);
    data.append(controls);
    row.append(button('Remove ' + size, 'close', () => change(-items[size])));
    $('#bagItems').append(row);
  }

  function renderSaved() {
    const region = $('#savedItems');
    region.replaceChildren();
    if (!state.saved) return;
    const heading = document.createElement('h3');
    heading.textContent = 'Saved';
    const row = makeRow();
    const sizes = document.createElement('button');
    sizes.className = 'under';
    sizes.textContent = 'Select size';
    sizes.onclick = () => {
      go('product');
      $('#sizes').scrollIntoView({ block: 'center' });
      $('#sizes button').focus({ preventScroll: true });
    };
    $('h3', row).parentElement.append(sizes);
    const remove = button('Remove saved hoodie', 'close', () => {
      state.saved = false;
      persist();
      render();
      $('#continueShopping').focus();
    });
    remove.className = 'remove';
    row.append(remove);
    region.append(heading, row);
  }

  function render() {
    const count = total(items);
    $('#bagTitle').textContent = count ? `Your bag (${count})` : 'Your bag';
    $('#bagItems').innerHTML = count ? '' : '<p class="empty">Your bag is empty.</p>';
    $('#bagNotice').textContent =
      `Copy your selection and share it with ${product.branch} to confirm sizes and availability. No order has been placed.`;
    $('#bagNotice').hidden = !count;
    $('#copyBag').hidden = !count;
    $('#copyText').hidden = true;
    $('#copyBag').innerHTML = 'Copy selection' + icon('copy');
    $('#continueShopping').textContent = count ? 'Continue exploring' : 'Explore the hoodie';
    for (const size of product.sizes) if (items[size]) renderItem(size);
    renderSaved();
  }

  function openBag() {
    render();
    bag.showModal();
  }

  for (const size of product.sizes) {
    const select = document.createElement('button');
    select.textContent = size;
    select.setAttribute('aria-pressed', 'false');
    select.onclick = () => {
      selected = size;
      $('#err').textContent = '';
      for (const el of $$('#sizes button')) el.setAttribute('aria-pressed', el === select);
    };
    $('#sizes').append(select);
  }

  $('#toBag').onclick = () => {
    if (!selected) {
      $('#err').textContent = 'Choose a size to add the hoodie.';
      $('#sizes button').focus();
      return;
    }
    if (items[selected] >= product.maxPerSize) {
      $('#err').textContent = 'This size is already at the maximum quantity.';
      return;
    }
    $('#err').textContent = '';
    adjust(items, selected, 1);
    persist();
    openBag();
  };
  $('#save').onclick = () => {
    state.saved = !state.saved;
    persist();
    notify(state.saved ? 'Saved to your bag' : 'Removed from saved');
  };
  $('#fitBtn').onclick = () => {
    $('#fit').hidden = !$('#fit').hidden;
    $('#fitBtn').setAttribute('aria-expanded', !$('#fit').hidden);
  };
  $('#bagNav').onclick = openBag;
  bag.addEventListener('click', (event) => {
    if (event.target === bag) bag.close();
  });
  $('#continueShopping').onclick = () => (total(items) ? bag.close() : go('product'));
  $('#copyBag').onclick = async () => {
    const text = summary(items);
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
  persist();
}
