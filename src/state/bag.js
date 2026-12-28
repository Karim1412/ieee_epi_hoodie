import { product } from '../config.js';

// Only known sizes can enter the bag, including when restoring stale browser data.
export function readBag(raw) {
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    saved = null;
  }
  const items = {};
  for (const size of product.sizes) {
    const quantity = saved?.items?.[size];
    if (Number.isInteger(quantity) && quantity > 0) {
      items[size] = Math.min(quantity, product.maxPerSize);
    }
  }
  return { items, saved: saved?.saved === true };
}

export function adjust(items, size, delta) {
  if (!product.sizes.includes(size) || !Number.isInteger(delta)) return;
  const next = Math.min(product.maxPerSize, (items[size] || 0) + delta);
  if (next <= 0) delete items[size];
  else items[size] = next;
}

export const total = (items) => product.sizes.reduce((sum, size) => sum + (items[size] || 0), 0);

export function summary(items) {
  const rows = product.sizes
    .filter((size) => items[size])
    .map((size) => `Size ${size} × ${items[size]}`);
  return [
    `${product.branch} — ${product.name} (${product.colour})`,
    ...rows,
    `Total items: ${total(items)}`,
  ].join('\n');
}
