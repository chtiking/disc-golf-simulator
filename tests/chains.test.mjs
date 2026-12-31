// What the slack chains catch, where a caught disc comes to rest, and the camera that watches it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as C from '../site/course/js/course.js'; import { BASKET, drape, params, Throw } from '../site/course/js/sim.js'; import { Chase, dent, foresee, pace, RIDE, special } from '../site/course/js/follow.js'; import { DT } from '../site/course/js/physics.js'; import { loadDiscs, byId } from '../site/course/js/discs.js';
globalThis.fetch = async () => ({ text: async () => readFileSync(new URL('../site/course/data/discs.csv', import.meta.url), 'utf8') }); await loadDiscs(); C.setHole(5);
const h = C.hole, B = h.basket, by = C.ground(...B), disc = { disc: byId.get('MVP|Ion'), g: 174 };
/** 200 level throws from 1 m before the basket, from all sides: speed, sideways offset from the pole and height in metres. */
const at = (speed, off, y) => Array.from({ length: 200 }, (_, i) => { const a = i * 2.4; return new Throw({ ...params({ arm: 20 }, { type: 'putt', disc, yaw: a, hyzer: 0, launch: 0, nose: 0, power: 1 }, [B[0] - Math.cos(a) - Math.sin(a) * off, B[1] - Math.sin(a) + Math.cos(a) * off]), y: by + y, speed, hole: h, seed: i * 7 + 1, open: true }); }), share = (l) => l.filter((t) => t.run().holed).length / l.length;

test('chains hang slack: wide until low down, still gathered above the tray', () => { for (let y = 1.3; y > 0.72; y -= 0.05) assert.ok(drape(y) > drape(y - 0.05)); assert.ok(drape(1.0) > 0.8 * drape(1.35) && drape(0.85) > 2 * BASKET.gather); });
test('a putt stays, a graze or a hard throw only sometimes, and what misses the chains never does', () => {
  assert.ok(share(at(8, 0.05, 1.1)) > 0.97); assert.ok(share(at(8, 0.2, 1.1)) > 0.9); const graze = share(at(8, 0.3, 1.1)), hard = share(at(20, 0.05, 1.1)); assert.ok(graze > 0.2 && graze < 0.7, `graze ${graze}`); assert.ok(hard > 0.3 && hard < 0.75, `hard ${hard}`);
  assert.equal(share(at(8, 0.45, 1.1)), 0); assert.equal(share(at(8, 0.05, 1.6)), 0);
});
test('a caught disc glides to rest on the tray, clear of the pole and the rim', () => { for (const t of [...at(8, 0.1, 1.1), ...at(8, 0.2, 0.9)]) { let far = 0, p = null; while (t.step()) { if (p) far = Math.max(far, Math.hypot(t.s[0] - p[0], t.s[1] - p[1], t.s[2] - p[2])); p = t.holed ? [...t.s.slice(0, 3)] : null; } if (!t.holed) continue; const d = Math.hypot(t.s[0] - B[0], t.s[2] - B[1]), r = t.b.r; assert.ok(d - r > BASKET.pole && d + r < BASKET.r, `${d}`); assert.ok(Math.abs(t.s[1] - by - BASKET.tray) < 0.035); assert.ok(far < 0.04, `jumps ${far}`); } });

