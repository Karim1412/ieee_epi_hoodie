// Keep public campaign settings together. Size labels indicate preferences only.
export const product = {
  name: 'Ascent Zip-Up',
  branch: 'IEEE EPI SB',
  colour: 'Black',
  sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  storageKey: 'epi.ascent.v1',
  maxPerSize: 99,
};

export const lighting = [
  { key: 'jade', label: 'Jade', hue: -52, rgb: [79, 242, 182] },
  { key: 'glacier', label: 'Glacier', hue: 0, rgb: [125, 215, 255] },
  { key: 'crimson', label: 'Crimson', hue: 145, rgb: [252, 93, 110] },
];

export const defaultLight = 'glacier';

// Relative to index.html, so publishing at / or /ieee-epi-ascent/ works identically.
export const images = {
  eagle: './assets/images/eagle.webp',
  ridge: './assets/images/ridge.webp',
  iris: './assets/images/iris.webp',
  logo: './assets/images/ieee.webp',
  back: './assets/images/back.webp',
  front: './assets/images/front.webp',
  ascent: './assets/images/ascent.webp',
  profile: './assets/images/profile.webp',
};

// Focal points and crop widths use pixel coordinates on the 1122 × 1402 originals.
const photo = (source, name, x, y, w, kind = 'details') => ({ source, name, x, y, w, kind });
export const photos = [
  photo('back', 'Back view', 555, 630, 1010, 'body'),
  photo('back', 'The eagle', 694, 561, 335),
  photo('front', 'Front view', 563, 630, 1010, 'body'),
  photo('front', 'Chest mark', 706, 545, 345),
  photo('back', 'The Art of Innovation', 567, 665, 540),
  photo('front', 'Zip and hood', 552, 422, 388),
];
