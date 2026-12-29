// Hole 13 and what surrounds it, in real metres (x east, z south). Deterministic, no rendering:
// the game, the offline light bake and the tests all build exactly the same wood.
import { PONDS, GRAVEL, ASPHALT, ROADS, WOODS, HEDGES, AVENUE } from './osm.js';
export const WATER_Y = -0.75, TEES = { white: 'White', yellow: 'Yellow', red: 'Red' };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function segDist(p, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return [Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t), t]; }
export function along(line, p) { let best = { d: 1e9, s: 0 }, L = 0; for (let i = 1; i < line.length; i++) { const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), [d, t] = segDist(p, line[i - 1], line[i]); if (d < best.d) best = { d, s: L + t * l, i }; L += l; } best.L = L; return best; }
export function pointAt(line, s) { for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === line.length - 1) { const t = Math.max(0, Math.min(1, s / l)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } s -= l; } }
export function inside(poly, x, z) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) r = !r; } return r; }

// --- The hole --------------------------------------------------------------------------------
// Basket: club map registered to OpenStreetMap (good to about 5 m). Tees: on the club map's line
// at the official lengths; OpenStreetMap has no surveyed point for this hole.
const B = [-87.3, -143.3], U = [0.4037, 0.9149], LEN = { white: 68, yellow: 52, red: 37 }, at = (d, s = 0) => [B[0] + U[0] * d - U[1] * s, B[1] + U[1] * d + U[0] * s];
export const holes = [{ n: 13, basket: B, m: LEN, par: { white: 3, yellow: 3, red: 3 }, tee: {}, route: {} }], hole = holes[0];
const bow = (d) => 1.1 * Math.sin(Math.PI * Math.min(1, d / 68)) * (d > 0 ? 1 : 0);              // the trail is never a ruler line
for (const t in LEN) { hole.tee[t] = at(LEN[t], bow(LEN[t]) * 0.4); const r = [hole.tee[t]]; for (let d = LEN[t] - 8; d > 4; d -= 8) r.push(at(d, bow(d))); r.push(B); hole.route[t] = r; }
export const log = { a: at(21.5, 3.6), b: at(20.2, -3.4), r: 0.17 };                               // fallen trunk drawn on the club map
export const nextTee = [-102, -139];                                                                // towards 14, up by the gravel path
export const WOODSX = WOODS;
export const mandos = [], ponds = PONDS, gravel = GRAVEL, asphalt = ASPHALT, roads = ROADS;
export const trails = [hole.route.white, [at(68), at(74, -1), at(84, 3)], [B, [-93, -141.5], [-99, -139.5], [-106, -139]], [at(52), at(50, 5), at(46, 9), at(42, 15)]];
const pondBox = ponds.map((p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]);
export function shore(x, z) { let best = 99; ponds.forEach((p, k) => { const b = pondBox[k]; if (x < b[0] - 24 || x > b[1] + 24 || z < b[2] - 24 || z > b[3] + 24) return; let d = 99; for (let i = 0, j = p.length - 1; i < p.length; j = i++) d = Math.min(d, segDist([x, z], p[j], p[i])[0]); best = Math.min(best, inside(p, x, z) ? -d : d); }); return best; }
export const inWood = (x, z) => WOODS.some((w) => inside(w, x, z));
export function outOfBounds(n, x, z) { // the gravel path west of the hole is dotted as OB up to the bend by hole 12's basket
  if (shore(x, z) < 0) return 'water';
  if (z > -108 && z < 20) { const l = GRAVEL[0]; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if ((a[1] - z) * (b[1] - z) <= 0 && x < a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + 1.2) return 'line'; } }
  return '';
}

