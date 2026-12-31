// One throw from release to rest: air, trees, chains, ground, water. Shared by the game, the
// aiming preview, the caddie and the tests.
import { step, body, release, DT, G } from './physics.js';
import { mandos, gate, smooth, toGate, foot, front, PLINTH, ground, groundNormal, shelter, treesNear, surface, outOfBounds, along, pointAt, bars, water, rng } from './course.js';

export const BASKET = { tray: 0.6, rim: 0.82, chainTop: 1.32, top: 1.44, r: 0.33, chainR: 0.29, pole: 0.035, ends: 0.7, gather: 0.085 };
/** How far from the pole a chain hangs at a height. It is slack: it drops first and turns in late. The slack, and how much a loose chain catches, are estimates. */
export const drape = (y, r0 = 0.283, r1 = BASKET.gather) => { const top = BASKET.chainTop + 0.03, u = Math.max(0, Math.min(1, (top - y) / (top - BASKET.ends))); return r1 + (r0 - r1) * (1 - u ** 2) ** 0.75; };
const RAD = Math.PI / 180;
// Sliding friction, hardness (0 lawn, 1 tarmac) and how much speed a skid keeps, dry.
const GROUND = { asphalt: [0.32, 1, 0.92], gravel: [0.44, 0.7, 0.88], dirt: [0.47, 0.4, 0.9], grass: [0.55, 0, 0.9], litter: [0.72, 0, 0.74] };
/** The same ground in today's weather: water makes it slick, snow swallows the disc. wx = { wet 0..1, snow in metres }. */
export function footing(x, z, wx) {
  const [m, h, k] = GROUND[surface(x, z)], w = wx?.wet || 0, s = Math.min(1, (wx?.snow || 0) / 0.05);
  return { mu: (m * (1 - 0.27 * w)) * (1 - s) + 1.05 * s, hard: h * (1 - s), keep: (k + (0.97 - k) * w * 0.4) * (1 - s) + 0.22 * s, bounce: 1 - 0.95 * s, snow: s };
}

/**
 * Wind over the course. speed is the 10 m mean in m/s, dir the heading it blows towards.
 * Log profile over grass, slowed inside woods, with gusts carried along by the wind.
 */
export function makeWind(speed, dir, gust = 1, seed = 1, given = null) {
  const R = rng(seed * 7919 + 13), c = Math.cos(dir), s = Math.sin(dir), z0 = 0.05, L = Math.log(10 / z0);
  const waves = given || [[90, 0.6], [47, 0.5], [23, 0.4], [11, 0.27]].map(([len, a]) => ({ k: 2 * Math.PI / len, a, p: R() * 6.28, q: R() * 6.28, r: R() * 6.28, skew: (R() - 0.5) * 0.9 }));
  const f = (x, y, z, t, out) => {
    const h = Math.max(0.05, y - ground(x, z)), sh = shelter(x, z);
    const lee = 1 - 0.68 * sh * (1 - Math.min(1, Math.max(0, (h - 7) / 11)));
    const u = speed * Math.log((h + z0) / z0) / L * lee;
    let a = 0, b = 0, d = 0;
    if (gust) {
      const lx = x * c + z * s, lz = -x * s + z * c;
      for (const w of waves) { const ph = w.k * (lx + w.skew * lz - speed * 0.8 * t); a += w.a * Math.sin(ph + w.p); b += w.a * Math.sin(ph * 1.13 + w.q); d += w.a * Math.sin(ph * 1.31 + w.r); }
      const ti = 0.24 * gust * speed * (0.55 + 0.45 * lee); a *= ti; b *= ti * 0.75; d *= ti * 0.3 * Math.min(1, h / 4);
    }
    const m = Math.max(0, u + a); out[0] = m * c - b * s; out[1] = d; out[2] = m * s + b * c; return out;
  };
  f.speed = speed; f.dir = dir; f.gust = gust; return f;
}

const cross = (a, b, c, d) => { // do segments ab and cd cross? returns the sign of the crossing, 0 if not
  const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], k = r[0] * q[1] - r[1] * q[0]; if (!k) return 0;
  const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? Math.sign(k) : 0;
};

