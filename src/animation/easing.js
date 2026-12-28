// Smooth camera moves and transitions share a clamped 0..1 interval.
export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const step = (start, end, t) => clamp((t - start) / (end - start));
export const smooth = (start, end, t) => {
  const fraction = step(start, end, t);
  return fraction * fraction * (3 - 2 * fraction);
};
export const mix = (a, b, t) => a + (b - a) * t;
