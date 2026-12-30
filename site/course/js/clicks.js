// Throwing. You aim by looking: the first click or touch takes direction and height from there. Then either two gauges run, each
// stopped by a click (Shot), or you pull the disc back and let go in time (Pull). No page and no drawing in here, so the tests can play it.
import { Throw, ruling, remaining, THROW } from './sim.js';
import { bands } from './progress.js';

export const STEPS = ['hyzer', 'power'], STOPS = 33;
const deg = (v, a, b, zero) => (Math.round(v) ? `${Math.abs(Math.round(v))}° ${v > 0 ? a : b}` : zero);
/** lo is the left end of the bar, hi the right end, time the seconds from one to the other. side: 1 when the disc fades left, -1 when it fades right. */
export function gauges(type, side) {
  const putt = type === 'putt', a = putt ? 25 : 40;
  return {
    // The left end tips the disc's left edge down, as you see it in your hand. That is hyzer or anhyzer depending on the throw.
    hyzer: { name: 'Disc angle', ends: side > 0 ? ['Hyzer', 'Anhyzer'] : ['Anhyzer', 'Hyzer'], lo: a * side, hi: -a * side, time: 1.7, text: (v) => deg(v, 'hyzer', 'anhyzer', 'Flat') },
    power: { name: 'Power', ends: ['Soft', 'Too hard'], lo: 0.15, hi: 1.1, time: 1.6, text: (v) => `${Math.round(v * 100)}%` },
  };
}
/** Past full power the arm outruns the grip: nose up, flutter, and a late release. The sizes are estimates. */
export function strain(power, side) { const x = Math.max(0, power - 1) / 0.1; return { nose: 3.5 * x, wobble: 0.4 * x, late: 3 * x * side }; }

/** A throw where luck is always average: leaves let it through, bounces are middling. touch is the point where it first hits something, leaf the point from where leaves have more likely than not caught it. */
export function preview(o, tee) {
  const th = new Throw({ ...o, seed: 1 }), path = [[o.x, o.y, o.z]]; th.R = () => 0.5; let touch = 0, leaf = 0, n = 0;
  while (th.step()) { const hit = !touch && th.events.length, brush = !leaf && !touch && th.clear < 0.5; if (hit || brush || ++n % 5 === 0) path.push([th.s[0], th.s[1], th.s[2]]); if (hit) touch = path.length - 1; if (brush) leaf = path.length - 1; }
  path.push([th.s[0], th.s[1], th.s[2]]); const r = ruling(th, o.hole, tee), B = o.hole.basket;
  const left = th.holed ? 0 : Math.hypot(r.lie[0] - B[0], r.lie[1] - B[1]);
  const from = remaining(o.hole, tee, o.x, o.z), cost = th.holed ? 0 : remaining(o.hole, tee, ...r.lie) + 3 + r.penalty * 20; // 3: another throw is needed, however short
  return { path, touch: touch || path.length - 1, leaf, hit: th.events[0]?.type || '', holed: th.holed, left, cost: cost * th.clear + (0.6 * from + 3) * (1 - th.clear) }; // caught by leaves it drops somewhere on the way
}
/** The stretch of a gauge that ends closest to the basket, as two shares of the bar. cost: what each of the evenly spaced stops leaves to play. Each stop counts with its neighbours, so a gap you can hit beats a lucky one between two trunks. */
export function zone(cost, reach) {
  const n = cost.length - 1, near = cost.map((_, i) => { const w = cost.slice(Math.max(0, i - 2), i + 3); return w.reduce((a, v) => a + v, 0) / w.length; });
  const b = near.indexOf(Math.min(...near)), ok = near[b] + Math.max(0.3, reach * 0.04); let i = b, j = b;
  while (i > 0 && near[i - 1] <= ok) i--; while (j < n && near[j + 1] <= ok) j++;
  return [Math.max(0, (i - 1.5) / n), Math.min(1, (j + 1.5) / n)];
}

/** What shows before the first click: the line a throw would take from where you look, at the power that leaves the least to play. */
export class Aim {
  constructor(type, tee) { this.p = gauges(type, 1).power; this.tee = tee; this.power = 0.7; this.key = ''; this.cost = []; this.todo = this.n = 0; this.line = null; this.old = true; }
  /** One frame. make and v as for Shot, key anything that changes when they do, known the best power where somebody has worked it out already. A frame flies one throw, never two, which a slow phone cannot do in time: the line you see, or a try at the best power as if no tree stood in the way. */
  move(make, v, key, known) {
    if (key !== this.key) { this.key = key; this.todo = known ? 0 : 36; this.power = known || this.power; this.cost = []; this.old = true; } else this.n = 0; const at = (k) => this.p.lo + (1 - this.p.lo) * k / 17, none = strain(0, 1);
    if (this.old && this.n++ % 3 < 2) { this.line = preview(make({ ...v, power: this.power }, none), this.tee); this.old = false; return; } if (this.todo-- <= 0) return;
    this.cost.push(preview({ ...make({ ...v, power: at(this.cost.length) }, none), open: true }, this.tee).cost); if (this.cost.length === 18) { this.power = at(this.cost.indexOf(Math.min(...this.cost))); this.cost = []; this.old = true; }
  }
}