export class Throw {
  /** o: disc, grams, hole (object), wind, rho, seed, tee, rest of release(). ghost: no luck, for previews. */
  constructor(o) {
    this.o = o; this.b = body(o.disc, o.grams); this.s = release(o); this.t = 0; this.t0 = o.time || 0;
    this.env = { rho: o.rho ?? 1.225, wind: o.wind && ((x, y, z, t, w) => o.wind(x, y, z, t + this.t0, w)), wobble: o.wobble || 0 };
    this.R = rng((o.seed ?? 1) * 104729 + 7); this.mode = 'air'; this.events = []; this.bounces = 0; this.apex = o.y;
    this.start = [o.x, o.z]; this.lastIn = [o.x, o.z]; this.missedMando = null; this.holed = false; this.alpha = 0; this.throughChains = false; this.clear = 1; // clear: the chance that no leaf has caught it so far
    this.m = o.hole ? mandos.filter((m) => m.hole === o.hole.n) : []; this.spinAngle = 0; this.obTick = 0;
    this.by = o.hole ? foot(o.hole) : 0;
  }
  say(type, v = 0) { if (!this.o.quiet) this.events.push({ type, v, x: this.s[0], y: this.s[1], z: this.s[2] }); }
  get speed() { return Math.hypot(this.s[3], this.s[4], this.s[5]); }
  step() {
    const s = this.s, px = s[0], py = s[1], pz = s[2];
    if (this.mode === 'air') { this.alpha = step(s, this.t, this.b, this.env); this.apex = Math.max(this.apex, s[1]); this.hits(px, py, pz); }
    else if (this.mode === 'slide') this.slide();
    else if (this.mode === 'roll') this.roll();
    else if (this.mode === 'chains') this.settle();
    this.t += DT; this.spinAngle += s[9] * DT;
    if (this.m.length && (s[0] !== px || s[2] !== pz)) for (const m of this.m) {
      const c = cross([px, pz], [s[0], s[2]], m.p, m.end);
      if (c && !(s[1] - ground(...m.p) < m.over)) this.missedMando = this.missedMando === m ? null : m;
    }
    if (this.o.hole && ++this.obTick % 6 === 0 && this.mode !== 'rest' && !outOfBounds(this.o.hole.n, s[0], s[2])) this.lastIn = [s[0], s[2]];
    if (this.t > 25) this.rest();
    return this.mode !== 'rest';
  }
  run() { while (this.step()); return this; }
  rest() { this.mode = 'rest'; this.s[3] = this.s[4] = this.s[5] = 0; }

