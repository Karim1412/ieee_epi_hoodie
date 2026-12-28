import { smooth, mix, clamp, step } from './easing.js';

// Two independently measured optical centres on the 1448 × 1086 eagle.
export const eyes = {
  left: { u: 554.5 / 1448, v: 359 / 1086, sign: -1 },
  right: { u: 921.5 / 1448, v: 359.5 / 1086, sign: 1 },
};

// Analytic solution to a critically damped spring. This gives the same response
// on high-refresh monitors, budget phones and irregular frame intervals.
export function tracker(rate) {
  let value = 0,
    speed = 0;
  return (target, dt) => {
    const delta = value - target;
    const impulse = speed + rate * delta;
    const drag = Math.exp(-rate * dt);
    value = target + (delta + impulse * dt) * drag;
    speed = (speed - rate * impulse * dt) * drag;
    return value;
  };
}

// All layers share one optical axis. Time alone controls the lens after liftoff,
// so dragging the timeline backwards walks the same path through the pupil.
export function eyePath(t, w, h, bw, bh, top, eye) {
  const small = Math.min(w, h);
  const lock = smooth(0, 1.22, t);
  const sign = eye.sign;
  const centreX = w * 0.5,
    centreY = h * 0.5;
  const breathing = smooth(0.58, 1.68, t) * (1 - smooth(1.68, 2.84, t));
  const cx = centreX + (eye.u - 0.5) * bw * (1 - lock) - sign * small * 0.019 * breathing;
  const cy = mix(top + eye.v * bh, centreY, lock) + small * 0.013 * breathing;
  const initial = (bh * 44) / 1086;
  // Dolly exponentially, hold fine iris detail briefly, then accelerate through it.
  const stop = small * 0.54;
  const glide = smooth(0.015, 1.92, t);
  const focus = initial * Math.pow(stop / initial, glide);
  const exit = step(2.12, 3.74, t);
  const exitRadius = 0.62 * Math.hypot(w, h);
  const dilation = 0.392 - 0.123 * smooth(0.73, 1.91, t) + 0.132 * smooth(2.05, 3.27, t);
  const radius =
    focus +
    small * 0.165 * smooth(1.57, 2.72, t) +
    (exitRadius / 0.401 - stop - small * 0.165) * exit ** 2.75;
  const pupil = radius * dilation;
  const enter = smooth(0.78, 1.61, t);
  return {
    cx,
    cy,
    radius,
    pupil,
    dilation,
    zoom: focus / initial,
    lock,
    sign,
    enter,
    // Camera roll unwinds as the rotating rail takes over.
    roll: sign * (-0.105 + 0.122 * smooth(0.74, 2.02, t) + 0.145 * smooth(2.02, 3.42, t)),
    lightShift: smooth(0.74, 2.67, t),
    birdOpacity: 1 - smooth(1.57, 2.24, t),
    lensOpacity: enter * (1 - smooth(3.09, 3.72, t)),
    railOpacity: smooth(1.96, 2.96, t),
    railScale: mix(0.27, 1, smooth(2.1, 3.53, t)),
    pull: 1 - smooth(0, 0.78, t),
    fringe: clamp(1.6 * exit * exit),
  };
}

// Aim at the selected half of the moving head. Default entry uses the right eye.
export function nearestEye(pointerX, midpoint) {
  return pointerX < midpoint ? eyes.left : eyes.right;
}
