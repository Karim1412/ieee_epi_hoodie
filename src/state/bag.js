import { product, colours, colourById } from '../config.js';

// Stable ids allow display names to change without breaking an existing bag.
export const lineKey = (colour, size) => colour + '/' + size;
const catalog = colours.flatMap((colour) =>
  product.sizes.map((size) => ({ key: lineKey(colour.id, size), colour, size })),
);
const known = new Set(catalog.map((row) => row.key));
const validQuantity = (q) => Number.isInteger(q) && q >= 1 && q <= product.maxPerSize;

export function lines(items) {
  return catalog
    .filter((row) => validQuantity(items[row.key]))
    .map((row) => ({ ...row, quantity: items[row.key] }));
}
export const total = (items) => lines(items).reduce((sum, line) => sum + line.quantity, 0);

export function canValidate(items) {
  if (!items || typeof items !== 'object' || Array.isArray(items)) return false;
  const keys = Object.keys(items);
  return keys.length > 0 && keys.every((key) => known.has(key) && validQuantity(items[key]));
}

// A local confirmation records exactly which lines were reviewed. It grants no
// authority, makes no network request, and becomes stale as soon as a line changes.
function snapshot(items) {
  return JSON.stringify(lines(items).map(({ key, quantity }) => [key, quantity]));
}
export function validateBag(state) {
  state.confirmed = canValidate(state.items) ? snapshot(state.items) : null;
  return !!state.confirmed;
}
export function readBag(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  const items = {};
  for (const { key, colour, size } of catalog) {
    // Before the colour selector, every quantity referred to Black.
    const legacy = colour.id === product.defaultColour ? data?.items?.[size] : undefined;
    const q = data?.items?.[key] ?? legacy;
    if (Number.isInteger(q) && q > 0) items[key] = Math.min(q, product.maxPerSize);
  }
  const saved = colours
    .filter(({ id }) =>
      data?.saved === true
        ? id === product.defaultColour
        : Array.isArray(data?.saved) && data.saved.includes(id),
    )
    .map(({ id }) => id);
  const colour = colourById(data?.colour)?.id ?? product.defaultColour;
  const confirmed =
    canValidate(data?.items) && data.confirmed === snapshot(items) ? data.confirmed : null;
  return { items, saved, colour, confirmed };
}

export function adjust(state, key, delta) {
  if (!known.has(key) || !Number.isSafeInteger(delta)) return false;
  const previous = state.items[key] || 0;
  const next = Math.max(0, Math.min(previous + delta, product.maxPerSize));
  if (next === previous) return false;
  if (!next) delete state.items[key];
  else state.items[key] = next;
  state.confirmed = null;
  return true;
}

export function summary(items) {
  return [
    product.branch + ' — ' + product.name,
    ...lines(items).map(
      ({ colour, size, quantity }) => colour.name + ' / Size ' + size + ' × ' + quantity,
    ),
    'Total items ' + total(items),
    '',
    'Colour and size preferences only. No order has been sent.',
  ].join('\n');
}