  hits(px, py, pz) {
    const s = this.s, b = this.b, R = this.R, o = this.o;
    // Trees.
    if (!o.open) for (const t of treesNear(s[0], s[2])) {
      const h = s[1] - t.y, tx = t.x + t.lx * h, tz = t.z + t.lz * h, dx = s[0] - tx, dz = s[2] - tz, d = Math.hypot(dx, dz); // a tree leans in the picture, so it does here
      if (h > t.h || d > t.r + 0.3) continue;
      if (t.kind !== 'bush' && d < t.tr * (1 - 0.45 * h / t.h) + b.r * 0.85 && h < t.h * 0.8) {
        const nx = dx / (d || 1), nz = dz / (d || 1), vn = s[3] * nx + s[5] * nz;
        if (vn < 0) {
          const e = 0.25 + 0.2 * R(); this.say('trunk', -vn);
          s[3] = (s[3] - vn * nx) * (0.45 + 0.25 * R()) - vn * nx * e; s[5] = (s[5] - vn * nz) * (0.45 + 0.25 * R()) - vn * nz * e; s[4] = s[4] * 0.5 + (R() - 0.5) * 1.5;
          s[6] += (R() - 0.5) * 0.9 + nx * 0.25; s[8] += (R() - 0.5) * 0.9 + nz * 0.25; this.fixN(); s[9] *= 0.45;
          s[0] = tx + nx * (t.tr + b.r); s[2] = tz + nz * (t.tr + b.r);
        }
      } else if (h > t.base) {
        const mid = (t.base + t.h) / 2, half = (t.h - t.base) / 2, q = (d / t.r) ** 2 + ((h - mid) / half) ** 2;
        if (q < 1) {
          const ds = Math.hypot(s[0] - px, s[1] - py, s[2] - pz), lam = t.kind === 'bush' ? 0.9 : (0.05 + 0.3 * (1 - q)) * (t.kind === 'oak' ? 1.15 : t.kind === 'birch' ? 0.75 : 1);
          const pass = Math.exp(-lam * ds); this.clear *= pass;
          if (R() < 1 - pass) {
            const k = 0.42 + 0.5 * R(), v = this.speed; this.say('leaves', v);
            const a = (R() - 0.5) * 0.5, c = Math.cos(a), g = Math.sin(a), vx = s[3], vz = s[5];
            s[3] = (vx * c - vz * g) * k; s[5] = (vx * g + vz * c) * k; s[4] = s[4] * k + (R() - 0.6) * 1.2;
            s[6] += (R() - 0.5) * 0.35; s[8] += (R() - 0.5) * 0.35; this.fixN(); s[9] *= 0.8;
          }
        }
      }
    }
    this.bar(); if (o.hole) this.basket(px, py, pz);
    if (this.mode !== 'air') return; if (this.plinth(py)) return;
    // Ground and water.
    const g = ground(s[0], s[2]), w = s[1] < 3 ? water(s[0], s[2]) : -99, tip = b.r * Math.sqrt(Math.max(0, 1 - s[7] * s[7]));
    if (s[1] < w + 0.02 && g < w) { this.say('splash', this.speed); s[1] = w - 0.05; return this.rest(); }
    if (s[1] - tip * 0.85 <= g + 0.012) this.land(g, tip);
  }
  /** Against a trunk on the ground, a stump, the bench or the gate, in the air, sliding and rolling alike. True when the disc was turned back. */
  bar() {
    const s = this.s; let met = false; if (!this.o.open) for (const bar of bars) {
      const A = bar.a, B = bar.b; if (Math.abs(s[0] - A[0]) > 9 || Math.abs(s[2] - A[1]) > 9) continue; const y0 = ground(...A) + bar.up, ux = B[0] - A[0], uy = ground(...B) + (bar.to ?? bar.up) - y0, uz = B[1] - A[1], u = Math.max(0, Math.min(1, ((s[0] - A[0]) * ux + (s[1] - y0) * uy + (s[2] - A[1]) * uz) / (ux * ux + uy * uy + uz * uz))), lx = s[0] - A[0] - ux * u, lz = s[2] - A[1] - uz * u, ly = s[1] - y0 - uy * u, d = Math.hypot(lx, ly, lz) || 1e-6;
      if (d < bar.r + 0.09) { const nx = lx / d, ny = ly / d, nz = lz / d, v = s[3] * nx + s[4] * ny + s[5] * nz; if (v < 0) { met = true; this.say(bar.is, -v); s[3] -= 1.3 * v * nx; s[4] -= 1.3 * v * ny; s[5] -= 1.3 * v * nz; s[3] *= 0.7; s[5] *= 0.7; s[9] *= 0.6; s[0] += nx * (bar.r + 0.09 - d); s[2] += nz * (bar.r + 0.09 - d); } }
    }
    return met;
  }
  fixN() { const s = this.s, l = Math.hypot(s[6], s[7], s[8]) || 1; s[6] /= l; s[7] /= l; s[8] /= l; }

