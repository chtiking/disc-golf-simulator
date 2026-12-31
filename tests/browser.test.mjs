// Opens what gets published in a real browser and plays it with a finger. Publishing depends on it.
import test, { describe } from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs'; import { join } from 'node:path'; import { SITE, glad, own, phone, pull, ready, tap, until } from './phone.mjs';
/** Whether the folder has this page, from a version that has a release folder: older ones know nothing of this test. */
const made = (path, f = join(SITE, path, 'index.html')) => existsSync(f) && /\/r\/\w+\//.test(readFileSync(f, 'utf8'));
/** Pictures come by themselves; once that is seen, they are asked for one by one. A machine without a graphics card has nothing left for the other tests otherwise. */
const wind = async (p) => { const t = await p.evaluate(() => game.env.t); await p.waitForFunction((t) => game.env.t > t, t); await p.evaluate(() => { window.holdFrames = true; let T = performance.now(); window.run = (n) => { for (let i = 0; i < n; i++) game.loop(T += 16.7); }; }); };
/** Pictures come by themselves again. A browser needs them to end the glide after a pull, and swallows the next tap until then. Only the first two draw the park: without a graphics card one takes a second, and the taps would wait behind them. */
const flow = (p) => p.evaluate(() => { const draw = game.R.render; let n = 0; game.R.render = (...a) => { if (n++ < 2) draw(...a); }; window.holdFrames = false; requestAnimationFrame(game.loop); });
describe('what gets published', { concurrency: 2 }, () => {
for (const path of ['course/', 'preview/course/']) if (own || made(path)) test(`${path} opens, plays a throw, finishes a hole and comes back after a reload`, { timeout: 720000 }, async () => {
  const { p, cx, wrong } = await phone(path); await ready(p); const cdp = await cx.newCDPSession(p); assert.deepEqual(await p.evaluate(async () => { await document.fonts.ready; const of = (s) => [...new Set([...document.fonts].filter((f) => f.status === s).map((f) => f.family))]; return [of('loaded').length, of('error')]; }), [2, []], 'one font for words, one for headings, whatever this version calls them'); await glad(p, wrong); await wind(p); assert.ok((await p.screenshot()).length > 60000, 'the picture is empty'); // once pictures wait to be asked for: beside a second page without a graphics card it did not get its turn within a minute
  await tap(p, '#go'); await p.evaluate(() => { game.R.scale = game.R.least; run(3); }); if (await p.locator('#show').isVisible()) { await tap(p, '#shA'); await until(p, () => game.mode === 'play', wrong); await p.evaluate(() => run(3)); } /* a new player picks a disc first; versions before the packs do not ask */ await pull(p, cdp); await p.evaluate(() => run(3)); await p.waitForFunction(() => game.fl || game.G.P[0].n); assert.ok(await p.evaluate(() => { game.settle(); return game.G.P[0].n; }) >= 1);
  // The rest of the way in, from beside the basket: every throw is a real one, only the walk is short.
  for (let i = 0; i < 12 && !await p.evaluate(() => game.G.P[0].done); i++) { await p.evaluate(() => { game.G.P[0].lie = [game.hole.basket[0] + 3, game.hole.basket[1]]; game.toLie(true); }); await pull(p, cdp, 44); await p.evaluate(() => game.settle()); }
  await flow(p);
  await until(p, () => document.querySelector('#res').open, wrong); const n = await p.evaluate(() => game.G.P[0].score[0]); assert.ok(n >= 2 && n < 12, `${n} throws`); await glad(p, wrong); await tap(p, '#rNext'); await until(p, () => game.hole.n === 2 && !document.querySelector('#res').open, wrong);
  await glad(p, wrong); await p.reload(); await ready(p); await wind(p); assert.deepEqual(await p.evaluate(() => [game.hole.n, game.G.P[0].score[0], game.S.players[0].xp > 0]), [2, n, true]); await glad(p, wrong); await cx.close();
});
// Every triangle Light does not draw is sharpness on a phone. Before point 17 of CLAUDE.md it drew 2.07 and 2.36 million a frame here, and 3.2 million every 16th time.
if (own) test('Light keeps to its triangles', { timeout: 480000 }, async () => {
  const { p, cx, wrong } = await phone('course/'); await ready(p); await wind(p); const r = await p.evaluate(async () => {
    const G = WebGL2RenderingContext.prototype, by = (f, n) => { const draw = G[f]; G[f] = function (...a) { sum += n(a); return draw.apply(this, a); }; }, out = {}; let sum = 0; by('drawElements', (a) => a[1] / 3); by('drawElementsInstanced', (a) => a[1] / 3 * a[4]); by('drawArraysInstanced', (a) => (a[2] - 2) * a[3]); Object.defineProperty(game.R, 'scale', { get: () => 0.03, set() {} });
    for (const h of [1, 13]) { await game.goTo(h); game.enter(); run(3); const l = []; for (let i = 0; i < 16; i++) { sum = 0; game.R.render(Object.assign(game.env, { instant: false })); l.push(sum / 1000); } out[h] = [l.reduce((a, x) => a + x) / 16, Math.max(...l)].map(Math.round); } return out;
  }); assert.ok(r[1][0] < 550 && r[13][0] < 1050, `thousands a frame on hole 1 and 13: ${r[1][0]}, ${r[13][0]}`); assert.ok(r[13][1] < 1300, `at worst ${r[13][1]}`); assert.ok(r[1][0] > 150, 'the wood is gone'); await glad(p, wrong); await cx.close();
});
if (own) test('the skip range opens', { timeout: 120000 }, async () => { const { p, cx, wrong } = await phone('range/'); await p.waitForFunction(() => document.querySelector('#pshot').textContent.length > 20); await p.waitForTimeout(3000); assert.deepEqual(wrong, []); await cx.close(); });
if (own) test('a file that does not arrive ends in a button, not in an endless wait', { timeout: 240000 }, async () => {
  const { p, cx } = await phone('course/'); await cx.route('**/oak_leaf.png', (r) => r.abort()); await p.reload(); await p.waitForFunction(() => document.querySelector('#load').className === 'bad'); assert.match(await p.textContent('#step'), /did not arrive/); await cx.unroute('**/oak_leaf.png'); await tap(p, '#load button'); await ready(p);
  await cx.route('**/js/sim.js', (r) => r.abort()); await p.reload(); await p.waitForFunction(() => document.querySelector('#load').className === 'bad'); assert.match(await p.textContent('#step'), /did not/); await cx.close();
});
});
