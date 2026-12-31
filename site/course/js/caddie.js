// The caddie: which disc, which grip and which shape of flight suits the next throw. No page in here, so the tests and the simulated players use it too.
import { fly } from './physics.js';
import { along, foot, gate, ground, pointAt, toGate } from './course.js';
import { BASKET, params, remaining, ruling, THROW, Throw } from './sim.js';
const RAD = Math.PI / 180, TRY = 24; // metres from the basket. Closer it tries the chains: at 15 m that saves simulated players half a throw, from 30 m on nothing

/** Throws it takes from here on. Fitted to simulated players with human timing who follow the caddie, 7 to 60 m from the basket; beyond that it goes on in a straight line. */
export const toGo = (m) => (m < 0.1 ? 0 : 1 + 1.05 / (1 + Math.exp((15 - m) / 3.2)) + Math.max(0, m - 44) / 60);
/** What a throw leaves to play, in throws. Leaves let it through or catch it, by their own odds. Caught, it is taken to drop a little past the spot where that is most likely, on whichever side of a mando that is. */
function* worth(o, hole, tee) {
  const th = new Throw({ ...o, seed: 1, quiet: true }), seen = []; th.R = () => 0.5; for (let n = 0; th.step(); n++) { if (n % 12 === 0) seen.push([th.clear, th.s[0], th.s[2], th.missedMando, th.lastIn]); if (n % 150 === 149) yield null; } // one flight through the woods takes a phone 10 to 30 ms
  const c = th.clear, left = (t) => { const r = ruling(t, hole, tee); return r.kind === 'holed' ? 0 : r.penalty + toGo(remaining(hole, tee, ...r.lie)); }; if (c > 0.98) return left(th);
  const k = seen.findIndex((v) => v[0] <= (1 + c) / 2), [, x, z, missedMando, lastIn] = seen[Math.min(seen.length - 1, (k < 0 ? seen.length : k) + 3)]; return c * left(th) + (1 - c) * left({ s: [x, 0, z], start: th.start, holed: false, missedMando, lastIn });
}
/** Angle and height, both in degrees. The last backhand stays under the branches. */
const SHAPES = { back: [[0, 7], [10, 9], [-10, 9], [22, 10], [-20, 11], [35, 12], [0, 12], [0, 2]], fore: [[0, 7], [12, 9], [28, 11], [-12, 9]], putt: [[0, 9], [0, 14], [10, 10]] }, POWERS = [0.3, 0.45, 0.6, 0.8, 1];

/**
 * Works out a throw, a bit at a time, so a page can spread it over many frames: every yield is at most one flight. who: { arm, left, wet }, bag: [{ disc, g, slick }] as inHand gives them, wind without gusts.
 * It yields the best throw so far, or null, so it can be stopped at any time. Returns { i, type, yaw, hyzer, lift, power, cost }: the disc's place in the bag, angles in degrees except yaw, and how many throws it expects to need.
 */