  /** Against the plinth of a raised basket: true when the disc hit it. Its sides turn a disc back and one slides off its small top, so nothing comes to rest up there. py: its height a moment ago, to tell top from side. */
  plinth(py = -99) {
    const s = this.s, h = this.o.hole; if (!(h?.up > 0)) return false; const base = this.by - h.up, y = s[1] - base, X = s[0] - h.basket[0], Z = s[2] - h.basket[1]; if (y > PLINTH.h || Math.hypot(X, Z) > 0.7) return false;
    const f = front(h), c = Math.cos(f), q = Math.sin(f), u = X * c + Z * q, v = Z * c - X * q, a = Math.abs(u) > Math.abs(v), d = a ? u : v, o = Math.sign(d) || 1, out = PLINTH.low + (PLINTH.top - PLINTH.low) * Math.max(0, y) / PLINTH.h + this.b.r * 0.9 - Math.abs(d); if (out < 0) return false;
    const nx = a ? c * o : -q * o, nz = a ? q * o : c * o, vn = s[3] * nx + s[5] * nz;
    if (py - base > PLINTH.h) { const push = Math.max(0, 0.9 - vn); this.say('planks', -s[4]); s[1] = base + PLINTH.h + 0.01; s[4] *= -0.25; s[3] = s[3] * 0.9 + nx * push; s[5] = s[5] * 0.9 + nz * push; return true; }
    s[0] += nx * out; s[2] += nz * out; if (vn >= 0) return false; this.say('planks', -vn); s[3] = (s[3] - 1.3 * vn * nx) * 0.6; s[5] = (s[5] - 1.3 * vn * nz) * 0.6; s[9] *= 0.5; return true;
  }
  land(g, tip) {
    const s = this.s, n = groundNormal(s[0], s[2]), vn = s[3] * n[0] + s[4] * n[1] + s[5] * n[2], soft = footing(s[0], s[2], this.o.wx);
    s[1] = g + tip * 0.85 + 0.014; if (vn >= 0) return;
    const flat = Math.abs(s[6] * n[0] + s[7] * n[1] + s[8] * n[2]), F = soft, hard = F.hard;
    this.say(F.snow > 0.4 ? 'snow' : hard > 0.5 ? 'hard' : 'ground', -vn); this.bounces++;
    let tx = s[3] - vn * n[0], ty = s[4] - vn * n[1], tz = s[5] - vn * n[2]; const vt = Math.hypot(tx, ty, tz) || 1e-6;
    if (flat < 0.6 && vt > 5 && this.bounces < 3 && F.snow < 0.5) { // on its edge: a roller
      this.mode = 'roll'; const h = Math.atan2(tz, tx); this.head = h; this.v = vt * 0.86;
      this.lean = Math.asin(Math.max(-1, Math.min(1, (s[6] * -Math.sin(h) + s[8] * Math.cos(h)) * Math.sign(s[7] || 1)))); this.lean = Math.PI / 2 - Math.abs(this.lean) < 0 ? 0 : this.lean;
      this.tilt = Math.sign(s[6] * -Math.sin(h) + s[8] * Math.cos(h)) || 1; this.off = Math.PI / 2 - Math.acos(Math.min(1, Math.abs(s[7]))); return;
    }
    // Skid friction, more when the disc digs in on an edge, less on tarmac.
    const mu = F.mu * (1 + 0.9 * (1 - flat)), keep = Math.max(0.1, 1 - mu * 1.32 * -vn / vt) * F.keep;
    const e = (0.3 + 0.12 * hard) * (0.75 + 0.5 * this.R()) * F.bounce;
    s[3] = tx * keep - e * vn * n[0]; s[4] = ty * keep - e * vn * n[1]; s[5] = tz * keep - e * vn * n[2];
    // The lower edge kicks the disc towards its tilt: the hyzer skip.
    const k = -vn * 0.42 * Math.min(1, vt / 12); s[3] += s[6] * k; s[5] += s[8] * k;
    for (let i = 0; i < 3; i++) s[6 + i] += ((s[7] < 0 ? -1 : 1) * n[i] - s[6 + i]) * 0.55; s[6] += (this.R() - 0.5) * 0.08; s[8] += (this.R() - 0.5) * 0.08; this.fixN();
    s[9] *= 0.7;
    if (-vn * e < 0.9 || this.bounces > 5) this.mode = 'slide';
  }
  slide() {
    const s = this.s, mu = footing(s[0], s[2], this.o.wx).mu, v = Math.hypot(s[3], s[5]), n = groundNormal(s[0], s[2]);
    const nv = v - mu * G * DT; if (nv <= 0.05) { this.seat(n, 1); return this.rest(); }
    s[3] = s[3] / v * nv + n[0] * G * DT * 0.7; s[5] = s[5] / v * nv + n[2] * G * DT * 0.7;
    s[0] += s[3] * DT; s[2] += s[5] * DT; if (this.plinth()) return this.rest(); this.bar(); this.seat(n, 0.12); s[4] = 0; s[9] *= 0.985;
    for (const t of treesNear(s[0], s[2])) if (Math.hypot(s[0] - t.x, s[2] - t.z) < t.tr + this.b.r) { this.say('trunk', nv); return this.rest(); }
    if (this.o.hole && Math.hypot(s[0] - this.o.hole.basket[0], s[2] - this.o.hole.basket[1]) < this.b.r + BASKET.pole) return this.rest();
    const w = water(s[0], s[2]); if (s[1] < w) { this.say('splash', 2); s[1] = w - 0.05; this.rest(); }
  }
  seat(n, k) { const s = this.s, u = s[7] < 0 ? -1 : 1; for (let i = 0; i < 3; i++) s[6 + i] += (u * n[i] - s[6 + i]) * k; this.fixN(); s[1] += (ground(s[0], s[2]) + 0.02 - s[1]) * Math.max(k, 0.3); }
  roll() {
    const s = this.s, r = this.b.r; this.v -= (0.8 + 1.1 * footing(s[0], s[2], this.o.wx).mu / 0.5) * DT;
    this.off = Math.min(1.5, this.off + (0.10 + 0.9 * Math.sin(this.off) / Math.max(1.5, this.v)) * DT * 2.2);   // off = lean from upright
    this.head += this.tilt * -1 * G * Math.sin(this.off) / Math.max(2, this.v) * 0.55 * DT * -1;
    s[3] = Math.cos(this.head) * this.v; s[5] = Math.sin(this.head) * this.v; s[4] = 0; s[0] += s[3] * DT; s[2] += s[5] * DT;
    const h = Math.sin(this.off), q = Math.cos(this.off) * this.tilt; s[6] = -Math.sin(this.head) * q; s[7] = h; s[8] = Math.cos(this.head) * q;
    if (this.plinth() || this.bar()) this.v = 0;
    s[1] = ground(s[0], s[2]) + r * Math.cos(this.off); s[9] = -this.tilt * this.v / r;
    for (const t of treesNear(s[0], s[2])) if (Math.hypot(s[0] - t.x, s[2] - t.z) < t.tr + 0.06) { this.say('trunk', this.v); this.v = 0; }
    const w = water(s[0], s[2]); if (ground(s[0], s[2]) < w) { this.say('splash', this.v); s[1] = w - 0.05; return this.rest(); }
    if (this.v < 1.6 || this.off > 1.15) { this.mode = 'slide'; s[3] *= 0.5; s[5] *= 0.5; this.say('ground', 1); }
  }
  basket(px, py, pz) {
    const s = this.s, [bx, bz] = this.o.hole.basket, B = BASKET, r = this.b.r, y = s[1] - this.by, dx = s[0] - bx, dz = s[2] - bz, d = Math.hypot(dx, dz);
    if (y > B.top + 0.12 || d > B.r + r + 0.4) return;
    const vh = Math.hypot(s[3], s[5]) || 1e-6, nx = dx / (d || 1), nz = dz / (d || 1), vn = s[3] * nx + s[5] * nz;
    const bounce = (type, e) => { if (vn >= 0) return; this.say(type, vh); s[3] -= (1 + e) * vn * nx; s[5] -= (1 + e) * vn * nz; s[3] *= 0.6; s[5] *= 0.6; s[6] += (this.R() - 0.5) * 0.5; s[8] += (this.R() - 0.5) * 0.5; this.fixN(); s[9] *= 0.5; };
    if (y > B.rim + 0.016 && y < B.chainTop) { // 0.016: half a disc and half a wire
      const cage = drape(y);
      if (d < cage + r * 0.9 && !this.throughChains) {
        const miss = Math.abs(dx * s[5] - dz * s[3]) / vh, v = this.speed; this.throughChains = true;   // offset from the pole
        const p = Math.max(0.15, 0.99 - Math.max(0, v - 12.5) * 0.065) * (1 - Math.max(0, miss - cage + r * 0.35) / r * 0.72);
        this.say('chains', v);
        if (this.R() < p) { this.holed = true; this.mode = 'chains'; this.k = 0; this.sway = 1; this.from = [s[0], s[1], s[2]]; const a = Math.atan2(dz, dx) + (this.R() - 0.5) * 2; this.to = [bx + Math.cos(a) * 0.17, this.by + B.tray + 0.028, bz + Math.sin(a) * 0.17]; return; }
        const side = Math.sign(dx * s[5] - dz * s[3]) || 1, ox = s[3], oz = s[5]; s[3] = ox * 0.24 + oz * 0.18 * side; s[5] = oz * 0.24 - ox * 0.18 * side; s[4] -= 0.6; s[9] *= 0.4;
      }
    } else if (y >= B.chainTop && y < B.top && d < B.chainR + r * 0.8) bounce('band', 0.25);
    else if (y >= B.top && d < B.chainR && s[4] < 0) { this.say('band', 2); s[4] = 1; s[3] *= 0.6; s[5] *= 0.6; s[1] = this.by + B.top + 0.03; }
    else if (y > B.tray - 0.05 && y <= B.rim + 0.016) {
      if (py - this.by > B.rim && d < B.r - 0.02) { this.holed = true; this.say('tray', 3); this.mode = 'chains'; this.k = 0.33; this.sway = 0; this.from = [s[0], s[1], s[2]]; const q = 0.17 / (d || 1); this.to = [bx + dx * q, this.by + B.tray + 0.028, bz + dz * q]; } else if (d < B.r + r * 0.8) bounce('tray', 0.3);
    } else if (y < B.tray && d < B.pole + r) bounce('pole', 0.35);
  }
  settle() { // caught: swing into the chains as far as the pole, then drop to the tray. Fell in from above: only drop
    const s = this.s, [bx, bz] = this.o.hole.basket; this.k += DT * 1.7; const k = Math.min(1, this.k), a = this.sway * Math.min(1, k * 3), f = Math.max(0, (k - 0.33) / 0.67);
    const dx = this.from[0] - bx, dz = this.from[2] - bz, i = 1 - a * (1 - Math.min(1, 0.15 / (Math.hypot(dx, dz) || 1))), cx = bx + dx * i, cz = bz + dz * i;
    s[0] = cx + (this.to[0] - cx) * f; s[2] = cz + (this.to[2] - cz) * f; s[1] = this.from[1] + (this.to[1] - this.from[1]) * f * f; s[3] = s[4] = s[5] = 0; s[9] *= 0.97;
    s[6] += (0.35 * Math.sin(k * 9) * (1 - k) - s[6]) * 0.05; s[8] += (0.12 - s[8]) * 0.05; this.fixN();
    if (k >= 1) { if (f >= 1) this.say('tray', 1.5); this.rest(); }
  }
}

