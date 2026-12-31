// The camera that flies with the disc. It leaves the thrower's eyes and trails the disc. When the throw is about to reach the basket time slows down and the camera closes in behind it: the ride. For a special hole-out time then nearly stands still and the camera turns around the basket: the chain shot.
// Every length and time in here is an estimate, set by eye on strips of pictures.
import { Throw } from './sim.js';
import * as C from './course.js';
import * as M from './mathx.js';

const CHAINS = 1.05, ease = C.smooth; // metres above the foot of the basket
/** Seconds of flight before the chains in which the camera closes in. */
export const RIDE = 0.55;
/** A throw is settled when it leaves the hand, so the camera may know ahead when it meets the chains or passes close, where (p), how fast (v), how free of leaves the way was and how near a trunk stood. null when there is nothing worth slowing down for. o: the options of the real throw. */
export function foresee(o) {
  const B = o.hole.basket, by = C.foot(o.hole) + CHAINS, th = new Throw({ ...o, quiet: true }), s = th.s; if (Math.hypot(o.x - B[0], o.z - B[1]) < 8) return null; // a short putt is over before it starts
  let near = 9, gap = 9, met = false, hit; for (let on = true, v; on && !th.holed;) {
    v = [s[3], s[4], s[5]]; on = th.step(); if (th.mode !== 'air' && !th.holed) continue; const d = Math.hypot(s[0] - B[0], s[1] - by, s[2] - B[1]), touch = th.holed || (d < 1.1 && Math.hypot(s[3] - v[0], s[4] - v[1], s[5] - v[2]) > 0.7); // the first time it meets chains, band or tray, whatever comes of it
    if (!met && (d < near || touch)) { near = Math.min(near, d); met = touch; hit = { at: th.t, p: [s[0], s[1], s[2]], v }; }
    if (!met) for (const t of C.treesNear(s[0], s[2])) { const h = s[1] - t.y; if (t.kind !== 'bush' && h < t.h * 0.8) gap = Math.min(gap, Math.hypot(s[0] - t.x - t.lx * h, s[2] - t.z - t.lz * h) - t.tr); }
  }
  return th.holed || near < 1.3 ? { ...hit, in: th.holed, clear: th.clear, gap, since: 0, cut: false, shot: false } : null; // since: real seconds since then. cut: no slow time, the player has seen enough. shot: it gets the chain shot
}
/** Whether a hole-out is special: 1 and more gets the chain shot. from: metres, n: throws on the hole, clear and gap: from foresee, holes: how many were finished since the last one. */
export const special = ({ from, n, par, clear, gap, holes }) => (n === 1 || from >= 20 ? 1 : 0) + from / 25 + 0.07 * Math.min(10, holes) + (par - n > 1 ? 0.3 : 0) + 0.4 * (1 - clear) + 0.2 * ease(0.8, 0.2, gap);

/** How fast time runs, t seconds into a throw. dt: real seconds since it was last asked. quick: the player hurries the flight along. */
export function pace(f, t, dt = 0, quick = false) {
  const fast = quick ? 4 : 1, x = t - f?.at; if (x >= 0) f.since += dt; if (!f || f.cut) return fast; const low = f.in ? 0.16 : 0.4, q = f.since; if (x < 0) return M.mix(M.mix(fast, 1, ease(-1.4, -RIDE, x)), low, ease(-RIDE, -0.12, x));
  return f.shot ? M.mix(M.mix(low, 0.02, ease(0, 0.3, q)), 1, ease(1.9, 2.7, q)) : M.mix(low, f.in ? 1 : fast, ease(0.1, 0.8, q));
}
/** How far the disc has pushed the links in, x and z in metres. They let go as it drops or flies on. p: where it met them, s: where it is. */
export function dent(p, s) { const x = s[0] - p[0], z = s[2] - p[2], l = Math.hypot(x, z), k = (1 - ease(0.05, 0.3, p[1] - s[1])) * (1 - ease(0.3, 0.5, l)); return [x * k, z * k]; }
/** How far the gold has run through the links, in metres from where the disc met them. */
export const gold = (f) => (f?.shot && f.since ? 0.12 + 0.5 * f.since + 3 * ease(1.9, 3, f.since) : 0);

