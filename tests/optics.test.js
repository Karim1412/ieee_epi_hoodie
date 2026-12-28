import test from 'node:test';
import assert from 'node:assert/strict';
import { tracker, eyes, nearestEye, eyePath } from '../src/animation/optics.js';
import { refract } from '../src/graphics/cornea.js';
import { relief } from '../src/animation/eagle.js';

test('eyes lead the head without overshoot, independent of refresh rate', () => {
  const step = (rate, fps) => {
    const follow = tracker(rate);
    let x = 0;
    for (let i = 0; i < fps / 5; i++) {
      const next = follow(1, 1 / fps);
      assert.ok(next > x && next <= 1);
      x = next;
    }
    return x;
  };
  assert.ok(step(36, 60) > step(12.6, 60));
  assert.ok(Math.abs(step(12.6, 30) - step(12.6, 120)) < 1e-9);
});
test('pointer selects the side of the displaced head and the bill projects beyond the eye', () => {
  assert.equal(nearestEye(40, 80), eyes.left);
  assert.equal(nearestEye(80, 80), eyes.right);
  assert.ok(relief(0.509, 0.493) > relief(eyes.right.u, eyes.right.v));
});
for (const [w, h, bw] of [
  [390, 844, 562],
  [1366, 768, 822],
  [2560, 1080, 1156],
  [844, 390, 394],
]) {
  test('optical continuity through both pupils at ' + w + ' × ' + h, () => {
    for (const eye of Object.values(eyes)) {
      const frame = (t) => eyePath(t, w, h, bw, bw * 0.75, h * 0.26, eye);
      const first = frame(0);
      assert.equal(first.zoom, 1);
      assert.equal(first.cx, w / 2 + (eye.u - 0.5) * bw);
      let prev = first;
      for (let i = 1; i <= 374; i++) {
        const current = frame(i / 100);
        assert.ok(Object.values(current).every(Number.isFinite));
        assert.ok(current.radius >= prev.radius - 1e-9);
        assert.ok(current.pupil > 0 && current.pupil < current.radius);
        assert.ok(Math.abs(current.cx - prev.cx) < 0.01 * w);
        assert.ok(Math.max(current.birdOpacity, current.lensOpacity, current.railOpacity) > 0.45);
        const sample = {};
        // The pigment turns under the cornea. Its radius must remain locked
        // to the pupil, and the optical centre must remain invariant.
        for (const angle of [0, 0.91, 2.37, 5.01]) {
          refract(
            Math.cos(angle) * current.dilation,
            Math.sin(angle) * current.dilation,
            current,
            sample,
          );
          assert.ok(
            Math.abs(Math.hypot(sample.u * 1672 - 832, sample.v * 941 - 456) - 141) < 0.001,
          );
        }
        refract(0, 0, current, sample);
        assert.equal(sample.u, 832 / 1672);
        assert.equal(sample.v, 456 / 941);
        prev = current;
      }
      assert.equal(prev.cx, w * 0.5);
      assert.equal(prev.cy, h * 0.5);
      assert.ok(prev.pupil >= Math.hypot(w, h) * 0.5);
      assert.equal(prev.railScale, 1);
      assert.equal(prev.railOpacity, 1);
    }
  });
}