// --- Rules -----------------------------------------------------------------------------------
/** Where play continues after a throw. */
export function ruling(th, hole, tee) {
  const s = th.s;
  if (th.holed) return { kind: 'holed', lie: hole.basket, penalty: 0 };
  if (th.missedMando) return hole.dz ? { kind: 'mando', lie: hole.dz, penalty: 1, dz: true } : { kind: 'mando', lie: hole.tee.red, penalty: 1, redTee: true };
  const ob = outOfBounds(hole.n, s[0], s[2]);
  if (ob) {
    if (hole.dz && ob === 'water') return { kind: 'water', lie: hole.dz, penalty: 1, dz: true };
    // One metre in from where the disc was last in bounds.
    let [x, z] = th.lastIn; const dx = th.start[0] - x, dz = th.start[1] - z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, l); x += dx / l * k; z += dz / l * k;
    return { kind: ob === 'water' ? 'water' : 'ob', lie: [x, z], penalty: 1 };
  }
  return { kind: 'ok', lie: [s[0], s[2]], penalty: 0 };
}
/** Metres of hole left from a spot, following the fairway around its bends. */
export function remaining(hole, tee, x, z) {
  const g = toGate(hole, [x, z]); if (g) return g.d + Math.hypot(hole.basket[0] - gate.p[0], hole.basket[1] - gate.p[1]) + 30 * smooth(0.5, 0.9, (g.side - 0.8) / g.d); // too far to the side to throw through the gate and on: about half a throw lost, an estimate
  const line = hole.route[tee], a = along(line, [x, z]), direct = Math.hypot(hole.basket[0] - x, hole.basket[1] - z);
  return line.length < 3 || direct < 35 ? direct : Math.max(direct, a.L - a.s + a.d * 0.7);
}