const from = (n, d, y, speed, o = {}) => { C.setHole(n); const h = C.hole, [x, z] = h.basket; return Array.from({ length: 60 }, (_, i) => { const a = i * 2.4; return new Throw({ ...params({ arm: 20 }, { type: 'putt', disc, yaw: a, hyzer: 0, launch: 0, nose: 0, power: 1 }, [x - Math.cos(a) * d - Math.sin(a) * (o.off || 0), z - Math.sin(a) * d + Math.cos(a) * (o.off || 0)]), y: C.foot(h) + y, speed, hole: h, seed: i + 1, open: true }).run(); }); };
test('baskets 8 and 18 stand on a plinth and 14 is a little low, and all catch like any other', () => {
  for (const [n, up] of [[8, 0.92], [14, -0.2], [18, 0.92], [5, 0]]) { const h = C.holes[n - 1]; assert.ok(Math.abs(C.foot(h) - C.ground(...h.basket) - up) < 1e-9); assert.ok(share(from(n, 1, 1.1, 8)) > 0.97, `hole ${n}`); }
});
test('a plinth turns back what flies into it, and nothing comes to rest on its small top', () => {
  for (const n of [8, 18]) {
    const h = C.holes[n - 1], y = C.foot(h), { h: high, low, top } = C.PLINTH, out = (t) => Math.hypot(t.s[0] - h.basket[0], t.s[2] - h.basket[1]), down = (t) => Math.abs(t.s[1] - C.ground(t.s[0], t.s[2])) < 0.15;
    const into = from(n, 3.5, -0.4, 14); for (const t of into) { assert.ok(!t.holed && out(t) > low && down(t), `ends ${out(t)} from the pole`); assert.ok(t.events.some((e) => e.type === 'planks')); }
    const on = from(n, 0.5, high - h.up + 0.15, 1.5, { off: 0.15 }); assert.ok(on.filter((t) => t.events.some((e) => e.type === 'planks')).length > 50); for (const t of on) assert.ok(!t.holed && out(t) > top && down(t), `rests ${t.s[1] - y} above the foot of the basket`);
    const past = from(n, 3.5, -0.4, 14, { off: low * Math.SQRT2 + 0.15 }); for (const t of past) assert.ok(!t.events.some((e) => e.type === 'planks'), 'clear of it');
  }
});
// --- The camera around the basket: the ride, and the chain shot ---------------------------------------------------
const buzzz = { disc: byId.get('Discraft|Buzzz'), g: 175 }, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a);
/** The first throw from m metres at angle w that ends in the basket (or, with near, passes close by it). */
function found(hole, m, w, near) {
  const lie = [hole.basket[0] + Math.cos(w) * m, hole.basket[1] + Math.sin(w) * m]; if (C.water(...lie) > C.ground(...lie)) return;
  for (const hyzer of [12, 0, -10]) for (const launch of [5, 9, 14, 20]) for (const dy of [0, 0.06, -0.06, 0.12, -0.12]) for (let power = 0.25; power <= 1; power += 0.06) { const o = { ...params({ arm: 24 }, { type: m < 13 ? 'putt' : 'back', disc: buzzz, yaw: w + Math.PI + dy, hyzer, launch, nose: 0, power }, lie), hole, seed: 4 }, f = foresee(o); if (f && f.in === !near) return { o, f }; }
}
/** Flies a throw the way flight() in main.js does, 60 pictures a second on a phone held upright, and measures what the camera does from the ride on. */
function filmed({ o, f }) {
  const th = new Throw(o), s = Float64Array.from(th.s), was = Float64Array.from(th.s), v = Math.hypot(s[3], s[5]), cam = new Chase([s[0] - s[3] / v * 0.4, s[1] + 0.5, s[2] - s[5] / v * 0.4], [s[3] / v, 0, s[5] / v], f), dt = 1 / 60, r = { out: 0, gone: 0, speed: 0, turn: 0, bump: 0, jolt: 0, time: 0, wood: 0, after: 0 }; let acc = 0, ts = 1, a, move, turn, rest = 0;
  while (rest < 0.55) {
    ts += (pace(f, th.t, dt) - ts) * (1 - Math.exp(-dt * 14)); acc += dt * ts; while (acc >= DT && th.mode !== 'rest') { was.set(th.s); th.step(); acc -= DT; } const u = th.mode === 'rest' ? 1 : acc / DT; for (let i = 0; i < 10; i++) s[i] = was[i] + (th.s[i] - was[i]) * u; const t = th.t - DT * (1 - u), c = cam.move(dt, th, 0, s, t); th.events.length = 0; if (th.mode === 'rest') rest += dt;
    const d = sub([...s.slice(0, 3)], c.cam), z = dot(d, c.fwd), y = Math.tan((74 + c.wide * 7) / 2 * Math.PI / 180); if (cam.t > 0.1 && (z < 0.05 || Math.abs(dot(d, c.right) / z) > y * 390 / 844 || Math.abs(dot(d, c.up) / z) > y)) { r.gone += dt; r.out = Math.max(r.out, r.gone); } else r.gone = 0;
    if (a && t > f.at - RIDE && (f.in || t < f.at + 0.5)) { const m = sub(c.cam, a.cam).map((q) => q / dt), w = Math.acos(Math.min(1, dot(c.fwd, a.fwd))) * 180 / Math.PI / dt; r.speed = Math.max(r.speed, len(m)); r.turn = Math.max(r.turn, w); if (move) { r.bump = Math.max(r.bump, len(sub(m, move))); r.jolt = Math.max(r.jolt, Math.abs(w - turn)); } move = m; turn = w; r.time += dt; if (t > f.at) r.after += dt; for (const q of C.treesNear(c.cam[0], c.cam[2])) if (q.kind !== 'bush' && Math.hypot(c.cam[0] - q.x - q.lx * (c.cam[1] - q.y), c.cam[2] - q.z - q.lz * (c.cam[1] - q.y)) < q.tr) r.wood += dt; }
    a = c;
  } return r;
}
test('the camera rides in behind the disc and turns around the basket without a jump, and never loses the disc', () => {
  let n = 0, misses = 0; const holes = new Set(); for (const k of [1, 4, 5, 8, 11, 13, 15, 16, 18]) { C.setHole(k); for (const [i, w] of [0.4, 2, 3.6, 5.2].entries()) for (const m of [10, 24]) for (const near of [false, true]) {
    const g = found(C.hole, m, w, near); if (!g) continue; if (near) misses++; else n++; holes.add(k); const say = `hole ${k}, ${m} m, side ${i}${near ? ', a miss' : ''}`, r = filmed({ o: g.o, f: { ...g.f } }), top = Math.hypot(g.o.speed);
    for (const q of near ? [r] : [r, filmed({ o: g.o, f: { ...g.f, shot: true } })]) { assert.ok(q.out <= 0.1, `${say}: the disc is out of the picture for ${q.out.toFixed(2)} s`); assert.ok(q.speed < top + 8, `${say}: camera at ${q.speed.toFixed(0)} m/s, disc thrown at ${top.toFixed(0)}`); assert.ok(q.turn < 130, `${say}: turns at ${q.turn.toFixed(0)} degrees a second`); assert.ok(q.bump < 6, `${say}: its speed jumps by ${q.bump.toFixed(1)} m/s`); assert.ok(q.jolt < 40, `${say}: its turning jumps by ${q.jolt.toFixed(0)} degrees a second`); assert.equal(q.wood, 0, `${say}: inside a trunk`); if (q !== r) assert.ok(q.time - r.time > 1.5 && q.time - r.time < 2.5, `${say}: the chain shot takes ${(q.time - r.time).toFixed(1)} s more`); }
  } } assert.ok(n > 30 && misses > 30 && holes.size > 7, `only ${n} hole-outs and ${misses} misses on ${holes.size} holes`);
});
test('the chain shot is for aces and long ones, for the rest it comes back once some holes have passed, and a tap ends the slow time', () => {
  const one = { from: 9, n: 3, par: 3, clear: 1, gap: 9, holes: 0 }, gets = (o) => special({ ...one, ...o }) >= 1; assert.ok(!gets({}) && gets({ n: 1 }) && gets({ from: 20 }) && gets({ holes: 10 }) && !gets({ from: 15, holes: 3 }) && gets({ from: 15, holes: 6 }) && gets({ from: 15, holes: 3, clear: 0.4 })); assert.ok(special({ ...one, gap: 0.2 }) > special(one) && special({ ...one, n: 1, par: 3 }) > special(one));
  const f = { at: 2, in: true, shot: true, since: 0, cut: false }; assert.equal(pace(f, 1), 1); assert.ok(pace(f, 2 - 1e-6) < 0.2); let low = 1; for (let i = 0; i < 60; i++) low = Math.min(low, pace(f, 2.01, 1 / 60)); assert.ok(low < 0.03); assert.equal(pace({ ...f, cut: true }, 2, 0, true), 4); assert.equal(pace({ ...f, cut: true }, 2), 1); assert.equal(pace(null, 2, 0, true), 4);
  assert.deepEqual(dent([0, 1, 0], [0.1, 1, 0.1]), [0.1, 0.1]); assert.deepEqual(dent([0, 1, 0], [0.1, 0.6, 0.1]), [0, 0]); // the links let go of a disc that has dropped
});
