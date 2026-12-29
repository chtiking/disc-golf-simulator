// CALIBRATION. The way of working behind the ground physics, as a module the product ships with:
//
//   1. say what real skips do            TARGETS in tune.js: estimates now, measurements later
//   2. throw the same shot for real      flown from the hand by the flight model, so the landing is never typed in
//   3. compare length, height, direction check()
//   4. tune inside sensible limits       fit(), which only touches TARGETS.knobs
//   5. keep it from slipping             `npm test` fails when a case leaves its range
//
// Runs the same in the browser and in Node. Nothing here is used while playing.
import * as K from './skip.js';
import * as T from './tune.js';

const DEG = Math.PI / 180, mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
export const SPOTS = [0, 1, 2, 3, 4];

/** Finds the arm speed that carries the disc `metres` to its first touch, and returns the state just before landing. */
export function throwFor(d, { carry, launch, hyzer = 0, hand = 1 }) {
  let lo = 8, hi = 45, land; const go = (speed) => K.carry(d, K.release(d, { speed, launch, hyzer: hyzer * hand, hand }));
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; land = go(m); if (Math.sqrt(land.x * land.x + land.z * land.z) < carry) lo = m; else hi = m; }
  const speed = (lo + hi) / 2, start = K.release(d, { speed, launch, hyzer: hyzer * hand, hand }); land = K.carry(d, start); const near = K.carry(d, start, 0.35);
  // Turn and shift the world so that it lands at 0, 0 travelling along x.
  const a = K.attitude(land), c = K.cos(-a.head * DEG), s = K.sin(-a.head * DEG), out = { ...near, t: 0, x: 0, z: 0 }, x = near.x - land.x, z = near.z - land.z; out.x = x * c - z * s; out.z = x * s + z * c;
  for (const [p, q] of [['vx', 'vz'], ['nx', 'nz'], ['Lx', 'Lz']]) { const u = near[p], v = near[q]; out[p] = u * c - v * s; out[q] = u * s + v * c; }
  return { state: out, speed, landing: { speed: K.speedOf(land), rpm: Math.abs(K.spinOf(land, d)) * 30 / Math.PI, ...a } };
}
/** The throws every case is judged with: one per launch angle in TARGETS.throw. */
export function throwsFor(t = T.TARGETS.throw) { const d = K.makeDisc(t.disc, { plastic: t.plastic, wear: t.wear || 0 }); return { d, list: [t.launch].flat().map((launch) => ({ launch, ...throwFor(d, { ...t, launch }) })) }; }
/** Throws one case at every spot and launch angle. */
export function measure(c, th = throwsFor(), spots = SPOTS, dt) {
  const R = []; for (const q of th.list) for (const spot of spots) R.push(K.simulate(th.d, K.makeGround([{ name: c.surface, wet: c.wet, firm: c.firm, length: c.length }], { spot, temp: c.temp ?? 15 }), q.state, dt ? { dt } : {}));
  const pick = (f) => mid(R.map(f)), total = R.map((r) => r.total);
  return { total: mid(total), low: Math.min(...total), high: Math.max(...total), hop: pick((r) => r.hop.len), height: pick((r) => r.height) * 100, left: pick((r) => -r.side), turn: pick((r) => -r.turn), time: pick((r) => r.time), kept: pick((r) => r.first.out.speed / r.first.in.speed), how: R[R.length >> 1].how, runs: R.length };
}
const inside = (v, r) => !r || (v >= r[0] - 1e-9 && v <= r[r.length - 1] + 1e-9);
/** Compares every case with its target. Each verdict says what is off, in plain words. */
export function check(targets = T.TARGETS, spots = SPOTS, dt) {
  const th = throwsFor(targets.throw), far = {}, got = {}; for (const c of targets.cases) got[c.id] = measure(c, !c.carry || c.carry === targets.throw.carry ? th : (far[c.carry] ||= throwsFor({ ...targets.throw, carry: c.carry })), spots, dt);
  return { throws: th.list.map(({ launch, speed, landing }) => ({ launch, speed, landing })), cases: targets.cases.map((c) => { const m = got[c.id], off = [];
    if (!inside(m.total, c.total)) off.push(m.total < c.total[0] ? 'too short' : 'too long');
    if (!inside(m.height, c.height)) off.push(m.height < c.height[0] ? 'too flat' : 'too high');
    if (c.flatter && m.height > got[c.flatter[0]].height * c.flatter[1]) off.push('not flatter than ' + targets.cases.find((q) => q.id === c.flatter[0]).name.toLowerCase());
    if (c.left !== undefined && m.left < c.left) off.push('does not finish on the fade side');
    if (!inside(m.turn, c.turn)) off.push('turns the wrong amount'); if (c.big && m.high > c.big * 1.15) off.push('big skips come too easily'); return { ...c, got: m, off, ok: !off.length }; }) };
}
const V = 'Vortica', D = 'Disc Golf Set';
/** What experienced players say happens, as checks that pass or fail. No distances here: neither guide gives any. */
export function behaviours() {
  const base = { ...throwsFor().list[1].landing }, land = { speed: base.speed, rpm: base.rpm, down: base.down, hyzer: base.hyzer, nose: base.nose, height: 3 }, out = [];
  const go = (o = {}, g = {}, disc = 'Destroyer', plastic = 'Premium') => { const d = K.makeDisc(disc, { plastic }), s = K.aim(d, { ...land, ...o }), R = [0, 1, 2].map((spot) => K.simulate(d, K.makeGround([{ name: 'Short grass', wet: 0.05, firm: 0.7, length: 24, ...g }], { spot, slopeZ: g.slopeZ || 0 }), s)), m = (f) => mid(R.map(f)); return { total: m((r) => r.total), high: m((r) => r.height) * 100, left: m((r) => -r.side), turn: m((r) => -r.turn), fwd: m((r) => r.forward) }; };
  const add = (says, who, ok, saw) => out.push({ says, who, ok: !!ok, saw }), n = (x) => x.toFixed(1);
  // The tilt at which the inner corner and the edge of the rim touch together, from the mold's own cross-section.
  const both = (name) => { const D0 = T.DISCS[name]; return Math.atan2(D0.nose - D0.edge / 20, D0.rim - D0.flat) / DEG; }, fast = { down: 9, nose: -4, speed: 14 }, ref = go(), a = both('Destroyer');
  const sweep = [6, 12, 18, 24, 32, 42].map((hyzer) => [hyzer, go({ ...fast, hyzer })]), best = sweep.reduce((p, q) => q[1].total > p[1].total ? q : p), low = sweep[0][1], midd = sweep.reduce((p, q) => Math.abs(q[0] - a) < Math.abs(p[0] - a) ? q : p)[1], tip = sweep[4][1];
  add('The longest skip comes when both parts of the rim touch together', V, Math.abs(best[0] - a) <= 10, `both touch at ${n(a)} deg, longest at ${best[0]} deg`);
  add('On the outer edge alone the disc flares up and turns more sharply', V, tip.turn > low.turn && tip.high / Math.max(1, tip.total) > low.high / Math.max(1, low.total), `turns ${n(tip.turn)} deg against ${n(low.turn)}`);
  add('On the inner rim alone it goes straighter and stays low', V, Math.abs(low.left) < Math.abs(midd.left) && low.high < midd.high, `${n(low.high)} cm high against ${n(midd.high)}`);
  add('Drivers skip farther than slower discs', V, ref.total > go({}, {}, 'Buzzz').total && go({}, {}, 'Buzzz').total > go({}, {}, 'Judge', 'Base').total, 'same landing for all three');
  add('Drivers have a lower ideal angle than midranges', V, both('Destroyer') < both('TeeBird') && both('TeeBird') < both('Buzzz'), ['Destroyer', 'TeeBird', 'Buzzz'].map((q) => `${q} ${n(both(q))}`).join(', '));
  const long = go({}, { length: 80 }), soft = go({}, { firm: 0.2 }), damp = go({}, { wet: 0.35 }), mud = go({}, { name: 'Mud', wet: 0.5 }), dirt = go({}, { name: 'Packed dirt' });
  add('Long grass and soft ground hold the disc', V + ', ' + D, long.total < ref.total * 0.85 && soft.total < ref.total * 0.85, `short and firm ${n(ref.total)} m, long ${n(long.total)}, soft ${n(soft.total)}`);
  add('Wet grass gives a lower skip', V, damp.high < ref.high, `${n(damp.high)} cm against ${n(ref.high)}`);
  add('Packed dirt is at least as good as short grass; mud is very poor', D, dirt.total >= ref.total && mud.total < ref.total * 0.4, `dirt ${n(dirt.total)} m, mud ${n(mud.total)}`);
  const early = go({ speed: 15, down: 8, hyzer: 16, nose: -4 }), late = go({ speed: 10, down: 22, hyzer: 32, nose: -4 });
  add('An early, fast, low landing goes long and flat; a late one skips short', V, early.total > late.total * 1.3 && early.high / early.total < 14, `${n(early.total)} m against ${n(late.total)}`);
  const steep = go({ hyzer: 68, down: 30, nose: -10 }); add('Above about 60 degrees of hyzer there is no useful forward skip', V, steep.fwd < 3, `${n(steep.fwd)} m forward`);
  const s1 = go({ ...fast, rpm: 600 }), s2 = go({ ...fast, rpm: 1400 }); add('More spin skips farther', V + ', ' + D, s2.total > s1.total, `${n(s2.total)} m at 1400 rpm, ${n(s1.total)} at 600`);
  const down = go(fast, { slopeZ: -0.25 }), flat = go(fast); add('On ground that falls away to the right it skips straight or right', V, down.left < flat.left, `${n(down.left)} m left against ${n(flat.left)} on the level`);
  const softP = go({}, {}, 'Destroyer', 'Soft'); add('Stiff premium plastic skips farther than soft plastic', V, ref.total > softP.total, `${n(ref.total)} m against ${n(softP.total)}`);
  return out;
}
/** Our flights beside the estimated charts: the same order, and close to one common arm-speed factor. */
export function flights() {
  const F = T.TARGETS.flights, own = { Destroyer: 12, TeeBird: 7, Buzzz: 5, Judge: 2, Warden: 2 }, rows = Object.keys(F).map((name) => { const d = K.makeDisc(name), e = K.carry(d, K.release(d, { speed: 18.4 + 1.08 * own[name], launch: 9 })); return { name, chart: F[name], ours: e.x * 3.281, left: -e.z * 3.281 }; }), k = rows.reduce((s, r) => s + r.ours / r.chart, 0) / rows.length;
  return { factor: k, rows: rows.map((r) => ({ ...r, off: r.ours / r.chart / k - 1, ok: Math.abs(r.ours / r.chart / k - 1) < 0.12 && r.left > 0 })) };
}
/** How far off a report is. 0 when every case hits its aim; ranges weigh more than aims. */
export function miss(rep) { const byId = Object.fromEntries(rep.cases.map((c) => [c.id, c])); let e = 0; for (const c of rep.cases) { const m = c.got, [lo, aim, hi] = c.total, w = hi - lo; e += ((m.total - aim) / w) ** 2 * 2; if (m.total < lo) e += ((lo - m.total) / w) ** 2 * 20 + 0.5; if (m.total > hi) e += ((m.total - hi) / w) ** 2 * 20 + 0.5; if (c.height) { const h = c.height[1] - c.height[0]; if (m.height > c.height[1]) e += ((m.height - c.height[1]) / h) ** 2 * 8 + 0.2; if (m.height < c.height[0]) e += ((c.height[0] - m.height) / h) ** 2 * 8 + 0.2; } if (c.flatter) { const x = m.height / (byId[c.flatter[0]].got.height * c.flatter[1]) - 1; if (x > 0) e += x * 6 + 0.3; } if (c.left !== undefined && m.left < c.left) e += (c.left - m.left) * 2 + 0.2; if (c.turn && !inside(m.turn, c.turn)) e += 0.4; if (c.big && m.high > c.big * 1.15) e += (m.high / c.big - 1.15) * 4; } return e; }