// --- Caddie / computer player ------------------------------------------------------------------
export const THROW = {
  back: { name: 'Backhand', spin: 1, power: 1, rate: 1, y: 1.05 },
  fore: { name: 'Forehand', spin: -1, power: 0.93, rate: 0.84, y: 0.95 },
  putt: { name: 'Putt', spin: 1, power: 0.56, rate: 0.75, y: 1.25 },
};
export function params(p, plan, lie) {
  const t = THROW[plan.type], hand = p.left ? -1 : 1, d = plan.disc.disc || plan.disc, wet = (p.wet || 0) * (plan.disc.slick ?? 1), speed = topSpeed(p.arm, plan) * plan.power * (1 - 0.07 * wet);
  return { disc: d, grams: plan.disc.g || 175, x: lie[0], z: lie[1], y: ground(lie[0], lie[1]) + t.y, speed, yaw: plan.yaw, launch: plan.launch * RAD, nose: plan.nose * RAD, bank: -plan.hyzer * RAD * t.spin * hand, spin: t.spin * hand, spinRate: t.rate * (1 - 0.12 * wet) };
}
/** Slow discs are harder to throw at full arm speed: blunt rims give less grip. */
export const topSpeed = (arm, plan) => { const d = plan.disc.disc || plan.disc; return arm * THROW[plan.type].power * (0.9 + 0.1 * Math.min(1, d.speed / 9)); };

