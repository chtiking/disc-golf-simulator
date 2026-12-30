// The camera that flies with the disc. It leaves the thrower's eyes, trails the disc, and swings beside the basket when the throw is about to reach it.
import { Throw } from './sim.js';
import * as C from './course.js';
import * as M from './mathx.js';

const CHAINS = 1.05; // metres above the foot of the basket
/** A throw is settled when it leaves the hand, so the camera may know ahead: when it is caught, or passes close. null when there is nothing worth slowing down for. o: the options of the real throw. */
export function foresee(o) {
  const B = o.hole.basket, by = C.foot(o.hole) + CHAINS, th = new Throw({ ...o, quiet: true }); if (Math.hypot(o.x - B[0], o.z - B[1]) < 8) return null; // a short putt is over before it starts
  let near = 9, at = 0; while (th.step()) { const d = Math.hypot(th.s[0] - B[0], th.s[1] - by, th.s[2] - B[1]); if (d < near && th.mode === 'air') { near = d; at = th.t; } if (th.holed) return { at: th.t, in: true }; } return near < 1.3 ? { at, in: false } : null;
}
/** How fast time runs, t seconds into a throw. */
export const pace = (fate, t) => (!fate || t < fate.at - 0.42 || t > fate.at + (fate.in ? 0.3 : 0.25) ? 1 : 0.24);

export class Chase {
  constructor(eye, fwd, fate) { this.cam = [...eye]; this.at = eye.map((v, i) => v + fwd[i] * 9); this.dir = M.norm([fwd[0], 0, fwd[2]]); this.fate = fate; this.t = 0; this.free = true; this.side = 0; }
  /** dt is real time, so the camera keeps gliding while the throw is slowed down. down: metres to look below the disc, to make room for a panel. */
  move(dt, th, down = 0) {
    this.t += dt; const s = th.s, v = Math.hypot(s[3], s[5]), B = th.o.hole.basket, by = C.foot(th.o.hole), k = (r) => 1 - Math.exp(-dt * r); if (th.events.some((e) => e.type === 'trunk')) this.free = false;
    if (this.free && th.mode === 'air' && v > 5) this.dir = M.norm(this.dir.map((d, i) => d + ((i === 1 ? 0 : s[3 + i] / v) - d) * k(3)));
    const d = this.dir, end = this.fate && th.t > this.fate.at - 0.5 && (this.fate.in || th.t < this.fate.at + 0.5); let want, look;
    if (end) { // beside the basket, on the side with more room
      if (!this.side) { const room = (q) => Math.min(9, ...C.treesNear(B[0] - d[2] * q * 2.3, B[1] + d[0] * q * 2.3).map((t) => Math.hypot(t.x - B[0] + d[2] * q * 2.3, t.z - B[1] - d[0] * q * 2.3) - t.tr)); this.side = room(1) >= room(-1) ? 1 : -1; }
      want = [B[0] - d[2] * this.side * 2.1 - d[0] * 1.9, by + 1.6, B[1] + d[0] * this.side * 2.1 - d[2] * 1.9]; look = [B[0], by + CHAINS - 0.05 - down, B[1]];
    } else { const back = th.mode === 'air' ? 2.15 : 2.4, up = 1.9, on = th.mode === 'air' ? 3.2 : 0.3; want = [s[0] - d[0] * back, Math.max(s[1] + up, C.ground(s[0], s[2]) + 0.8), s[2] - d[2] * back]; look = [s[0] + d[0] * on, s[1] + (th.mode === 'air' ? 0.25 : 0) - down, s[2] + d[2] * on]; }
    const r = end ? 5 : M.mix(3, 12, Math.min(1, this.t / 0.9)); for (let i = 0; i < 3; i++) { this.cam[i] += (want[i] - this.cam[i]) * k(r); this.at[i] += (look[i] - this.at[i]) * k(end ? 7 : 11); }
    for (const t of C.treesNear(this.cam[0], this.cam[2])) { const x = this.cam[0] - t.x, z = this.cam[2] - t.z, q = Math.hypot(x, z) || 1, n = t.tr + 0.4; if (q < n && t.kind !== 'bush') { this.cam[0] = t.x + x / q * n; this.cam[2] = t.z + z / q * n; } }
    this.cam[1] = Math.max(this.cam[1], C.ground(this.cam[0], this.cam[2]) + 0.45); const fwd = M.norm(M.sub(this.at, this.cam)), right = M.norm(M.cross(fwd, [0, 1, 0])); return { cam: [...this.cam], fwd, right, up: M.cross(right, fwd), wide: Math.min(1, v / 25) };
  }
}
