// Bakes how light travels, not how it looks: every probe shoots 64 rays through the finished wood and
// stores what each ray hits (distance, material, normal, and what lies behind when leaves are off).
// The game shades those hits live with the current sun, sky, season and weather.
import { fileURLToPath } from 'node:url';
import { holes, woodMark, ground, groundNormal, surface, shore, treesNear, KIND, rng } from '../../site/course/js/course.js'; import { pack } from './pack.mjs';
// One file per hole: node tools/course/bake-light.mjs 5 14 bakes two of them, without numbers it does all eighteen.
const RAYS = 64, LY = [0.35, 1.6, 3.6, 6.5, 10.5, 16], dirs = [];
/** Probes 3 m apart with 22 m around the fairway. Long holes get a wider mesh, so every file stays near a megabyte. */
function grid(h) { const l = Object.values(h.route).flat(), x = l.map((p) => p[0]), z = l.map((p) => p[1]), x0 = Math.min(...x) - 22, z0 = Math.min(...z) - 22, w = Math.max(...x) + 22 - x0, d = Math.max(...z) + 22 - z0, s = Math.max(3, Math.sqrt(w * d / 1200)); return { x0: Math.round(x0), z0: Math.round(z0), s: Math.round(s * 100) / 100, nx: Math.ceil(w / s) + 1, nz: Math.ceil(d / s) + 1, y: LY, rays: RAYS, wood: woodMark }; }
for (let i = 0; i < RAYS; i++) { const y = 1 - 2 * (i + 0.5) / RAYS, r = Math.sqrt(1 - y * y), a = i * 2.399963; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
const oct = (n) => { const e = 1 / (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2])); let x = n[0] * e, z = n[2] * e; if (n[1] < 0) { const q = x; x = (1 - Math.abs(z)) * Math.sign(q || 1); z = (1 - Math.abs(q)) * Math.sign(z || 1); } return [Math.round((x * 0.5 + 0.5) * 255), Math.round((z * 0.5 + 0.5) * 255)]; };
const GM = { grass: 2, litter: 1, dirt: 3, gravel: 3, asphalt: 3 }, LEAF = [6, 5, 7, 5, 6, 7, 7, 7, 7, 5, 5, 7], DENS = [0.42, 0.45, 0.42, 0.5, 0.42, 0.7, 1.0, 0.9, 0.5, 0.45, 1.2, 0.4];
let R; function trace(o, d, noLeaves) {
  const leafAt = new Map(); let t = 0.02, x, y, z; const max = 70;
  while (t < max) { // short steps are enough: trunks are found analytically inside each step
    const dt = t < 6 ? 0.25 : t < 20 ? 0.5 : 1; x = o[0] + d[0] * t; y = o[1] + d[1] * t; z = o[2] + d[2] * t; if (y > 24) return [0, max];
    const g = ground(x, z); if (y <= g) return shore(x, z) < 0 ? [9, t, [0, 1, 0]] : [GM[surface(x, z)], t, groundNormal(x, z)];
    let hit = null; for (const q of treesNear(x, z)) {
      const h = y - q.y; if (h > q.h || h < 0) continue; const ax = o[0] - q.x, az = o[2] - q.z, r = q.tr * (1 - 0.7 * h / q.h), a = d[0] * d[0] + d[2] * d[2], b = ax * d[0] + az * d[2], c = ax * ax + az * az - r * r, D = b * b - a * c;
      if (a > 1e-6 && D > 0) { const s = (-b - Math.sqrt(D)) / a; if (s > t - dt && s <= t + dt && s > 0.01 && (!hit || s < hit[1])) { const nx = o[0] + d[0] * s - q.x, nz = o[2] + d[2] * s - q.z, l = Math.hypot(nx, nz); hit = [4, s, [nx / l, 0, nz / l]]; } }
      if (h > q.base) { const m = (q.base + q.h) / 2, e = ((x - q.x) / q.r) ** 2 + ((z - q.z) / q.r) ** 2 + ((h - m) / (q.h - m)) ** 2; if (e < 1) { if (!noLeaves && R() < 1 - Math.exp(-DENS[q.k] * dt)) { const n = [(x - q.x) / q.r + R() - 0.5, (h - m) / (q.h - m) * 0.7 + 0.35 + R() - 0.5, (z - q.z) / q.r + R() - 0.5], l = Math.hypot(...n); const s = [LEAF[q.k], t, n.map((v) => v / l)]; if (!hit || s[1] < hit[1]) hit = s; } else if (noLeaves && R() < 1 - Math.exp(-0.05 * dt)) { const n = [R() - 0.5, R() - 0.2, R() - 0.5], l = Math.hypot(...n); hit = hit || [4, t, n.map((v) => v / l)]; } } }
    } if (hit) return hit; t += dt;
  } return [0, max];
}
for (const h of process.argv.length > 2 ? process.argv.slice(2).map((n) => holes[n - 1]) : holes) {
  const PG = grid(h), N = PG.nx * PG.nz * LY.length, out = new Uint8Array(N * RAYS * 4), t0 = Date.now(); let k = 0, open = 0, up = 0; R = rng(99);
  LY.forEach((ly, l) => { for (let j = 0; j < PG.nz; j++) for (let i = 0; i < PG.nx; i++) {
    let x = PG.x0 + i * PG.s, z = PG.z0 + j * PG.s; for (const q of treesNear(x, z)) { const d = Math.hypot(q.x - x, q.z - z); if (d < q.tr + 0.12) { x = q.x + (x - q.x) / (d || 1) * (q.tr + 0.25); z = q.z + (z - q.z) / (d || 1) * (q.tr + 0.25); } }
    const o = [x, ground(x, z) + ly, z], edge = l === 1 && (!i || !j || i === PG.nx - 1 || j === PG.nz - 1);
    for (const d of dirs) { const h = trace(o, d, false), b = h[0] >= 5 && h[0] <= 7 ? trace(o, d, true)[0] : h[0]; const n = h[2] ? oct(h[2]) : [128, 128]; if (edge && d[1] > 0) { up++; if (!h[0]) open++; } out[k++] = Math.round(Math.log(h[1] / 0.1) / Math.log(700) * 255) & 255; out[k++] = h[0] | (b << 4); out[k++] = n[0]; out[k++] = n[1]; }
  } });
  PG.open = Math.round(open / up * 100) / 100; // how much of the sky the outermost probes see, for everything beyond them
  console.log('hole', h.n, PG.nx, 'x', PG.nz, 'at', PG.s, 'm, open', PG.open, Date.now() - t0, 'ms'); pack(fileURLToPath(new URL(`../../site/course/data/light/${h.n}.json`, import.meta.url)), { rays: out }, PG);
}