export class Chase {
  constructor(eye, fwd, fate) { this.cam = [...eye]; this.at = eye.map((v, i) => v + fwd[i] * 9); this.dir = M.norm([fwd[0], 0, fwd[2]]); this.fate = fate; this.t = 0; this.free = true; this.air = 1; this.wide = 0; this.ride = 0; this.turn = 0; this.duck = 0; }
  /** Where the ride ends: behind the disc as it meets the chains, a = its heading, r and up = how far from the disc. Then, seen from the pole, the angle b and the distance R, and on which side there is more room to turn. */
  plan(f, B, by) {
    const a0 = Math.atan2(this.dir[2], this.dir[0]), d = Math.atan2(f.v[2], f.v[0]) - a0, a = a0 + M.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -1, 1), tilt = M.clamp(Math.atan2(-f.v[1], Math.hypot(f.v[0], f.v[2])) + 0.26, 0.2, 0.85), r = 1.55 * Math.cos(tilt), up = 1.55 * Math.sin(tilt), x = f.p[0] - Math.cos(a) * r - B[0], z = f.p[2] - Math.sin(a) * r - B[1], b = Math.atan2(z, x), R = Math.hypot(x, z);
    const room = (q) => { let v = 0; for (let i = 0; i <= 8; i++) { const w = b + q * i * 0.24, c = [B[0] + Math.cos(w) * R, by + CHAINS + 0.3, B[1] + Math.sin(w) * R]; v += veil(c, [B[0], by + CHAINS, B[1]]); } return v; }; return { a, r, up, b, R, y: f.p[1] + up - by, side: room(1) <= room(-1) ? 1 : -1 };
  }
  /** dt is real time, so the camera keeps gliding while the throw is slowed down. down: metres to look below the disc, to make room for a panel. s and t: the disc and the clock between two steps of the physics. */
  move(dt, th, down = 0, s = th.s, t = th.t) {
    this.t += dt; const f = this.fate, v = Math.hypot(s[3], s[5]), hole = th.o.hole, B = hole.basket, by = C.foot(hole), k = (r) => 1 - Math.exp(-dt * r), x = f ? t - f.at : -9; if (th.events.some((e) => e.type === 'trunk')) this.free = false;
    if (this.free && th.mode === 'air' && v > 5) this.dir = M.norm(this.dir.map((d, i) => d + ((i === 1 ? 0 : s[3 + i] / v) - d) * k(3)));
    const c = f ? ease(-RIDE, -0.06, x) : 0, u = this.ride = c && c * (f.in ? 1 : 0.5 * (1 - ease(0.1, 0.9, f.since))), g = this.air += ((th.mode === 'air' ? 1 : 0) - this.air) * k(8), d = this.dir; if (u && !this.to) this.to = this.plan(f, B, by); const q = this.to;
    const a0 = Math.atan2(d[2], d[0]), a = u ? a0 + Math.atan2(Math.sin(q.a - a0), Math.cos(q.a - a0)) * (f.in ? u : 2 * u) : a0, far = 2.4 - 0.25 * g; let back = u ? M.mix(far, q.r, u) : far, up = u && f.in ? M.mix(1.9, q.up, u) : 1.9; // past the basket the camera stays above it
    if (x > -0.9 && x < 0) { const see = (h) => veil([s[0] - Math.cos(a) * back, s[1] + h, s[2] - Math.sin(a) * back], s), l = see(up); this.duck += ((l > 0.3 && see(0.4) < l ? 1 : 0) - this.duck) * k(6); const w = this.duck * (1 - c); up = M.mix(up, 0.4, w); back = M.mix(back, 1.1, w); } // below the branches when they hang between camera and disc
    let want = [s[0] - Math.cos(a) * back, Math.max(s[1] + up, C.ground(s[0], s[2]) + 0.8), s[2] - Math.sin(a) * back]; const on = 0.3 + 2.9 * g, look = [s[0] + d[0] * on, s[1] + 0.25 * g, s[2] + d[2] * on];
    if (u) { const goal = [B[0], by + CHAINS - 0.05, B[1]]; for (let i = 0; i < 3; i++) look[i] = M.mix(look[i], M.mix(s[i], goal[i], 0.55), u); const to = (p) => Math.atan2(p[2] - this.cam[2], p[0] - this.cam[0]), e = to(s) - to(look), off = Math.atan2(Math.sin(e), Math.cos(e)), w = off - M.clamp(off, -0.2, 0.2); if (w) { const X = look[0] - this.cam[0], Z = look[2] - this.cam[2]; look[0] = this.cam[0] + X * Math.cos(w) - Z * Math.sin(w); look[2] = this.cam[2] + Z * Math.cos(w) + X * Math.sin(w); } } // a phone held upright shows 19 degrees to each side: the disc stays within 12
    if (f?.in && x >= 0) { const n = f.since, z = f.shot; if (!f.cut) this.turn = q.side * (z ? 1.9 * ease(0.05, 2.6, n) : 0.35 * ease(0, 1.8, n)); const w = q.b + this.turn, R = z ? M.mix(q.R, 1.4, ease(0, 1.2, n)) + 0.2 * ease(1.9, 3, n) : q.R - 0.15 * ease(0, 1.8, n); want = [B[0] + Math.cos(w) * R, by + (z ? M.mix(q.y, 1.2, ease(0, 1.2, n)) + 0.3 * ease(1.9, 3, n) : q.y - 0.1 * ease(0, 1.8, n)), B[1] + Math.sin(w) * R]; }
    around(want, 0.4, 1); look[1] -= down; const r = M.mix(3, 12, Math.min(1, this.t / 0.9)); const was = [...this.cam]; for (let i = 0; i < 3; i++) { this.cam[i] += (want[i] - this.cam[i]) * k(r); this.at[i] += (look[i] - this.at[i]) * k(11); } this.wide += (Math.min(1, v / 25) * (1 - u) - this.wide) * k(5);
    if (dt) { around(this.cam, 0.12, 0.3); const go = M.sub(this.cam, was).map((q) => q / dt), push = M.sub(go, this.v || go), most = 240 * dt / M.len(push); this.v = most < 1 ? this.v.map((q, i) => q + push[i] * most) : go; // a trunk pushes it aside, but only so hard, or the picture jerks
    this.cam = was.map((q, i) => q + this.v[i] * dt); around(this.cam, 0.02, 0); }
    this.cam[1] = Math.max(this.cam[1], C.ground(this.cam[0], this.cam[2]) + 0.45); const fwd = M.norm(M.sub(this.at, this.cam)), right = M.norm(M.cross(fwd, [0, 1, 0])); return { cam: [...this.cam], fwd, right, up: M.cross(right, fwd), wide: this.wide };
  }
}
/** Moves a point out of the trunks next to it, by at least clear metres. wide: from how much farther out it already begins to give way, so that a camera swings around a trunk and does not bump into it. */
function around(p, clear, wide) { for (const t of C.treesNear(p[0], p[2])) { if (t.kind === 'bush') continue; const h = p[1] - t.y, x = p[0] - t.x - t.lx * h, z = p[2] - t.z - t.lz * h, d = Math.hypot(x, z) || 1, lo = t.tr + clear, out = lo + wide, k = (lo + d * wide / out) / d; if (d < out) { p[0] += x * (k - 1); p[2] += z * (k - 1); } } }
/** What stands between two points: metres of leaves, and a trunk counts like five. */
export function veil(a, b) {
  let v = 0; const n = Math.ceil(M.len(M.sub(b, a)) / 0.2); for (let i = 0; i <= n; i++) { const [x, y, z] = [0, 1, 2].map((k) => M.mix(a[k], b[k], i / n)); for (const t of C.treesNear(x, z)) { const h = y - t.y, d = Math.hypot(x - t.x - t.lx * h, z - t.z - t.lz * h), mid = (t.base + t.h) / 2; if (h < t.h && d < t.tr + (i ? 0.03 : 0.3)) v += 5; else if ((d / t.r) ** 2 + ((h - mid) / (t.h - mid)) ** 2 < 1) v += 0.2; } } return v;
}
