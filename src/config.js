// Keep public campaign settings together. Size labels indicate preferences only.
export const product = {
  name: 'Ascent Zip-Up',
  branch: 'IEEE EPI SB',
  defaultColour: 'black',
  sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  storageKey: 'epi.ascent.v1',
  maxPerSize: 99,
};

// The original photography is black. Other finishes are digital textile previews.
export const colours = [
  { id: 'black', name: 'Black', swatch: '#171c22', rgb: null },
  { id: 'navy', name: 'Midnight Navy', swatch: '#253c68', rgb: [29, 46, 85] },
  { id: 'glacier', name: 'Glacier Blue', swatch: '#82abca', rgb: [109, 153, 185] },
  { id: 'pine', name: 'Alpine Green', swatch: '#215c4f', rgb: [26, 75, 62] },
];
export const colourById = (id) => colours.find((colour) => colour.id === id);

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
