import test from 'node:test';
import assert from 'node:assert/strict';
import { product, colours } from '../src/config.js';
import {
  readBag,
  adjust,
  total,
  lines,
  summary,
  lineKey,
  canValidate,
  validateBag,
} from '../src/state/bag.js';

const [first, second] = product.sizes;
const black = lineKey('black', first),
  blue = lineKey('navy', first);

test('unreadable storage always gives an editable empty bag', () => {
  for (const text of [
    'bad data',
    null,
    '',
    'null',
    '[]',
    '{"items":false,"colour":{},"saved":"true"}',
  ]) {
    assert.deepEqual(readBag(text), { items: {}, saved: [], colour: 'black', confirmed: null });
  }
});
test('legacy sizes and the old saved hoodie migrate to Black, capped at the limit', () => {
  const old = JSON.stringify({ items: { [first]: 9999, [second]: 1.5, unknown: 4 }, saved: true });
  assert.deepEqual(readBag(old), {
    items: { [black]: product.maxPerSize },
    saved: ['black'],
    colour: 'black',
    confirmed: null,
  });
});
test('changing one colour never changes another item in the same size', () => {
  const state = readBag(null);
  adjust(state, black, 1);
  adjust(state, blue, product.maxPerSize + 10);
  adjust(state, black, -1);
  assert.deepEqual(state.items, { [blue]: product.maxPerSize });
  assert.equal(total(state.items), product.maxPerSize);
  assert.equal(adjust(state, 'lime/S', 1), false);
  assert.equal(adjust(state, black, 1.5), false);
  adjust(state, blue, -product.maxPerSize);
  assert.deepEqual(state.items, {});
});
test('validation rejects empty, unknown or malformed lines', () => {
  for (const items of [
    null,
    {},
    [],
    { unknown: 3 },
    { 'black/': 4 },
    { [blue]: 0 },
    { [blue]: 0.4 },
    { [black]: product.maxPerSize + 1 },
    { [black]: NaN },
    { [black]: 1, [blue]: '4' },
  ]) {
    assert.equal(canValidate(items), false);
    assert.equal(validateBag({ items }), false);
  }
});
test('an unchanged confirmation survives reload, edits and tampering cancel it', () => {
  const state = readBag(null);
  adjust(state, blue, 1);
  adjust(state, black, 2);
  state.saved = ['navy', 'pine'];
  state.colour = 'pine';
  assert.ok(validateBag(state));
  const restored = readBag(JSON.stringify(state));
  assert.deepEqual(restored, state);
  assert.equal(adjust(restored, black, -1), true);
  assert.equal(restored.confirmed, null);
  state.items[blue] = 7;
  assert.equal(readBag(JSON.stringify(state)).confirmed, null);
});
test('the shareable summary is ordered and excludes private browser data', () => {
  const items = { [blue]: 2, [black]: 1 };
  assert.deepEqual(summary(items).split('\n'), [
    product.branch + ' — ' + product.name,
    'Black / Size ' + first + ' × 1',
    'Midnight Navy / Size ' + first + ' × 2',
    'Total items 3',
    '',
    'Colour and size preferences only. No order has been sent.',
  ]);
});
test('every supported size/colour pair is distinct and can be restored', () => {
  const state = readBag(null);
  for (const { id } of colours)
    for (const size of product.sizes) adjust(state, lineKey(id, size), 1);
  assert.equal(lines(state.items).length, colours.length * product.sizes.length);
  assert.equal(total(readBag(JSON.stringify(state)).items), colours.length * product.sizes.length);
});