// --- Ground ----------------------------------------------------------------------------------
export const GRID = { x0: -230, z0: -330, w: 361, h: 401, n: 1 };
export const heights = new Float32Array(GRID.w * GRID.h);
const trailD = (x, z) => Math.min(...trails.map((t) => along(t, [x, z]).d));
function raw(x, z) { // Nearly flat. No elevation data could be reached, so the small rises are a guess.
  let y = (noise(x / 58 + 7, z / 58 + 3) - 0.5) * 1.5 + (noise(x / 19 + 1, z / 19) - 0.5) * 0.4 + (noise(x / 5, z / 5) - 0.5) * 0.1; if (y < -0.2) y = -0.2 + (y + 0.2) * 0.25;
  const d = shore(x, z); if (d < 18) y = y * smooth(2, 18, d) - 0.35 * (1 - smooth(2, 18, d)); if (d < 2.2) y = Math.min(y, -0.35 - 1.5 * smooth(2.2, -3.5, d));
  if (x > -125 && x < -30 && z < -40 && z > -170) y -= 0.09 * smooth(1.6, 0.2, trailD(x, z));      // trodden trail
  return y;
}
for (let j = 0; j < GRID.h; j++) for (let i = 0; i < GRID.w; i++) heights[j * GRID.w + i] = raw(GRID.x0 + i, GRID.z0 + j);
export function ground(x, z) { const u = Math.max(0, Math.min(GRID.w - 1.001, x - GRID.x0)), v = Math.max(0, Math.min(GRID.h - 1.001, z - GRID.z0)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * GRID.w + i; return (heights[k] * (1 - f) + heights[k + 1] * f) * (1 - g) + (heights[k + GRID.w] * (1 - f) + heights[k + GRID.w + 1] * f) * g; }
export function groundNormal(x, z) { const a = (ground(x - 0.6, z) - ground(x + 0.6, z)) / 1.2, b = (ground(x, z - 0.6) - ground(x, z + 0.6)) / 1.2, l = Math.hypot(a, 1, b); return [a / l, 1 / l, b / l]; }

// --- Trees -----------------------------------------------------------------------------------
// k = tree kind in data/trees.json. The outlines of the woods and hedges are mapped; the single
// stems inside them are not, so their positions are generated at the density seen in photos.
export const KIND = [ // [name, crown radius / height, crown base / height, trunk radius / height, height range]
  ['ash pole', 0.13, 0.5, 0.0062, 11, 15], ['oak pole', 0.15, 0.45, 0.0068, 9.5, 13], ['maple pole', 0.14, 0.44, 0.0064, 9, 13.5], ['oak', 0.36, 0.24, 0.0150, 11, 15], ['ash', 0.42, 0.2, 0.0175, 12, 16],
  ['hazel', 0.5, 0.18, 0.012, 2.6, 4.6], ['hawthorn', 0.75, 0.0, 0.02, 3.4, 5.2], ['poplar', 0.085, 0.09, 0.009, 17, 21], ['sapling', 0.3, 0.3, 0.007, 1.8, 3.6],
];
export const trees = [];
{
  const R = rng(1313), cell = new Map(), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`, paths = [...GRAVEL, ...ASPHALT];
  const free = (x, z, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cell.get(key(x + i * 4, z + j * 4)) || []) if (Math.hypot(t.x - x, t.z - z) < d) return false; return true; };
  const add = (k, x, z, o = {}) => { const [, cr, cb, tr, a, b] = KIND[k], h = o.h || a + (b - a) * R(), t = { k, x, z, y: ground(x, z), h, yaw: R() * 6.2832, ph: R(), lean: (R() - 0.5) * (k < 3 ? (R() < 0.12 ? 0.3 : 0.11) : 0.04), r: cr * h, base: cb * h, tr: tr * h, kind: k === 5 || k === 6 || k === 8 ? 'bush' : k === 1 || k === 3 ? 'oak' : 'ash' }; trees.push(t); const q = key(x, z); if (!cell.has(q)) cell.set(q, []); cell.get(q).push(t); return t; };
  const clear = (x, z) => { const a = along(hole.route.white, [x, z]), b = Math.hypot(x - B[0], z - B[1]); return Math.min(a.d - (1.75 + 0.55 * noise(a.s / 7, 3)), b - 3.4, ...Object.values(hole.tee).map((t) => Math.hypot(x - t[0], z - t[1]) - 2.2), ...trails.slice(1).map((t) => along(t, [x, z]).d - 1.0)); };
  const near = (x, z) => along(hole.route.white, [x, z]).d;
  for (const w of WOODS) { // stems
    const x0 = Math.min(...w.map((p) => p[0])), x1 = Math.max(...w.map((p) => p[0])), z0 = Math.min(...w.map((p) => p[1])), z1 = Math.max(...w.map((p) => p[1])), n = (x1 - x0) * (z1 - z0) / 2.4;
    for (let i = 0; i < n; i++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0), d = near(x, z); if (d > 200 || !inside(w, x, z)) continue;
      const c = clear(x, z); if (c < 0 || paths.some((l) => along(l, [x, z]).d < 2)) continue;
      const edge = !inside(w, x + 5, z) || !inside(w, x - 5, z) || !inside(w, x, z + 5), stand = noise(x / 17 + 3, z / 17);
      if (d < 42) { if (!free(x, z, 1.7 + 1.5 * noise(x / 6, z / 6 + 9))) continue; add(edge && R() < 0.25 && c > 2 ? (R() < 0.5 ? 3 : 4) : stand < 0.42 ? 0 : stand < 0.62 ? 2 : 1, x, z); }
      else { if (!free(x, z, d < 80 ? 4 : 6.5)) continue; add(d < 80 && R() < 0.5 ? (R() * 3) | 0 : R() < 0.5 ? 3 : 4, x, z); }
    }
  }
  for (let i = 0; i < 2600; i++) { // understorey
    const x = -160 + R() * 130, z = -200 + R() * 170, d = near(x, z); if (d > 38 || !inWood(x, z) || clear(x, z) < 0.5) continue; const n = noise(x / 9 + 20, z / 9); if (n < 0.52 || !free(x, z, 1.5)) continue; add(R() < 0.4 && d > 4 ? 5 : 8, x, z);
  }
  for (const h of HEDGES) { const x0 = Math.min(...h.map((p) => p[0])), x1 = Math.max(...h.map((p) => p[0])), z0 = Math.min(...h.map((p) => p[1])), z1 = Math.max(...h.map((p) => p[1])); for (let i = 0; i < 500; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (inside(h, x, z) && free(x, z, 3.2)) add(6, x, z); } }
  for (const [x, z] of AVENUE) add(7, x, z);
  for (const [x, z] of [[-12, -96], [-20, -52], [6, -108], [-28, -132], [-34, -76]]) add(R() < 0.5 ? 3 : 4, x, z);
}
const CELL = 4, cells = new Map(), ck = (i, j) => (i + 500) * 4096 + j + 500, none = [];
for (const t of trees) { const r = Math.max(t.r, t.tr) + 0.5; for (let i = Math.floor((t.x - r) / CELL); i <= (t.x + r) / CELL; i++) for (let j = Math.floor((t.z - r) / CELL); j <= (t.z + r) / CELL; j++) { const k = ck(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); } }
export const treesNear = (x, z) => cells.get(ck(Math.floor(x / CELL), Math.floor(z / CELL))) || none;
export const SH = { n: 5, w: Math.ceil(GRID.w / 5) + 1, h: Math.ceil(GRID.h / 5) + 1 }; let cover = new Float32Array(SH.w * SH.h);
for (const t of trees) if (t.k !== 8 && t.k !== 7) { const i = Math.round((t.x - GRID.x0) / 5), j = Math.round((t.z - GRID.z0) / 5); if (i >= 0 && j >= 0 && i < SH.w && j < SH.h) cover[j * SH.w + i] += Math.PI * t.r * t.r / 25; }
for (let k = 0; k < 2; k++) { const b = cover.slice(); for (let j = 1; j < SH.h - 1; j++) for (let i = 1; i < SH.w - 1; i++) { let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) s += cover[(j + v) * SH.w + i + u]; b[j * SH.w + i] = s / 9; } cover = b; }
export const shelterGrid = cover.map((v) => Math.min(1, v * 1.15));
export function shelter(x, z) { const u = Math.max(0, Math.min(SH.w - 1.01, (x - GRID.x0) / 5)), v = Math.max(0, Math.min(SH.h - 1.01, (z - GRID.z0) / 5)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * SH.w + i, c = shelterGrid; return (c[k] * (1 - f) + c[k + 1] * f) * (1 - g) + (c[k + SH.w] * (1 - f) + c[k + SH.w + 1] * f) * g; }
/** gravel, asphalt, dirt (worn trail), litter (wood floor) or grass */
export function surface(x, z) { for (const l of [...asphalt, ...roads]) if (along(l, [x, z]).d < 1.4) return 'asphalt'; for (const l of gravel) if (along(l, [x, z]).d < 1.1) return 'gravel'; if (Math.hypot(x - B[0], z - B[1]) < 2.6 || trailD(x, z) < 0.75) return 'dirt'; return inWood(x, z) ? 'litter' : 'grass'; }