export class Shot {
  /** make(values, slip) returns the Throw options for those gauge values and what overthrowing adds to them. lift and power come from the aim. */
  constructor({ make, type, left, tee, reach, lift, power, hyzer = 0, pace = 1 }) {
    this.make = make; this.tee = tee; this.reach = reach; this.pace = pace; this.side = THROW[type].spin * (left ? -1 : 1); this.g = gauges(type, this.side);
    this.v = { lift, hyzer, power }; this.good = {}; this.i = 0;
    this.start();
  }
  get slip() { return strain(this.v.power, this.side); }
  throwOf(v) { return this.make(v, strain(v.power, this.side)); }
  get key() { return STEPS[this.i]; }
  start() { this.t = 0; this.cost = []; this.zone = null; this.move(0); }
  at(u) { const g = this.g[this.key]; return g.lo + (g.hi - g.lo) * u; }
  move(dt) {
    this.t += dt * this.pace / this.g[this.key].time; const x = this.t % 2; this.u = x < 1 ? x : 2 - x; this.v[this.key] = this.at(this.u); this.line = preview(this.throwOf(this.v), this.tee);
    // The zone is worked out a few throws a frame, so starting a gauge never stalls the picture.
    for (let k = 0; k < 3 && !this.zone; k++) { this.cost.push(preview(this.throwOf({ ...this.v, [this.key]: this.at(this.cost.length / (STOPS - 1)) }), this.tee).cost); if (this.cost.length === STOPS) this.zone = zone(this.cost, this.reach); }
  }
  get onZone() { return !!this.zone && this.u >= this.zone[0] && this.u <= this.zone[1]; }
  /** Stops the gauge at what was last on screen. True when that was the last one. */
  click() { this.good[this.key] = this.onZone; if (this.i === STEPS.length - 1) return true; this.i++; this.start(); return false; }
  /** One gauge back. False when there is none, which means the throw is called off. */
  back() { if (!this.i) return false; this.i--; delete this.good[this.key]; this.start(); return true; }
}

/**
 * One thumb: pull the disc back for power, sideways for its angle, and let go while the marker swings through the middle.
 * Where the marker is when you let go is where the disc leaves: left of the middle starts it left, right starts it right.
 */
export class Pull {
  /** make, type, left, tee, reach and lift as for Shot. power: the best one, shown as advice. hyzer: the angle of a straight pull. skill: steps in the skill this throw needs. slip: 0 a dry disc, 1 a soaked one. */
  constructor({ make, type, left, tee, reach, lift, power, hyzer = 0, skill = 0, slip = 0, pace = 1 }) {
    this.make = make; this.tee = tee; this.reach = reach; this.pace = pace; this.side = THROW[type].spin * (left ? -1 : 1); this.max = type === 'putt' ? 25 : 40; this.best = power;
    this.lean = hyzer; this.v = { lift, hyzer, power: Pull.LO }; this.bands = bands(skill, slip); this.on = false; this.turn = 0; this.e = -1; this.line = null; this.fresh = true;
  }
  static LO = 0.15; static HI = 1.1; static SURE = 0.04; // a little room at full power, so a thumb can stop there
  /** How far down a pull is for a power, as a share of the full pull. */
  static depth = (power) => (power + (power > 1 ? Pull.SURE : 0) - Pull.LO) / (Pull.HI + Pull.SURE - Pull.LO);
  /** x to the right and y down, as shares of the full pull. Under a tenth it is no throw yet, so sliding back calls it off. */
  drag(x, y) {
    y = Math.min(1, Math.max(0, y)); const a = Math.max(0, Math.min(1, Math.abs(x)) - 0.14) / 0.86; this.on = y > 0.1; // the first bit sideways is only a thumb that does not pull straight
    const w = Pull.LO + y * (Pull.HI + Pull.SURE - Pull.LO); this.v.power = w > 1 ? Math.max(1, w - Pull.SURE) : w; this.v.hyzer = Math.max(-this.max, Math.min(this.max, this.lean - Math.sign(x) * a * this.max * this.side)) || 0; this.fresh = true;
  }
  move(dt) {
    if (!this.on) { this.turn = 0; this.e = -1; this.line = null; return; }
    this.turn += dt * this.pace * 2 * Math.PI / (3 - 0.9 * this.v.power); this.e = -Math.cos(this.turn); // the harder the throw, the faster it swings
    if (this.fresh) { this.line = preview(this.make(this.v, strain(this.v.power, this.side)), this.tee); this.fresh = false; }
  }
  get onZone() { return !!this.line && (this.line.holed || this.line.left < Math.max(3, this.reach * 0.08)); }
  /** Lets go. null when it was no throw, else the grade, the values and what a poor release adds to them. */
  release() {
    if (!this.on) return null; const { good, great } = this.bands, a = Math.abs(this.e), s = Math.sign(this.e), hard = this.v.power > 1, slip = strain(this.v.power, this.side), x = Math.max(0, a - great) / (1 - great);
    slip.late += a <= good ? 0 : s * (a <= great ? 1.5 * (a - good) / (great - good) : 1.5 + 8 * x); slip.wobble += 0.25 * x; slip.nose += 2 * x; // sizes are estimates
    return { v: this.v, slip, grade: hard ? 'Too hard' : a <= good ? 'Perfect' : a <= great ? 'Great' : s * this.side > 0 ? 'Late' : 'Early' };
  }
}
