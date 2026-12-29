// Turns the map into metres: terrain, trees, holes, rules geometry. No rendering, so tests can use it.
import { MAP, TREES, HOLES, MANDOS, PONDS, GRAVEL, ASPHALT, ROADS, OB } from './mapdata.js';

export const S = 0.2323;                       // metres per map pixel, fitted to the official hole lengths
export const X = (px) => (px - MAP.w / 2) * S, Z = (py) => (py - MAP.h / 2) * S;
export const PX = (x) => x / S + MAP.w / 2, PY = (z) => z / S + MAP.h / 2;
export const WATER_Y = -0.75;
export const TEES = { white: 'White', yellow: 'Yellow', red: 'Red' };

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Points along an SVG path made of M, L, C and Z, in metres. */
export function pathPoints(d, step = 14) {
  const n = d.match(/[MLCZ]|-?[\d.]+/g), out = []; let i = 0, c = '', x = 0, y = 0;
  while (i < n.length) {
    if (/[MLCZ]/.test(n[i])) c = n[i++];
    if (c === 'Z') continue;
    if (c === 'C') {
      const [a, b, e, f, g, h] = n.slice(i, i += 6).map(Number), k = Math.ceil(Math.hypot(g - x, h - y) / step);
      for (let j = 1; j <= k; j++) { const t = j / k, s = 1 - t; out.push([X(s ** 3 * x + 3 * s * s * t * a + 3 * s * t * t * e + t ** 3 * g), Z(s ** 3 * y + 3 * s * s * t * b + 3 * s * t * t * f + t ** 3 * h)]); }
      x = g; y = h;
    } else { x = +n[i++]; y = +n[i++]; out.push([X(x), Z(y)]); }
  }
  return out;
}
export function segDist(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return [Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t), t];
}
/** Nearest point on a polyline: { d: distance, s: length along it, L: total length }. */
export function along(line, p) {
  let best = { d: 1e9, s: 0 }, L = 0;
  for (let i = 1; i < line.length; i++) {
    const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), [d, t] = segDist(p, line[i - 1], line[i]);
    if (d < best.d) best = { d, s: L + t * l, i }; L += l;
  }
  best.L = L; return best;
}
export function pointAt(line, s) {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= l || i === line.length - 1) { const t = Math.max(0, Math.min(1, s / l)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    s -= l;
  }
}

// --- Holes ---------------------------------------------------------------------------------
function curve(p) {                                   // same smoothing as the club map
  const q = [p[0]];
  if (p.length === 2) return p;
  for (let i = 1; i < p.length - 1; i++) {
    const c = p[i], n = p[i + 1], e = i === p.length - 2 ? n : [(c[0] + n[0]) / 2, (c[1] + n[1]) / 2], o = q[q.length - 1];
    for (let k = 1; k <= 10; k++) { const u = k / 10; q.push([0, 1].map((j) => (1 - u) ** 2 * o[j] + 2 * u * (1 - u) * c[j] + u * u * e[j])); }
  }
  return q;
}
const lineLength = (l) => l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
export const holes = HOLES.map((h) => {
  const w = (p) => [X(p[0]), Z(p[1])], o = { n: h.n, basket: w(h.basket), dz: h.dz && w(h.dz), tee: {}, route: {}, m: h.m, par: {} };
  for (const t of Object.keys(TEES)) {
    o.par[t] = t === 'white' ? h.parWhite ?? h.par : h.par;
    let p = [h.tee[t], ...(h.via?.[t] ?? []), h.basket].map(w);
    // The map is a drawing: slide the tee along its own line until the hole has its official length.
    for (let k = 0; k < 12; k++) {
      const err = h.m[t] - lineLength(curve(p)), d = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
      p[0] = [p[0][0] - (p[1][0] - p[0][0]) / d * err * 0.9, p[0][1] - (p[1][1] - p[0][1]) / d * err * 0.9];
    }
    o.tee[t] = p[0]; o.route[t] = curve(p);
  }
  return o;
});
export const mandos = MANDOS.map(([hole, x, y, a]) => {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
  return { hole, p: [X(x), Z(y)], dir: [c, s], end: [X(x) - c * 45, Z(y) - s * 45] };   // crossing p..end = missed
});

