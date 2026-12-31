// Date, season and weather. Holds the state of the sky and of the ground (wet, puddles, snow) and turns
// it into the numbers the renderer and the flight model need.
import { sky as heavens } from './astro.js';
import { makeWind } from './sim.js';
import { clamp, mix } from './mathx.js';
import { rng } from './course.js';
export const KINDS = {
  clear: { label: 'Clear', cover: 0.1, soft: 0, base: 1.5, thick: 0.9, fog: 0.0003, rain: 0, snow: 0, wind: 3 },
  broken: { label: 'Broken cloud', cover: 0.5, soft: 0.05, base: 1.2, thick: 1.4, fog: 0.0004, rain: 0, snow: 0, wind: 5 },
  overcast: { label: 'Overcast', cover: 0.97, soft: 0.8, base: 0.9, thick: 1.0, fog: 0.001, rain: 0, snow: 0, wind: 5 },
  fog: { label: 'Fog', cover: 0.62, soft: 0.9, base: 0.7, thick: 0.5, fog: 0.034, rain: 0, snow: 0, wind: 0.8 },
  rain: { label: 'Rain', cover: 1, soft: 0.7, base: 0.7, thick: 1.7, fog: 0.0048, rain: 0.75, snow: 0, wind: 7 },
  snow: { label: 'Snow', cover: 1, soft: 0.9, base: 0.7, thick: 1.2, fog: 0.0075, rain: 0, snow: 0.7, wind: 3 },
};
const NEXT = { clear: ['broken', 'broken', 'overcast'], broken: ['clear', 'overcast', 'rain', 'broken'], overcast: ['rain', 'broken', 'broken', 'fog'], fog: ['overcast', 'clear', 'broken'], rain: ['broken', 'overcast', 'broken'], snow: ['overcast', 'broken', 'snow'] };
const MEAN = [1.4, 1.2, 3.4, 7.6, 12.2, 15.8, 18.2, 17.9, 14.5, 10.0, 5.9, 2.9];                             // Copenhagen monthly means, C
const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Leaf out, colour and fall by day of year for each species in the wood.
const PHENO = { ash: [135, 158, 276, 292, 285, 303], oak: [128, 150, 283, 312, 305, 330], maple: [112, 132, 272, 292, 288, 312], hazel: [102, 124, 280, 302, 298, 320], hawthorn: [102, 128, 278, 300, 296, 318], poplar: [112, 134, 276, 298, 294, 316], birch: [106, 128, 268, 292, 288, 314], ivy: [-9, -8, 400, 401, 400, 401] }; // ivy never sheds
const GREEN = { ash: [0.80, 0.86, 0.62], oak: [0.80, 0.80, 0.66], maple: [0.92, 1.0, 0.72], hazel: [0.88, 0.95, 0.7], hawthorn: [0.72, 0.80, 0.58], poplar: [0.85, 0.95, 0.75], birch: [0.92, 1.0, 0.7], ivy: [0.2, 0.27, 0.19] }, AUT = { ash: [0.95, 0.80, 0.16], oak: [0.78, 0.42, 0.13], maple: [1.25, 0.66, 0.10], hazel: [1.05, 0.80, 0.18], hawthorn: [0.72, 0.30, 0.10], poplar: [1.2, 0.92, 0.16], birch: [1.2, 0.95, 0.14], ivy: [0.13, 0.18, 0.09] };
const skyE = (a) => { const T = [[-18, 1e-9], [-12, 6e-8], [-9, 1.1e-6], [-6, 2.4e-5], [-3, 5.2e-4], [0, 4.6e-3], [5, 0.022], [15, 0.05], [40, 0.095], [60, 0.12]]; if (a <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (a <= T[i][0]) { const f = (a - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return Math.exp(mix(Math.log(T[i - 1][1]), Math.log(T[i][1]), f)); } return 0.12; };

export class Weather {
  constructor(ms, kind = 'broken') {
    this.ms = ms; this.speed = 1; this.live = false; this.kind = kind; this.windSet = null; this.dir = 0.35; this.t = 0; this.next = 150; this.R = rng((ms / 1000) | 0); Object.assign(this, { wet: 0, puddle: 0, snowD: 0 }); this.off = [this.R() * 14, this.R() * 14]; this.now = { ...KINDS[kind], wind: KINDS[kind].wind }; this.jump = true; this.hit();
  }
  hit() { this.waves = [[90, 0.6], [47, 0.5], [23, 0.4], [11, 0.27]].map(([l, a]) => ({ k: 2 * Math.PI / l, a, p: this.R() * 6.28, q: this.R() * 6.28, r: this.R() * 6.28, skew: (this.R() - 0.5) * 0.9 })); }
  get temp() { const d = new Date(this.ms), m = d.getUTCMonth(), f = d.getUTCDate() / 30 - 0.5, b = f < 0 ? mix(MEAN[(m + 11) % 12], MEAN[m], 1 + f) : mix(MEAN[m], MEAN[(m + 1) % 12], f), h = d.getUTCHours() + d.getUTCMinutes() / 60; let t = b + (2.2 + 2.2 * st(3, 6, m) * st(11, 8, m)) * Math.cos((h - 13.5) / 24 * 6.2832) * (1 - this.now.cover * 0.6); if (this.now.snow > 0.05) t = Math.min(t, -1.5); return t; }
  set(kind, instant) { this.kind = kind; if (this.windSet === null) this.wTarget = KINDS[kind].wind; if (instant) { this.now = { ...KINDS[kind], wind: this.windSet ?? KINDS[kind].wind }; this.jump = true; } this.next = this.t + 120 + this.R() * 120; }
  /** Puts the ground in the state this weather would have left it in after an hour. */
  settle() { this.wet = this.now.rain > 0.1 ? 1 : this.now.fog > 0.02 ? 0.35 : 0; this.puddle = this.now.rain > 0.1 ? 0.8 : 0; this.snowD = this.now.snow > 0.1 ? 0.07 : 0; }
  update(dt) {
    this.t += dt; if (this.still) return this.drift(dt, 1); this.ms += dt * 1000 * this.speed; const T = KINDS[this.kind], n = this.now, sp = this.speed > 1 ? Math.min(4, Math.sqrt(this.speed)) : 1, k = 1 - Math.exp(-dt * sp / 22), kf = 1 - Math.exp(-dt * sp / 14);
    // Cloud builds before rain starts, and rain stops before the sky opens.
    for (const f of ['cover', 'soft', 'base', 'thick', 'fog']) n[f] += (T[f] - n[f]) * k; const rT = n.cover > 0.86 ? T.rain : 0, sT = n.cover > 0.86 ? T.snow : 0, warm = this.temp > 1.5; n.rain += (rT - n.rain) * kf; n.snow += (sT - n.snow) * kf; n.wind += ((this.windSet ?? T.wind) - n.wind) * k * 0.7; if (n.rain < 0.004) n.rain = rT ? n.rain : 0; if (n.snow < 0.004) n.snow = sT ? n.snow : 0; void warm;
    this.dir += (Math.sin(this.t * 0.013) * 0.0016 + Math.sin(this.t * 0.0041 + 2) * 0.0012) * dt * 4;
    // Ground: hours of soaking and drying are squeezed into minutes so a round can show them.
    const dry = (0.35 + clamp(this.temp, 0, 25) / 14 + n.wind / 9) * (0.35 + 0.95 * (1 - n.cover)); this.wet = clamp(this.wet + (n.rain * 0.055 + (n.fog > 0.02 && this.wet < 0.35 ? 0.004 : 0) - (n.rain > 0.02 ? 0 : 0.0042 * dry * (this.puddle > 0.05 ? 0.35 : 1))) * dt * sp, 0, 1); this.puddle = clamp(this.puddle + (n.rain * 0.0105 - 0.0018 - (n.rain > 0.02 ? 0 : 0.0030 * dry)) * dt * sp, 0, 1);
    this.snowD = clamp(this.snowD + (n.snow * 0.00042 - (this.temp > 0.5 ? 0.00006 * this.temp * (n.rain > 0.1 ? 3 : 1) : 0)) * dt * sp, 0, 0.13); if (this.temp > 0.5 && this.snowD > 0 && n.snow < 0.05) this.wet = Math.min(1, this.wet + dt * 0.01);
    if (this.live && this.t > this.next) { const o = NEXT[this.kind]; let q = o[(this.R() * o.length) | 0]; if (q === 'rain' && this.temp < 0.5) q = 'snow'; this.set(q); }
    this.drift(dt, Math.max(1, sp));
  }
  /** The clouds go with the wind. In the daily challenge that is all that moves: still keeps hour, wind and ground the same for everybody. */
  drift(dt, sp) { const v = this.now.wind * 2.1 * dt * 0.001 * sp; this.off[0] -= Math.cos(this.dir) * v; this.off[1] -= Math.sin(this.dir) * v; }
  /** Wind for the flight model: identical waves to the ones that move the leaves on screen. */
  wind() { const w = makeWind(this.now.wind, this.dir, 1, 1, this.waves); return w; }
  frame(sunlight, clock) {
    const H = heavens(this.ms), n = this.now, a = H.sun.alt, doy = Math.floor((this.ms - Date.UTC(new Date(this.ms).getUTCFullYear(), 0, 0)) / 86400000), haze = 0.9 + n.cover * 0.6 + n.fog * 60, D = Math.PI / 180;
    const on = {}, tint = {}; let leafOn = 0, au = 0; for (const s in PHENO) { const [o0, o1, c0, c1, f0, f1] = PHENO[s]; on[s] = st(o0, o1, doy) * (1 - st(f0, f1, doy)); if (s === 'oak') on[s] = Math.max(on[s], doy > 300 || doy < 70 ? 0.07 : 0); tint[s] = GREEN[s]; } leafOn = (on.ash + on.oak + on.maple) / 3; const herb = st(60, 140, doy) * (1 - st(295, 335, doy)); /* the floor of a wood is green before the trees are */ const autumn = doy < 100 ? 1 : st(262, 306, doy), fall = st(262, 300, doy) * (1 - st(325, 350, doy)), fresh = st(100, 125, doy) * (1 - st(150, 178, doy)), blossom = st(132, 141, doy) * (1 - st(152, 162, doy));
    const night = st(-4, -10, a), city = 4.2e-5 * (1 + 3.2 * n.cover) * st(1, -9, a), glow = [city * 1.04, city * 0.92, city * 0.84]; const useSun = a > -2.2, key = useSun ? H.sun.dir : H.moon.dir, mAlt = H.moon.alt;
    const sT = sunlight([0, Math.sin(Math.max(a, -0.6) * D), 0].map((v, i) => (i === 1 ? v : 0)), haze), disc = st(-0.55, 0.35, a), mT = sunlight([0, Math.max(0.02, Math.sin(mAlt * D)), 0], haze), moonE = 10 * 2.6e-6 * H.moon.lit ** 2 * st(-0.3, 1.5, mAlt), under = 1 - 0.992 * st(0.72, 0.99, n.cover) * (0.4 + 0.6 * Math.max(n.soft, n.snow * 1.4, n.rain * 1.3 > 1 ? 1 : n.rain * 1.3));
    const E = skyE(a) * 10, avg = (useSun ? 10 * disc * Math.max(0, Math.sin(a * D)) * sT[1] * 0.35 : 0) + E * 0.9 + moonE * 0.4 + city * 2.2 + 2e-6, pre = clamp(1.1 / avg, 0.2, 1.2e5);
    const grey = st(0.75, 1, n.cover) * 0.88, neu = (c) => { const l = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1; return [mix(c[0], l * 0.97, grey), mix(c[1], l, grey), mix(c[2], l * 1.05, grey)]; }; const keyC = neu(useSun ? sT.map((v) => 10 * v * disc) : mT.map((v, i) => moonE * v * [0.86, 0.95, 1.1][i])).map((v) => v * pre * under), hiA = Math.max(a + 1.3, -0.4), hT = sunlight([0, Math.sin(hiA * D), 0], haze * 0.6), hi = neu(a > -3.5 ? hT.map((v) => 10 * v * st(-3.5, 0.4, a)) : mT.map((v) => moonE * v)).map((v) => v * pre), sc = E * pre / Math.PI, warm = st(8, -3, a);
    const at = [0.62 + 0.25 * warm * (1 - grey), 0.80, 1.05].map((v, i) => v * sc + glow[i] * pre * 1.2), ab = [0.56 + 0.3 * warm, 0.62, 0.72].map((v, i) => v * sc * (1.35 - 0.55 * n.soft) + glow[i] * pre * 2.4), low = n.cover * 0.35;
    const w = n.wind, frost = clamp(-this.temp / 3, 0, 1) * (1 - st(0.0, 0.02, this.snowD)) * (n.cover < 0.7 ? 1 : 0.35), g0 = st(75, 125, doy) * (1 - st(275, 330, doy)), sum = st(185, 215, doy) * (1 - st(235, 262, doy)), grass = [mix(1.05, 0.92, g0) + sum * 0.28, mix(0.80, 1.0, g0) + sum * 0.04, mix(0.72, 0.72, g0) + fresh * 0.0 - sum * 0.02];
    const lg = (s) => GREEN[s].map((v, i) => mix([0.10, 0.17, 0.045][i] * v * 1.15, [0.42, 0.36, 0.16][i] * AUT[s][i] * 0.62, autumn));
    return { t: clock, ms: this.ms, sunAlt: a, sunAz: H.sun.az, sun: H.sun.dir, moon: H.moon.dir, moonAlt: mAlt, moonLit: H.moon.lit, key: key[1] < 0.012 ? normUp(key) : key, keyC, sunDisc: sT.map((v) => Math.min(2.5e4, 9e4 * v * pre) * st(-0.9, 0.0, a) * Math.pow(under, 3)), moonC: mT.map((v) => v * 0.09 * pre * (0.0006 + 0.0010 * night)), gmst: H.gmst * D, pre, haze, glow: glow.map((v) => v * pre), night,
      cover: n.cover, soft: n.soft, cloudOff: this.off, cloudShadow: useSun ? 1 : 0.6, cloud: { base: n.base, thick: n.thick, dens: mix(0.95, 1.15, n.soft) + n.rain * 0.8 + low * 0, hi: hi, at, ab }, fog: n.fog * (1 + 0.9 * st(12, 0, a) * st(200, 260, doy)), fogFall: n.fog > 0.01 ? 0.085 : 0.03, mist: n.fog > 0.01 ? 0.85 : 0.25,
      wet: this.wet, puddle: this.puddle, snow: this.snowD, rain: n.rain, snowing: n.snow, frost, leafOn, herb, autumn, fall, key0: 0.235 * (1 - 0.45 * night) * Math.pow(clamp(avg, 1e-6, 1), 0.135) * (1 + 0.65 * st(0, 0.03, this.snowD)), sat: 1 - 0.45 * night, fresh, blossom, on, tint, aut: AUT, grass, leafGI: null, leafGIset: [lg('oak'), lg('ash'), lg('maple')].flat(), wind: { d: [Math.cos(this.dir), Math.sin(this.dir)], v: w, gust: 1, waves: this.waves }, temp: this.temp, doy };
  }
}
const normUp = (k) => { const l = Math.hypot(k[0], 0.012, k[2]); return [k[0] / l, 0.012 / l, k[2] / l]; };
