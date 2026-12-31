// The picture gets as sharp as the phone can keep up with, and never blurrier for nothing.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Sharp } from '../site/course/js/sharp.js';
/** Plays s seconds on a screen of hz pictures a second, never more than the game asks for (one in 10 ms). cost(scale, t): ms a frame takes to draw. Returns the mean sharpness and pace of the last 20 s and how often the sharpness changed after the first half minute. */
function run(cost, hz = 60, s = 120, sharp = new Sharp(0.5, 0.33, 1)) {
  let t = 0, scale = sharp.scale, sum = 0, n = 0, took = 0, turns = 0; const beat = 1000 / hz, least = Math.ceil(10 / beat - 1e-6) * beat;
  while (t < s * 1000) { const ms = Math.max(least, Math.ceil(cost(scale, t / 1000) / beat - 1e-6) * beat); t += ms; const was = scale; scale = sharp.frame(ms); if (scale !== was && t > 30000) turns++; if (t > (s - 20) * 1000) { sum += scale; took += ms; n++; } } return { scale: sum / n, fps: 1000 * n / took, turns };
}
const SCREENS = [60, 90, 120];
test('a fast phone draws every pixel of the screen', () => { for (const hz of SCREENS) assert.equal(run(() => 3, hz).scale, 1, `${hz}`); });
test('a phone short of pixels gives up speed first, down to about 40 pictures a second, and then sharpness', () => {
  for (const hz of [...SCREENS, 1000]) { const v = run((x) => 60 * x * x, hz, 300); assert.ok(v.fps > 37, `${hz} Hz: ${v.fps} pictures a second`); assert.ok(v.scale > 0.47 && v.scale < 0.67, `${hz} Hz: ${v.scale}`); }
  const v = run((x) => 60 * x * x, 1000, 300); assert.ok(v.fps < 50 && v.scale > 0.58, `without beats: ${v.fps} at ${v.scale}`);
});
test('Full may go down to 30', () => { for (const hz of [...SCREENS, 1000]) { const v = run((x) => 60 * x * x, hz, 300, new Sharp(0.67, 0.33, 1, 32)); assert.ok(v.fps > 28 && v.scale > 0.66, `${hz} Hz: ${v.fps} at ${v.scale}`); } });
test('a battery saver that holds the pace down does not cost sharpness', () => { for (const cap of [33.3, 50]) assert.equal(run(() => cap, 1000).scale, 1, `${cap} ms`); });
test('when leaves and not pixels are the brake, the picture stays sharp', () => { assert.ok(run((x) => 26 + 2 * x, 1000).scale > 0.9); });
test('a short stutter is forgotten', () => { const s = new Sharp(0.5, 0.33, 1); run(() => 40, 60, 5, s); assert.equal(run(() => 3, 60, 120, s).scale, 1); });
// Once settled it may try a sharper picture now and then, less and less often. Nobody may see it swing.
test('it settles', () => { for (const hz of [...SCREENS, 1000]) for (const [v, p] of [[4, 40], [10, 40], [14, 30], [4, 90], [18, 60]]) { const q = run((x) => v + p * x * x, hz, 600); assert.ok(q.turns <= 14, `${hz} Hz, ${v} + ${p}: ${q.turns} changes in ten minutes`); } });
test('it settles when every view costs something else', () => { let a = 7; const dice = () => (a = (a * 16807) % 2147483647) / 2147483647, q = run((x, t) => (8 + 40 * x * x) * (1 + 0.12 * Math.sin(t / 4)) * (0.92 + 0.16 * dice()), 120, 600); assert.ok(q.turns < 25, `${q.turns} changes`); assert.ok(q.scale > 0.4 && q.fps > 34, `${q.scale} ${q.fps}`); });
test('never below what a phone drew before', () => { assert.ok(run(() => 60, 60, 120, new Sharp(0.5, 0.33, 1)).scale >= 0.33); });