// --- Ponds and paths -----------------------------------------------------------------------
export const ponds = PONDS.map((o) => {
  if (o.path) return pathPoints(o.path, 5);
  const [cx, cy, a, b, r] = o.ellipse, c = Math.cos(r * Math.PI / 180), s = Math.sin(r * Math.PI / 180);
  return Array.from({ length: 48 }, (_, i) => { const t = i / 48 * Math.PI * 2, u = a * Math.cos(t), v = b * Math.sin(t); return [X(cx + u * c - v * s), Z(cy + u * s + v * c)]; });
});
export function inside(poly, x, z) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) r = !r; }
  return r;
}
const pondBox = ponds.map((p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]);
/** Signed distance to the nearest shoreline, negative in water. */
export function shore(x, z) {
  let best = 99;
  ponds.forEach((p, k) => {
    const b = pondBox[k], m = 24; if (x < b[0] - m || x > b[1] + m || z < b[2] - m || z > b[3] + m) return;
    let d = 99; for (let i = 0, j = p.length - 1; i < p.length; j = i++) d = Math.min(d, segDist([x, z], p[j], p[i])[0]);
    best = Math.min(best, inside(p, x, z) ? -d : d);
  });
  return best;
}
export const gravel = GRAVEL.map((d) => pathPoints(d)), asphalt = ASPHALT.map((d) => pathPoints(d)), roads = ROADS.map((d) => pathPoints(d, 30));
export const obLines = OB.map((o) => ({ ...o, line: o.line.map(([x, y]) => [X(x), Z(y)]) }));

/** Is a point out of bounds on this hole? Returns '', 'water' or 'line'. */
export function outOfBounds(n, x, z) {
  if (shore(x, z) < 0) return 'water';
  for (const o of obLines) {
    if (o.holes && !o.holes.includes(n)) continue;
    let best = 1e9, side = 0, off = false;
    for (let i = 1; i < o.line.length; i++) {
      const a = o.line[i - 1], b = o.line[i], [d, t] = segDist([x, z], a, b);
      if (d < best - 1e-9) { best = d; side = Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])); off = (i === 1 && t === 0) || (i === o.line.length - 1 && t === 1); }
    }
    if (o.holes && off) continue;                       // past the end of a painted line
    if (side && side !== o.side) return 'line';
  }
  return '';
}

