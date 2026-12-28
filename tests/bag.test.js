import test from 'node:test';
import assert from 'node:assert/strict';
import { product } from '../src/config.js';
import { readBag, adjust, total, summary } from '../src/state/bag.js';

const [first, second] = product.sizes;

test('a damaged saved bag does not prevent opening the shop', () => {
  for (const text of ['bad data', null, '', 'null', '[]']) {
    assert.deepEqual(readBag(text), { items: {}, saved: false });
  }
});

test('stored quantities are bounded, integral and restricted to supported sizes', () => {
  const raw = JSON.stringify({ items: { [first]: 9999, [second]: 1.5, unknown: 4 }, saved: true });
  assert.deepEqual(readBag(raw), { items: { [first]: product.maxPerSize }, saved: true });
});

test('quantities increase, cap at the configured limit and disappear at zero', () => {
  const items = {};
  adjust(items, first, 1);
  adjust(items, first, product.maxPerSize);
  adjust(items, 'unknown', 4);
  adjust(items, second, 1.5);
  assert.equal(total(items), product.maxPerSize);
  adjust(items, first, -product.maxPerSize);
  assert.deepEqual(items, {});
});

test('the copyable text follows display order and survives a storage round trip', () => {
  const items = {};
  adjust(items, second, 1);
  adjust(items, first, 2);
  const restored = readBag(JSON.stringify({ items, saved: true }));
  assert.deepEqual(restored.items, items);
  assert.deepEqual(summary(items).split('\n'), [
    `${product.branch} — ${product.name} (${product.colour})`,
    `Size ${first} × 2`,
    `Size ${second} × 1`,
    'Total items: 3',
  ]);
});
