export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
export const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