export function* caddie({ who, bag, lie, hole, tee, wind, rho, wx }) {
  const B = hole.basket, line = hole.route[tee], D = Math.hypot(B[0] - lie[0], B[1] - lie[1]), to = Math.atan2(B[1] - lie[1], B[0] - lie[0]), a = along(line, lie), from = remaining(hole, tee, ...lie), W = [0, 0, 0], found = [];
  const make = (p) => ({ ...params(who, { ...p, disc: bag[p.i], launch: p.lift, nose: p.nose || 0 }, lie), hole, wind, rho, wx }), cost = (p) => worth(make(p), hole, tee), near = (q) => Math.atan2(Math.sin(q), Math.cos(q)), here = (x, y, z, t, w) => wind(lie[0] + x, y + ground(...lie), lie[1] + z, t, w);
  /** Flat, open ground: how far it flies in this wind and how much to a side, as [metres, angle, power], and then how high it passes the basket, -9 when it lands before it, and how much to a side there. */
  const open = (i, type, hyzer, lift, power) => {
    const o = params(who, { type, disc: bag[i], yaw: to, hyzer, launch: lift, nose: 0, power }, lie), { path } = fly(o.disc, { ...o, x: 0, z: 0, y: THROW[type].y, wind: wind && here, rho, dt: 1 / 30 }), side = (q) => near(Math.atan2(q[2], q[0]) - to), at = path.findIndex((q) => Math.hypot(q[0], q[2]) >= D), e = path.at(-1); if (at < 1) return [Math.hypot(e[0], e[2]), side(e), power, -9, 0];
    const p = path[at - 1], q = path[at], r = Math.hypot(p[0], p[2]), u = (D - r) / (Math.hypot(q[0], q[2]) - r), m = p.map((v, k) => v + (q[k] - v) * u); return [Math.hypot(e[0], e[2]), side(e), power, m[1], side(m)];
  };
  // A full bag is too much to try out in time. The ones that just get there are the easiest to place, and one that holds left and one that turns right are for the bends.
  let hand = bag.map((_, i) => i); if (bag.length > 5) {
    const far = []; for (const i of hand) { far.push([i, ...open(i, 'back', 0, 9, 1)]); yield null; } const top = Math.max(...far.map((f) => f[1])), want = Math.min(D * 1.08, top * 0.97), off = (f) => (f[1] < want ? 3 * (want - f[1]) : f[1] - want), L = [...far].sort((p, q) => off(p) - off(q)), rest = L.slice(3, 9).sort((p, q) => p[2] - q[2]); hand = [...L.slice(0, 3), rest[0], rest.at(-1)].map((f) => f[0]);
  }
  // Near the basket it aims at the middle of the chains, not at the ground below them.
  const chains = foot(hole) + (BASKET.rim + BASKET.chainTop) / 2 - ground(...lie), rise = D > TRY ? 0 : Math.round(Math.atan2(chains - 1.2, D) / RAD); // up a hill it throws as much higher as the hill is steep
  // Every shape at rising power. From that follow power and direction to any spot.
  const flown = []; for (const type of D < 9 ? ['putt'] : D <= TRY ? ['putt', 'back', 'fore'] : ['back', 'fore']) for (const i of hand) for (const [hyzer, flat] of SHAPES[type]) { const lift = flat + rise; if (flat < 5 && D > 60) continue; const ends = []; for (const power of POWERS) { ends.push(open(i, type, hyzer, lift, power)); yield null; if (ends.at(-1)[0] > D * 1.05 && (D > TRY || ends.at(-1)[3] > chains)) break; } flown.push({ i, type, hyzer, lift, ends }); }
  const reachFor = ({ ends, ...p }, at) => { const d = Math.hypot(at[0] - lie[0], at[1] - lie[1]), k = ends.findIndex((e) => e[0] >= d); if (k < 0 || d < 7 && at !== B) return; const e = ends[k], b = ends[k - 1] || [0, e[1], 0], u = (d - b[0]) / (e[0] - b[0]); found.push({ ...p, power: b[2] + (e[2] - b[2]) * u, yaw: Math.atan2(at[1] - lie[1], at[0] - lie[0]) - (b[1] + (e[1] - b[1]) * u), rough: 0 }); };
  for (const f of flown) {
    const { ends, ...p } = f, full = ends.at(-1), k = D > TRY ? -1 : ends.findIndex((e) => e[3] >= chains);
    if (k >= 0) { let low = ends[k - 1] || [0, 0, 0.15, -9, 0], b = ends[k]; for (let n = 0; n < 4 && b[3] - chains > 0.05; n++) { const m = open(p.i, p.type, p.hyzer, p.lift, low[2] + (b[2] - low[2]) * (low[3] > -9 ? (chains + 0.02 - low[3]) / (b[3] - low[3]) : 0.5)); yield null; if (m[3] >= chains - 0.03) b = m; else low = m; } found.push({ ...p, power: b[2], yaw: to - b[4], rough: 0 }); }
    else if (full[0] >= D) reachFor(f, B); else for (const s of [1, 0.8]) { const at = pointAt(line, a.s + full[0] * s); found.push({ ...p, power: Math.min(1, s + 0.05), yaw: Math.atan2(at[1] - lie[1], at[0] - lie[0]) - full[1], rough: D - full[0] }); }
  }
  // Then between the trees: only the discs that get there, the rest cannot win.
  let best = null; const reach = Math.min(...found.map((p) => p.rough)), tried = []; for (const p of found.filter((p) => p.rough < reach + 12)) { p.cost = yield* cost(p); tried.push(p); if (!best || p.cost < best.cost) best = p; yield best; }
  // Nothing gets through? Then a short one to a better place on the fairway.
  if (D > 24 && best.cost > toGo(from) - 0.6) { found.length = 0; const g = toGate(hole, lie), via = g ? [3, 9, 16].map((s) => [0, 1].map((k) => gate.p[k] + (gate.p[k] - lie[k]) / g.d * s)) : []; for (const at of [...[3, 15, 28, 42].map((s) => pointAt(line, a.s + s)), ...via]) for (const f of flown) if (Math.abs(f.hyzer) < 13) reachFor(f, at); for (const p of found) { p.cost = yield* cost(p); tried.push(p); if (p.cost < best.cost) best = p; yield best; } }
  // A gap that only a perfect throw finds is no advice: the best few are thrown a little wrong as well.
  tried.sort((x, y) => x.cost - y.cost); best = null; for (const p of tried.slice(0, 7)) { let sum = p.cost * 2; for (const [y, w, h] of [[1.6, 0, 0], [-1.6, 0, 0], [0, 0.05, 3], [0, -0.05, -3]]) { sum += yield* cost({ ...p, yaw: p.yaw + y * RAD, power: Math.min(1, p.power + w), hyzer: p.hyzer + h }); yield best || p; } p.cost = sum / 6; if (!best || p.cost < best.cost) best = p; }
  if (best) for (const [y, w, h, l] of [[1.5, 0, 0, 0], [-1.5, 0, 0, 0], [0, 0.04, 0, 0], [0, -0.04, 0, 0], [0, 0, 4, 0], [0, 0, -4, 0], [0, 0, 0, 2], [0, 0, 0, -2]]) { const p = { ...best, yaw: best.yaw + y * RAD, power: Math.min(1, best.power + w), hyzer: best.hyzer + h, lift: best.lift + l }; let sum = (yield* cost(p)) * 2; for (const e of [1.6, -1.6]) { sum += yield* cost({ ...p, yaw: p.yaw + e * RAD }); yield best; } for (const e of [0.05, -0.05]) { sum += yield* cost({ ...p, power: Math.min(1, p.power + e), hyzer: p.hyzer + e * 60 }); yield best; } p.cost = sum / 6; if (p.cost < best.cost - 0.004) best = p; }
  return best;
}
