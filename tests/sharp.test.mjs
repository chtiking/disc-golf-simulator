// The picture gets as sharp as the phone can keep up with, and never blurrier for nothing.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Sharp } from '../site/course/js/sharp.js';
/** Plays s seconds on a screen of hz pictures a second. cost(scale): ms a frame takes to draw. Returns the mean sharpness of the last 20 s. */
function run(cost, hz = 60, s = 120, sharp = new Sharp(0.56, 0.4, 0.9)) { let t = 0, scale = sharp.scale, sum = 0, n = 0; const beat = 1000 / hz; while (t < s * 1000) { const ms = Math.ceil(cost(scale) / beat - 1e-6) * beat; t += ms; scale = sharp.frame(ms); if (t > (s - 20) * 1000) { sum += scale; n++; } } return sum / n; }
test('a fast phone ends at the sharpest picture', () => { for (const hz of [60, 90, 120]) assert.ok(run(() => 3, hz) > 0.85, `${hz}`); });
test('a phone short of pixels gives up sharpness for speed', () => { const v = run((x) => 60 * x * x); assert.ok(v < 0.6 && v > 0.42, `${v}`); });
test('a battery saver that holds the pace down does not cost sharpness', () => { for (const cap of [33.3, 20]) assert.ok(run(() => cap, 1000) > 0.85, `${cap} ms`); });
test('when leaves and not pixels are the brake, the picture stays sharp', () => { assert.ok(run((x) => 26 + 2 * x, 1000) > 0.8); });
test('a short stutter is forgotten', () => { const s = new Sharp(0.56, 0.4, 0.9); run(() => 40, 60, 5, s); assert.ok(run(() => 3, 60, 120, s) > 0.8); });