/** Best plan found by simulating many throws. Generator, so the page can spread the work over frames. */
export function* search(p, bag, lie, hole, tee, wind, rho, time, n = 420, seed = 1) {
  const R = rng(seed + 31), direct = Math.hypot(hole.basket[0] - lie[0], hole.basket[1] - lie[1]), aim = Math.atan2(hole.basket[1] - lie[1], hole.basket[0] - lie[0]);
  const line = hole.route[tee], a = along(line, lie), ahead = pointAt(line, a.s + Math.min(26, direct * 0.6)), way = a.d < 25 ? Math.atan2(ahead[1] - lie[1], ahead[0] - lie[0]) : aim;
  const value = (plan, k) => {
    let sum = 0;
    for (let i = 0; i < k; i++) {
      const o = params(p, plan, lie), e = i ? 0.012 : 0; o.yaw += (R() - 0.5) * 2 * e; o.speed *= 1 + (R() - 0.5) * 2 * e; o.bank += (R() - 0.5) * 4 * e;
      const th = new Throw({ ...o, hole, wind, rho, time, seed: (R() * 1e6) | 0, quiet: true }).run(), r = ruling(th, hole, tee);
      const left = remaining(hole, tee, ...r.lie); sum += r.kind === 'holed' ? -14 : left + r.penalty * 38 + (left > 9 ? 4 : 0) + (left < 30 ? 0 : 3);
    }
    return sum / k;
  };
  const pick = (l) => l[(R() * l.length) | 0], sorted = [...bag].sort((x, y) => x.disc.speed - y.disc.speed), need = Math.min(1, direct / 95);
  let top = [];
  const keep = (plan, v) => { top.push([v, plan]); top.sort((x, y) => x[0] - y[0]); top.length = Math.min(top.length, 7); };
  const g = () => (R() + R() + R() - 1.5) / 1.5;
  for (let i = 0; i < n; i++) {
    let plan;
    if (i < n * 0.55 || !top.length) {
      const putt = direct < 13 || (direct < 20 && R() < 0.6), type = putt ? 'putt' : R() < 0.68 ? 'back' : 'fore', w = putt ? R() * 0.25 : Math.max(0, Math.min(1, need + g() * 0.45));
      const disc = sorted[Math.min(sorted.length - 1, (w * sorted.length) | 0)] || pick(sorted), base = R() < 0.6 ? way : aim;
      plan = { type, disc, yaw: base + g() * (putt ? 0.05 : 0.4), hyzer: putt ? g() * 10 : g() * 32, launch: putt ? 5 + R() * 12 : 3 + R() * 13, nose: putt ? R() * 4 : -1 + g() * 3, power: putt ? Math.min(1, 0.45 + direct / 26 + g() * 0.25) : Math.min(1, Math.max(0.35, direct / 85 + 0.18 + g() * 0.35)) };
    } else {
      const b = pick(top)[1], f = 1 - i / n + 0.15; plan = { ...b, yaw: b.yaw + g() * 0.09 * f, hyzer: Math.max(-45, Math.min(45, b.hyzer + g() * 12 * f)), launch: Math.max(-2, Math.min(28, b.launch + g() * 5 * f)), nose: Math.max(-6, Math.min(8, b.nose + g() * 2 * f)), power: Math.max(0.2, Math.min(1, b.power + g() * 0.18 * f)) };
    }
    keep(plan, value(plan, 1)); if (i % 12 === 11) yield null;
  }
  let best = null; for (const [, q] of top) { const v = value(q, 7); if (!best || v < best[0]) best = [v, q]; yield null; }
  return best[1];
}