// --- Terrain -------------------------------------------------------------------------------
export const GRID = { x0: X(0) - 90, z0: Z(0) - 90, n: 1, w: 0, h: 0 };
GRID.w = Math.ceil(MAP.w * S + 180) + 1; GRID.h = Math.ceil(MAP.h * S + 180) + 1;
export const heights = new Float32Array(GRID.w * GRID.h);
function rawHeight(x, z) {
  // The park is close to flat with small rises. Its height is not surveyed here, so this part is invented.
  let y = (noise(x / 62 + 7, z / 62 + 3) - 0.5) * 3.2 + (noise(x / 23 + 1, z / 23) - 0.5) * 0.7 + (noise(x / 7, z / 7) - 0.5) * 0.1;
  if (y < 0) y *= 0.22;                           // no hollows deep enough to hold water outside the ponds
  const d = shore(x, z);
  if (d < 18) y = y * smooth(2, 18, d) + (-0.35) * (1 - smooth(2, 18, d));
  if (d < 2.2) y = Math.min(y, -0.35 - 1.5 * smooth(2.2, -3.5, d));
  return y;
}
for (let j = 0; j < GRID.h; j++) for (let i = 0; i < GRID.w; i++) heights[j * GRID.w + i] = rawHeight(GRID.x0 + i, GRID.z0 + j);
// Level pads under tees and baskets.
for (const h of holes) for (const p of [...Object.values(h.tee), h.basket]) {
  const c = heights[Math.round(p[1] - GRID.z0) * GRID.w + Math.round(p[0] - GRID.x0)];
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    const a = Math.round(p[0] - GRID.x0) + i, b = Math.round(p[1] - GRID.z0) + j, k = b * GRID.w + a;
    const f = smooth(4.4, 2, Math.hypot(GRID.x0 + a - p[0], GRID.z0 + b - p[1])); heights[k] += (c - heights[k]) * f;
  }
}
export function ground(x, z) {
  const u = Math.max(0, Math.min(GRID.w - 1.001, x - GRID.x0)), v = Math.max(0, Math.min(GRID.h - 1.001, z - GRID.z0)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * GRID.w + i;
  return (heights[k] * (1 - f) + heights[k + 1] * f) * (1 - g) + (heights[k + GRID.w] * (1 - f) + heights[k + GRID.w + 1] * f) * g;
}
export function groundNormal(x, z) {
  const a = (ground(x - 0.6, z) - ground(x + 0.6, z)) / 1.2, b = (ground(x, z - 0.6) - ground(x, z + 0.6)) / 1.2, l = Math.hypot(a, 1, b);
  return [a / l, 1 / l, b / l];
}

// --- Trees ---------------------------------------------------------------------------------
/** kind: oak, ash, birch or bush. r = canopy radius, h = height, base = lowest foliage, tr = trunk radius. */
export const trees = [];
{
  const R = rng(1918), hard = [...gravel, ...asphalt, ...roads];
  const clear = (x, z) => {
    let d = 99;
    for (const h of holes) {
      const b = h.basket; d = Math.min(d, Math.hypot(b[0] - x, b[1] - z) - 2.6);
      for (const t of Object.keys(TEES)) { d = Math.min(d, along(h.route[t], [x, z]).d); }
    }
    return d;
  };
  const mandoAt = (x, z) => mandos.some((m) => Math.hypot(m.p[0] - x, m.p[1] - z) < 0.5);
  const add = (px, py, pr, force) => {
    let x = X(px), z = Z(py), r = pr * S; const k = R();
    if (shore(x, z) < 1.2) return;
    if (!force) { for (const l of hard) if (along(l, [x, z]).d < 1.7) return; }
    const d = clear(x, z);
    if (!force && d < 1.9) return;
    r = Math.max(force ? 1.6 : 1.1, Math.min(r, Math.max(1.3, d - 1.1)));
    const kind = r < 1.9 && !force ? (k < 0.45 ? 'bush' : 'birch') : pr > 27 ? (k < 0.62 ? 'oak' : 'ash') : k < 0.42 ? 'ash' : k < 0.72 ? 'oak' : 'birch';
    const full = pr * S, h = kind === 'bush' ? 1.6 + r * 0.9 : Math.min(21, 5.2 + full * 1.55 + k * 2.2) * (kind === 'birch' ? 1.12 : 1);
    trees.push({ x, z, y: 0, r, h, kind, base: kind === 'bush' ? 0 : Math.max(1.9, h * (0.17 + 0.1 * R())), tr: kind === 'bush' ? 0.05 : 0.07 + full * 0.036 * (kind === 'birch' ? 0.75 : 1), v: (R() * 97) | 0, mando: mandoAt(x, z) });
  };
  for (const [x, y, r] of TREES) add(x, y, r);
  // Every mandatory sign hangs on a tree: make sure there is one.
  for (const m of mandos) {
    const near = trees.reduce((a, t) => { const d = Math.hypot(t.x - m.p[0], t.z - m.p[1]); return d < a[0] ? [d, t] : a; }, [3.5, null])[1];
    if (near) { near.x = m.p[0]; near.z = m.p[1]; near.mando = true; } else add(PX(m.p[0]), PY(m.p[1]), 12, true);
  }
  for (const t of trees) t.y = ground(t.x, t.z);
}
// Buckets for collision tests.
const CELL = 8, cells = new Map(), key = (i, j) => i * 4096 + j;
for (const t of trees) for (let i = Math.floor((t.x - t.r - 1) / CELL); i <= (t.x + t.r + 1) / CELL; i++) for (let j = Math.floor((t.z - t.r - 1) / CELL); j <= (t.z + t.r + 1) / CELL; j++) {
  const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t);
}
const none = [];
export const treesNear = (x, z) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || none;

// How sheltered each spot is (0 open lawn, 1 dense wood), from canopy cover blurred over about 12 m.
const SH = 6, shW = Math.ceil(GRID.w / SH) + 1, shH = Math.ceil(GRID.h / SH) + 1; let cover = new Float32Array(shW * shH);
for (const t of trees) if (t.kind !== 'bush') cover[Math.round((t.z - GRID.z0) / SH) * shW + Math.round((t.x - GRID.x0) / SH)] += Math.PI * t.r * t.r / (SH * SH);
for (let k = 0; k < 3; k++) { const b = cover.slice(); for (let j = 1; j < shH - 1; j++) for (let i = 1; i < shW - 1; i++) { let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) s += cover[(j + v) * shW + i + u]; b[j * shW + i] = s / 9; } cover = b; }
export function shelter(x, z) {
  const u = Math.max(0, Math.min(shW - 1.01, (x - GRID.x0) / SH)), v = Math.max(0, Math.min(shH - 1.01, (z - GRID.z0) / SH)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * shW + i;
  return Math.min(1, ((cover[k] * (1 - f) + cover[k + 1] * f) * (1 - g) + (cover[k + shW] * (1 - f) + cover[k + shW + 1] * f) * g) * 1.1);
}
/** What the ground is made of: 'asphalt', 'gravel', 'fairway' or 'rough'. */
export function surface(x, z) {
  for (const l of roads) if (along(l, [x, z]).d < 2.9) return 'asphalt';
  for (const l of asphalt) if (along(l, [x, z]).d < 1.3) return 'asphalt';
  for (const l of gravel) if (along(l, [x, z]).d < 1.1) return 'gravel';
  return shelter(x, z) > 0.6 ? 'rough' : 'fairway';
}