/** Reads or writes one tunable by its path, such as 'SURFACES.Short grass.mu'. */
export function knob(path, v) { const p = path.split('.'), last = p.pop(), o = p.reduce((q, k) => q[k], T); if (v !== undefined) o[last] = v; return o[last]; }
/**
 * Searches the knobs for the smallest miss, one at a time with shrinking steps. Deterministic. Changes the live
 * values and returns what it changed; put them back with `undo()` or copy them into tune.js.
 */
export async function fit({ targets = T.TARGETS, rounds = 5, spots = [0], dt = 1 / 10000, say = () => {}, pause } = {}) {
  const names = Object.keys(targets.knobs), first = Object.fromEntries(names.map((n) => [n, knob(n)])), step = Object.fromEntries(names.map((n) => [n, (targets.knobs[n][1] - targets.knobs[n][0]) * 0.22]));
  let best = miss(check(targets, spots, dt)); const start = best;
  for (let r = 0; r < rounds; r++) for (const n of names) { const [lo, hi] = targets.knobs[n], v0 = knob(n); let won = false; for (const dir of [1, -1]) { const v = Math.max(lo, Math.min(hi, v0 + dir * step[n])); if (v === v0) continue; knob(n, v); const e = miss(check(targets, spots, dt)); if (pause) await pause(); if (e < best - 1e-6) { best = e; won = true; break; } knob(n, v0); } if (!won) step[n] *= 0.5; say({ round: r + 1, rounds, knob: n, value: knob(n), miss: best }); }
  for (const n of names) knob(n, +knob(n).toPrecision(3));
  return { start, end: miss(check(targets, spots, dt)), changed: names.filter((n) => knob(n) !== first[n]).map((n) => ({ knob: n, from: first[n], to: knob(n) })), undo: () => names.forEach((n) => knob(n, first[n])) };
}
/**
 * Turns a measured throw into a target. When you have several throws on the same ground, pass all the lengths.
 * { name, surface, wet, firm, length, metres: [8.2, 9.5, 7.9], heightCm: [..], carry }
 */
export function measured({ metres, heightCm, ...c }) { const m = [...metres].sort((a, b) => a - b), pad = m.length < 3 ? 0.2 * mid(m) : 0; return { id: 'measured-' + (c.name || c.surface).toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: c.name || c.surface, ...c, total: [Math.max(0, m[0] - pad), mid(m), m[m.length - 1] + pad], ...(heightCm ? { height: [Math.min(...heightCm) * 0.8, Math.max(...heightCm) * 1.2] } : {}), basis: 'measured', source: `${m.length} measured throw${m.length > 1 ? 's' : ''}` }; }
/** The report as text, for the terminal and for pull requests. */
export function text(rep) { const f = (x, n = 1) => x.toFixed(n), L = rep.throws.map((t) => `launch ${t.launch} deg, ${f(t.speed * 3.6, 0)} km/h out of the hand, lands at ${f(t.landing.speed * 3.6, 0)} km/h, ${f(t.landing.down, 0)} deg down, ${f(t.landing.hyzer, 0)} deg hyzer, nose ${f(t.landing.nose, 0)}`); return [...L, '', ...rep.cases.map((c) => `${c.ok ? 'ok  ' : 'OFF '} ${c.name.padEnd(28)} ${f(c.got.total).padStart(5)} m (${f(c.got.low)} to ${f(c.got.high)})  want ${c.total[0]} to ${c.total[c.total.length - 1]}  high ${f(c.got.height, 0)} cm  left ${f(c.got.left)} m  turn ${f(c.got.turn, 0)} deg  ${f(c.got.time)} s  [${c.basis}] ${c.off.join(', ')}`)].join('\n'); }
