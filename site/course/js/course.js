// The park and its eighteen holes, in real metres (x east, z south). Deterministic, no rendering:
// the game, the offline light bake and the tests all build exactly the same course.
import { PONDS, GRAVEL, ASPHALT, ROADS, AVENUE } from './osm.js'; import { HOLES, MANDOS, LAKE, OB, BENCHES, GATE, STONES, MOUNDS } from './holes.js'; import { LAND, WOODS, TALL, TRUNKS, YOUNG, CROWNS } from './city.js'; import { SEEN, THINGS, STUMPS } from './seen.js'; import { FILMED, VIEWS, LOGS, CUT, FOUND } from './filmed.js'; import { HOUSES, BENCHES as SEATS } from './near.js';
export const TEES = { white: 'White', yellow: 'Yellow', red: 'Red' };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function segDist(p, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return [Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t), t]; }
export function along(line, p) { let best = { d: 1e9, s: 0 }, L = 0; for (let i = 1; i < line.length; i++) { const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), [d, t] = segDist(p, line[i - 1], line[i]); if (d < best.d) best = { d, s: L + t * l, i }; L += l; } best.L = L; return best; }
export function pointAt(line, s) { for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === line.length - 1) { const t = Math.max(0, Math.min(1, s / l)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } s -= l; } }
export function inside(poly, x, z) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) r = !r; } return r; }

// --- The holes -------------------------------------------------------------------------------
// Where every tee and basket comes from, and how sure it is: tools/course/place-holes.mjs.
/** Bounds of a line with some room around it, and whether a spot is inside. */
const box = (l, m = 0) => { const x = l.map((p) => p[0]), z = l.map((p) => p[1]); return [Math.min(...x) - m, Math.max(...x) + m, Math.min(...z) - m, Math.max(...z) + m]; }, within = (b, x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3];
const xz = (l) => l.split(' ').map((p) => p.split(',').map(Number)), flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** A straight hole still bows a little: a trail is never a ruler line. */
function straight(t, b) { const L = flat(t, b), u = [(t[0] - b[0]) / L, (t[1] - b[1]) / L], r = [t]; for (let d = L - 8; d > 4; d -= 8) { const s = 1.1 * Math.sin(Math.PI * d / L); r.push([b[0] + u[0] * d - u[1] * s, b[1] + u[1] * d + u[0] * s]); } r.push(b); return r; }
/** Passes near each bend, the way the club map draws it. */
function bent(p) { const q = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const c = p[i], n = p[i + 1], e = i === p.length - 2 ? n : [(c[0] + n[0]) / 2, (c[1] + n[1]) / 2], o = q.at(-1); for (let k = 1; k <= 8; k++) { const u = k / 8; q.push([0, 1].map((j) => (1 - u) ** 2 * o[j] + 2 * u * (1 - u) * c[j] + u * u * e[j])); } } return q; }
/** Metres a basket stands higher than usual, from the owner's photos: 8 and 18 on a plinth, 14 a little low. All of it is measured by eye. */
const RAISED = { 8: 0.92, 14: -0.2, 18: 0.92 };
/** That plinth: a box of black plywood that narrows upwards. Its height and half its width at the ground and at the top, by eye from the same photos. */
export const PLINTH = { h: 1.25, low: 0.375, top: 0.24 };
/** Where a hole ends: the spot of its basket and the lines there. at: summer first, then winter where the club moves it. */
const ends = (h) => [h.basket, h.winter].filter(Boolean).map((b) => ({ basket: b, route: Object.fromEntries(Object.keys(TEES).map((t) => [t, h.via[t] ? bent([h.tee[t], ...h.via[t], b]) : straight(h.tee[t], b)])) }));
export const holes = HOLES.map((h) => { const at = ends(h); return { n: h.n, at, ...at[0], up: RAISED[h.n] || 0, m: h.m, dz: h.dz, survey: h.survey, tee: h.tee, par: { white: h.parWhite ?? h.par, yellow: h.par, red: h.par } }; });
/** From November to March the baskets of 4, 14 and 15 stand elsewhere. Moves them to where they are in that month, 1 to 12, and says whether it had to; the park itself is made for both. */
export const wintry = (month) => month > 10 || month < 4; export let winter = false; export function season(month) { if (wintry(month) === winter) return false; winter = !winter; for (const h of holes) if (h.at[1]) Object.assign(h, h.at[+winter]); return true; }
/** Every spot a basket of this hole can stand on, and every line to it. */
const spotsOf = (h) => h.at.map((a) => a.basket), linesOf = (h) => h.at.flatMap((a) => Object.values(a.route));
/** The hole being played. The park is one piece; this only says which part of it counts. */
export let hole = holes[12]; export function setHole(n) { hole = holes[n - 1]; }
export const next = (h) => holes[h.n % 18];
/** The way to play from a spot, as a heading: at the basket, or along the fairway while there is a bend to come. */
export function ahead(h, tee, p) { if (toGate(h, p)?.d > 4) return Math.atan2(gate.p[1] - p[1], gate.p[0] - p[0]); const l = h.route[tee], a = along(l, p), bends = l.some((q) => along(l, q).s > a.s && segDist(q, p, h.basket)[0] > 3), t = bends && a.d < 25 ? pointAt(l, Math.min(a.L, a.s + 45)) : h.basket; return Math.atan2(t[1] - p[1], t[0] - p[0]); }
/** Crossing from p to end is a miss: the disc went past the tree on the wrong side. */
export const mandos = MANDOS.map(([n, x, z, a]) => { const d = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]; return { hole: n, p: [x, z], dir: d, end: [x - d[0] * 45, z - d[1] * 45] }; });
/** The gate on hole 8: planks nailed to a tree on the left and one on the right, and a plank across the top, 3 to 4 m up, as the owner describes it; its shape from a video. bars: [across, height] of both ends of each plank. Passing outside a tree or over the top is a miss. */
export const gate = (() => { const [x, z] = GATE, l = holes[7].route.white, a = along(l, GATE), p = pointAt(l, a.s - 1), q = pointAt(l, a.s + 1), w = Math.atan2(q[1] - p[1], q[0] - p[0]), to = (u) => [x - Math.sin(w) * u, z + Math.cos(w) * u], half = 2.15, [L, R] = [-half, half].map(to), out = (u) => [-Math.sin(w) * u, Math.cos(w) * u];
  mandos.push({ hole: 8, gate: true, p: L, dir: out(1), end: to(-46) }, { hole: 8, gate: true, p: R, dir: out(-1), end: to(46) }, { hole: 8, gate: true, p: L, dir: out(1), end: R, over: 3.75 });
  return { n: 8, p: GATE, a: w, to, half, bars: [[-half, 0, -half, 3.1], [half, 0, half, 3.1], [-2.6, 2.8, -1.3, 3.95], [2.5, 2.8, 0.95, 3.95], [-1.45, 4, 1.05, 4]] }; })();
/** Metres to the gate and how far a spot is off to its side, as long as a throw from there still has to go through it. */
export const toGate = (h, p) => { if (h.n !== gate.n) return null; const c = Math.cos(gate.a), s = Math.sin(gate.a), x = gate.p[0] - p[0], z = gate.p[1] - p[1]; return x * c + z * s > 0 ? { d: Math.hypot(x, z), side: Math.abs(z * c - x * s) } : null; };
const h13 = holes[12], B = h13.basket, U = [0.4037, 0.9149], at = (d, s = 0) => [B[0] + U[0] * d - U[1] * s, B[1] + U[1] * d + U[0] * s];
/** From metres ahead of a tee and to the right of its line, or of the basket when from is no tee, to a spot in the park. */
export const photo = (n, from) => {
  const h = holes[n - 1], l = h.route[from] || h.route.white, L = along(l, l.at(-1)).L, way = (s) => { const p = pointAt(l, Math.max(0, s - 2)), q = pointAt(l, Math.min(L, s + 2)); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
  return { h, way, L, to: ([d, e]) => { const s = d + (h.route[from] ? 0 : L), m = Math.max(0, Math.min(L, s)), o = pointAt(l, m), a = way(m), c = Math.cos(a), k = Math.sin(a); return [o[0] + c * (s - m) - k * e, o[1] + k * (s - m) + c * e]; } };
}, thing = (k) => { const [n, from, ...l] = THINGS[k]; return l.map(photo(n, from).to); };
/** The grey cabinet and the bench on hole 1, and those of OpenStreetMap and of the club map, where no other stands within 12 m: neither says which way they face, so towards the nearest line of play. */
export const bench = (() => { const [p, q] = thing('bench'); return { p, a: Math.atan2(q[1] - p[1], q[0] - p[0]) }; })(), cabinet = thing('cabinet')[0], benches = [bench, ...[...SEATS, ...FOUND.seats, ...BENCHES.filter((p) => [bench.p, ...SEATS, ...FOUND.seats].every((q) => flat(p, q) > 12))].map((p) => { const q = holes.flatMap((h) => Object.values(h.route)).map((l) => { const a = along(l, p); return [a.d, pointAt(l, a.s)]; }).sort((a, b) => a[0] - b[0])[0][1]; return { p, a: Math.atan2(q[1] - p[1], q[0] - p[0]) }; })];
/** Cut trunks. */
export const stumps = [...STUMPS.map(([n, from, p, r, h]) => ({ p: photo(n, from).to(p), r, h })), ...CUT.map(([p, r, h]) => ({ p, r, h }))];
/** Trunks on the ground. */
export const logs = LOGS.map(([a, b, r]) => ({ a, b, r, up: r, is: 'trunk' }));
/** What a disc bounces off besides trees: a round bar from a to b, its radius, how high its middle is (at b: to, if that differs), and what the game says it hit. The bench counts as one along its seat. */
/** Picnic tables and bins, and the pile of branches on hole 12, which a disc feels as a thick trunk. */
export const tables = FOUND.tables, bins = FOUND.bins, pile = FOUND.pile;
export const bars = [...logs, { a: pile[0], b: pile[1], r: 0.45, up: 0.4, is: 'trunk' }, ...tables.map(([x, z, a]) => ({ a: [x - Math.sin(a) * 0.8, z + Math.cos(a) * 0.8], b: [x + Math.sin(a) * 0.8, z - Math.cos(a) * 0.8], r: 0.3, up: 0.5, is: 'bench' })), ...bins.map((p) => ({ a: p, b: p, r: 0.25, up: 0, to: 0.7, is: 'bench' })), ...benches.map(({ p, a }) => ({ a: [p[0] - Math.sin(a) * 0.75, p[1] + Math.cos(a) * 0.75], b: [p[0] + Math.sin(a) * 0.75, p[1] - Math.cos(a) * 0.75], r: 0.2, up: 0.45, is: 'bench' })), ...stumps.map(({ p, r, h }) => ({ a: p, b: p, r, up: 0, to: h - r, is: 'trunk' })), ...gate.bars.map(([u, up, v, to]) => ({ a: gate.to(u), b: gate.to(v), r: 0.08, up, to, is: 'planks' }))];
/** Rows of stones along two ponds. A picture only: a disc does not feel them. */
export const stones = STONES;
/** Lamps along the road past holes 2 and 3. Photos show three, all on its far side, and 26 m from one to the next fits all three. The rest of the row is assumed. */
export const lamps = (() => { const l = ROADS[0], L = along(l, l.at(-1)).L, s0 = along(l, thing('lamp')[0]).s % 26, out = []; for (let s = s0; s < L; s += 26) { const p = pointAt(l, s), q = pointAt(l, Math.min(L, s + 1)), o = pointAt(l, Math.max(0, s - 1)), a = Math.atan2(q[1] - o[1], q[0] - o[0]); out.push([p[0] - Math.sin(a) * 3.4, p[1] + Math.cos(a) * 3.4]); } return out; })();
/** Half the width kept free of trunks, in metres. Estimates: narrow where a hole runs through a mapped wood. */
const WIDE = { 6: 3.4, 8: 2.2, 10: 3.8, 12: 2.8, 14: 2.4 }, WOODED = [6, 8, 12, 14];
export const WOODSX = WOODS, GRID = { x0: -230, z0: -440, w: 481, h: 521, n: 1 };
/** 1 where crowns close up, 2 where they are tall. Every throw and every ray of light asks, so it is worked out once. */
const stand = new Uint8Array(GRID.w * GRID.h);
[...WOODSX.map((p) => [p, 1]), ...TALL.map((p) => [p, 2])].forEach(([p, v]) => { for (let j = 0; j < GRID.h; j++) { const z = GRID.z0 + j, c = []; for (let i = 0, q = p.length - 1; i < p.length; q = i++) if ((p[i][1] > z) !== (p[q][1] > z)) c.push((p[q][0] - p[i][0]) * (z - p[i][1]) / (p[q][1] - p[i][1]) + p[i][0]); c.sort((a, b) => a - b); for (let i = 0; i < c.length; i += 2) for (let x = Math.max(0, Math.ceil(c[i] - GRID.x0)); x <= Math.min(GRID.w - 1, c[i + 1] - GRID.x0); x++) stand[j * GRID.w + x] = v; } });
const woodAt = (x, z) => { const i = Math.round(x - GRID.x0), j = Math.round(z - GRID.z0); return i >= 0 && j >= 0 && i < GRID.w && j < GRID.h ? stand[j * GRID.w + i] : 0; };
export const ponds = [...PONDS, xz(LAKE)], gravel = GRAVEL, asphalt = ASPHALT, roads = ROADS, ROAD = 1.5; // half the width of the long road past holes 2, 3 and 9, from the video
/** Under the trees of these holes the photos show mown grass and single trees, not a wood floor: [metres to the basket where it begins, how far it reaches to both sides]. By eye. */
const LAWN = { 1: [[99, 30]], 2: [[300, 24], [54, 5.5]], 3: [[120, 18]], 8: [[44, 13]], 9: [[300, 9]], 10: [[90, 5]], 11: [[300, 26]], 17: [[99, 26]], 18: [[60, 14]] };
export const lawns = holes.flatMap((h) => (LAWN[h.n] || []).flatMap(([from, r], i, all) => linesOf(h).map((q) => { const L = along(q, q.at(-1)).L, e = L - (all[i + 1]?.[0] || 0), l = []; for (let s = Math.max(0, L - from); s < e; s += 4) l.push(pointAt(q, s)); if (l.length) l.push(pointAt(q, e)); return { l, r, cut: e < L, b: l.length && box(l, r) }; }))).filter((q) => q.l.length);
export const mown = (x, z) => lawns.some(({ l, r, b, cut }) => { if (!within(b, x, z)) return false; const a = along(l, [x, z]); return a.d < r && !(cut && a.s > a.L - 0.01); });
/** The trodden part of a line: from the white tee to where it leaves the wood. */
const lane = (n) => { const q = holes[n - 1].route.white, L = along(q, q.at(-1)).L, l = []; let e = 0; for (let s = 0; s <= L && s - e < 14; s += 2) { const p = pointAt(q, s); if (woodAt(...p) && !mown(...p)) e = s; } for (let s = 0; s <= e; s += 2) l.push(pointAt(q, s)); return l; };
/** Tees on a bed of gravel, as the photos show them, and the baskets that stand in a round of sand. [line, half its width] */
export const pads = [...holes.filter((h) => [3, 5, 9, 10, 14, 15].includes(h.n)).flatMap((h) => Object.keys(TEES).filter((t) => t === 'white' || h.n === 15).map((t) => { const p = h.tee[t], q = pointAt(h.route[t], 9), a = Math.atan2(q[1] - p[1], q[0] - p[0]); return [[[p[0] + Math.cos(a) * 1.2, p[1] + Math.sin(a) * 1.2], [p[0] - Math.cos(a) * 3.2, p[1] - Math.sin(a) * 3.2]], 1.6]; })), ...[[9, 2.3], [14, 2.2], [15, 1.4], [17, 2.4]].map(([n, r]) => { const [x, z] = holes[n - 1].at[0].basket; return [[[x - 0.2, z], [x + 0.2, z]], r]; })];
/** Where the grass is left to grow between the mown lanes, from the photos of 5, 7, 9 and 15 and the air pictures of 15. Its outline is an estimate. */
export const MEADOW = [[-72, -262], [-50, -300], [-12, -314], [34, -318], [60, -290], [118, -286], [124, -200], [118, -128], [60, -122], [20, -126], [-20, -140], [-52, -200]];
export const trails = [h13.route.white, [at(68), at(74, -1), at(84, 3)], [B, [-93, -141.5], [-99, -139.5], [-106, -139]], [at(52), at(50, 5), at(46, 9), at(42, 15)], ...WOODED.map(lane)], worn = [trails[0], ...trails.slice(4)]; // worn: the trails throws and feet follow
/** Metres above the sea, as the city measured them. Between the values every 4 m it bends smoothly. */
const metres = Float32Array.from({ length: LAND.w * LAND.h }, (_, k) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; return LAND.low + (A.indexOf(LAND.y[2 * k]) * 64 + A.indexOf(LAND.y[2 * k + 1])) / 50; });
const bow = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export function land(x, z) { const u = Math.max(0, Math.min(LAND.w - 1.001, (x - GRID.x0) / LAND.st)), v = Math.max(0, Math.min(LAND.h - 1.001, (z - GRID.z0) / LAND.st)), i = u | 0, j = v | 0, at = (a, b) => metres[Math.max(0, Math.min(LAND.h - 1, b)) * LAND.w + Math.max(0, Math.min(LAND.w - 1, a))], row = (b) => bow(at(i - 1, b), at(i, b), at(i + 1, b), at(i + 2, b), u - i); return bow(row(j - 1), row(j), row(j + 1), row(j + 2), v - j); }
/** The height above the sea that counts as 0 here, and how high the water stands in each pond: a little under what was measured, so that its shore is dry. */
const SEA = 2.4, pondBox = ponds.map((p) => box(p, 24)); export const pondY = ponds.map((p) => land(...[0, 1].map((a) => p.reduce((s, q) => s + q[a], 0) / p.length)) - SEA - 0.15);
/** The nearest pond: how far its shore is, negative on the water, and how high it stands. */
const pond = (x, z) => { const r = { d: 99, y: -99 }; ponds.forEach((p, k) => { if (!within(pondBox[k], x, z)) return; let d = 99; for (let i = 0, j = p.length - 1; i < p.length; j = i++) d = Math.min(d, segDist([x, z], p[j], p[i])[0]); if (inside(p, x, z)) d = -d; if (d < r.d) { r.d = d; r.y = pondY[k]; } }); return r; };
export const shore = (x, z) => pond(x, z).d;
/** How high the water stands at a spot. On land it is far below everything. */
export const water = (x, z) => { const { d, y } = pond(x, z); return d < 0 ? y : -99; };
export const inWood = (x, z) => woodAt(x, z) > 0;
/** '' in bounds, 'water', or 'line' for on or across a path or painted line that is out for this hole. */
export function outOfBounds(n, x, z) {
  if (shore(x, z) < 0) return 'water';
  for (const { line: l, holes: on, side } of OB) {
    if (on && !on.includes(n)) continue; let d = 1e9, s = 0, off = false;
    for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], [e, t] = segDist([x, z], a, b); if (e < d - 1e-9) { d = e; s = Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])); off = (i === 1 && t === 0) || (i === l.length - 1 && t === 1); } }
    if (!(on && off) && (s !== side || d < 1.2)) return 'line'; // a painted line ends where it ends, the borders of the course do not
  }
  return '';
}

// --- Ground ----------------------------------------------------------------------------------
export const heights = new Float32Array(GRID.w * GRID.h);
const trailBox = trails.map((t) => box(t, 3));
const trailD = (x, z) => { let d = 9; trails.forEach((t, i) => { if (within(trailBox[i], x, z)) d = Math.min(d, along(t, [x, z]).d); }); return d; };
/** Two hills somebody piled up after 2011: at the summer basket of hole 15, and by the path near the red tee of hole 4. Top, half its flat top, foot. The first by the owner (some 2 m) and a height profile (1.4 m), the second by eye. */
export const hills = MOUNDS.map(([x, z, r], i) => ({ x, z, r, h: [1.6, 1.7][i], flat: [1.2, 0.3][i] }));
function raw(x, z) { // The city's ground. Only the last few centimetres are made up: its points stand some 5 m apart.
  let y = land(x, z) - SEA + (noise(x / 5, z / 5) - 0.5) * 0.1;
  const { d, y: w } = pond(x, z); if (d < 18) y = Math.min(y, w + 0.4 - 1.5 * smooth(2.2, -3.5, d) + Math.max(0, d - 2.2) * 0.5); if (d > 0.4 && d < 18) y = Math.max(y, w + 0.12); // the measuring saw the water's surface, not the bottom
  for (const q of hills) { const d = Math.hypot(x - q.x, z - q.z); if (d < q.r) { const f = smooth(q.r, q.flat, d); y += q.h * f + 0.9 * f * (1 - f) * Math.sin(x * 4.1 + 1.3 * Math.sin(z * 2.3)) * Math.sin(z * 3.7 + x); } } // humps and hollows up the sides
  y -= 0.09 * smooth(1.6, 0.2, trailD(x, z));                                                      // trodden trail
  return y * smooth(0, 24, Math.min(x - GRID.x0, z - GRID.z0, GRID.x0 + GRID.w - 1 - x, GRID.z0 + GRID.h - 1 - z)); // flat at the rim, where the plain begins
}
for (let j = 0; j < GRID.h; j++) for (let i = 0; i < GRID.w; i++) heights[j * GRID.w + i] = raw(GRID.x0 + i, GRID.z0 + j);
const level = []; for (const h of holes) for (const t in h.tee) { // Tees are levelled (assumed): a flat mat would stick out of the slopes by 14 cm. Two close together share one level.
  const p = h.tee[t], q = pointAt(h.route[t], 9), L = Math.hypot(q[0] - p[0], q[1] - p[1]), at = (f) => [0, 1].map((i) => p[i] + (q[i] - p[i]) / L * f), a = at(0.4), b = at(-2.9), y = level.find((l) => flat(l.p, p) < 8)?.y ?? raw(...p); level.push({ p, y });
  for (let z = Math.round(p[1]) - 8; z <= p[1] + 8; z++) for (let x = Math.round(p[0]) - 8; x <= p[0] + 8; x++) { const k = (z - GRID.z0) * GRID.w + x - GRID.x0; heights[k] += (y - heights[k]) * smooth(4.5, 2, segDist([x, z], a, b)[0]); }
}
export function ground(x, z) { const u = Math.max(0, Math.min(GRID.w - 1.001, x - GRID.x0)), v = Math.max(0, Math.min(GRID.h - 1.001, z - GRID.z0)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * GRID.w + i; return (heights[k] * (1 - f) + heights[k + 1] * f) * (1 - g) + (heights[k + GRID.w] * (1 - f) + heights[k + GRID.w + 1] * f) * g; }
for (const l of logs) l.up -= Math.max(0, (ground(...l.a) + ground(...l.b)) / 2 - ground((l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2)); // over a hollow a log lies as deep as its middle asks, or a disc slides in below
/** The height a hole's basket stands at. */
export const foot = (h) => ground(...h.basket) + h.up;
/** The way from a basket back to where throws come from. The front of a plinth faces it. */
export const front = (h) => { const [x, z] = h.route.white.at(-2); return Math.atan2(z - h.basket[1], x - h.basket[0]); };
export function groundNormal(x, z) { const a = (ground(x - 0.6, z) - ground(x + 0.6, z)) / 1.2, b = (ground(x, z - 0.6) - ground(x, z + 0.6)) / 1.2, l = Math.hypot(a, 1, b); return [a / l, 1 / l, b / l]; }

// --- Trees -----------------------------------------------------------------------------------
// k = tree kind in data/trees.json. The outlines of the woods, single crowns and the trunks in the city's register are real.
// The other stems in the woods are not mapped, so their positions are generated at the density seen in photos. Heights are
// estimates: the crown map only says where crowns pass some 5 and some 12 m.
export const KIND = [ // [name, crown radius / height, crown base / height, trunk radius / height, height range]
  ['ash pole', 0.13, 0.5, 0.0087, 12, 17], ['oak pole', 0.15, 0.45, 0.0089, 11.5, 16], ['maple pole', 0.14, 0.44, 0.0088, 11.5, 16.5], ['oak', 0.40, 0.3, 0.0147, 12, 17], ['ash', 0.26, 0.34, 0.0133, 12.5, 18],
  ['hazel', 0.5, 0.18, 0.012, 2.6, 4.6], ['hawthorn', 0.6, 0.18, 0.012, 5.4, 7], ['poplar', 0.085, 0.09, 0.009, 17, 21], ['sapling', 0.3, 0.3, 0.007, 1.8, 3.6], ['old tree', 0.37, 0.32, 0.0235, 14, 19], ['ivy', 0.26, 0.22, 0.007, 9, 13], ['birch', 0.29, 0.35, 0.02, 9, 14],
];
export const trees = [];
/** Whether the video shows this spot well enough to say which trees stand there. */
const inView = ({ eye, dir, half, far }, x, z, more = 0) => { const a = x - eye[0], b = z - eye[1], c = Math.cos(dir), s = Math.sin(dir), d = a * c + b * s; return d > 0 && d < far + more && Math.abs(b * c - a * s) < d * half; };
export const inFilm = (x, z) => VIEWS.some((v) => inView(v, x, z)) || FILMED.some((f) => { const a = along(f.way, [x, z]); return a.d < Math.min(f.wide, a.s * 0.9); }); // a camera that looks ahead does not see what stands beside its start
/** The hole whose fairway a spot is nearest to, and how far off it is. Past 60 m nobody asks. */
const spans = holes.map((h) => { const l = linesOf(h); return { h, l, b: box(l.flat(), 60) }; });
export function nearest(x, z) { let r = { d: 99, s: 0, h: null, l: null }; for (const { h, l, b } of spans) if (within(b, x, z)) for (const q of l) { const a = along(q, [x, z]); if (a.d < r.d) r = { d: a.d, s: a.s, h, l: q }; } return r; }
/** Metres of room left between a spot and everything that has to stay free of trunks. */
function clear(x, z) {
  let c = 99; for (const { h, l, b } of spans) if (within(b, x, z)) { c = Math.min(c, ...spotsOf(h).map((b) => Math.hypot(x - b[0], z - b[1]) - 3.4), ...Object.values(h.tee).map((t) => Math.hypot(x - t[0], z - t[1]) - 2.2)); for (const q of l) { const a = along(q, [x, z]); c = Math.min(c, a.d - (h === h13 ? 1.75 + 0.55 * noise(a.s / 7, 3) : (WIDE[h.n] || 5) + 1.1 * noise(a.s / 7, 3 + h.n) - 0.55)); } }
  for (const t of trails.slice(1, 4)) c = Math.min(c, along(t, [x, z]).d - 1); return c;
}
{
  let R = rng(1313); const cell = new Map(), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`, paths = [...GRAVEL, ...ASPHALT, ...ROADS];
  const free = (x, z, d) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const t of cell.get(key(x + i * 4, z + j * 4)) || []) if (Math.hypot(t.x - x, t.z - z) < d) return false; return true; }, onPath = (x, z) => shore(x, z) < 1.5 || paths.some((l) => along(l, [x, z]).d < 2) || roads.some((l) => along(l, [x, z]).d < ROAD + 0.7);
  const add = (k, x, z, h0) => { const [, cr, cb, tr, a, b] = KIND[k], h = h0 || a + (b - a) * R(), t = { k, x, z, y: ground(x, z), h, yaw: R() * 6.2832, ph: R(), lean: (R() - 0.5) * (k < 3 ? (R() < 0.12 ? 0.3 : 0.11) : 0.04), r: cr * h, base: cb * h, tr: tr * h, kind: [5, 6, 8, 10].includes(k) ? 'bush' : [1, 3, 9].includes(k) ? 'oak' : k === 11 ? 'birch' : 'ash' }; trees.push(t); const q = key(x, z); if (!cell.has(q)) cell.set(q, []); cell.get(q).push(t); return t; };
  // Trunks of the register stand where they stand, unless the drawn line is so far off that one would block the tee, the basket or the line itself.
  const blocks = (x, z) => spans.some(({ h, l, b }) => within(b, x, z) && (spotsOf(h).some((b) => Math.hypot(x - b[0], z - b[1]) < 2) || Object.values(h.tee).some((t) => Math.hypot(x - t[0], z - t[1]) < 1.8) || l.some((q) => along(q, [x, z]).d < 1.2)));
  const crownTree = (x, z, r, k) => add(k, x, z, Math.max(3, Math.min(KIND[k][5], r / KIND[k][1]))), either = () => (R() < 0.5 ? 3 : 4);
  for (const [x, z, r, g] of TRUNKS) { if (blocks(x, z) || onPath(x, z) || !free(x, z, 0.8)) continue; const park = mown(x, z), tall = woodAt(x, z) === 2 || park, old = park ? 0.8 : 0.4; if (r) crownTree(x, z, r, g === 'o' ? 3 : g === 'a' ? 4 : either()); else add(g === 'o' ? (tall && R() < old ? 3 : 1) : g === 'a' ? (tall && R() < old ? 4 : 0) : park && R() < old ? either() : (R() * 3) | 0, x, z, tall ? 0 : 6 + 4 * R()); }
  for (const [x, z, r] of CROWNS) if (!blocks(x, z) && !onPath(x, z)) crownTree(x, z, r, either()); for (const [x, z] of YOUNG) if (!blocks(x, z) && !onPath(x, z)) add(8, x, z);
  for (const { p, dir, gate } of mandos) if (!gate) { const q = [p[0] - dir[0] * 0.25, p[1] - dir[1] * 0.25]; if (free(...q, 0.8)) add(4, ...q, 13); } // its trunk stands just on the closed side of its line, and is often one of the register
  const real = new Set(trees); for (let i = GRID.w * GRID.h / 2.4; i > 0; i--) { // the stems nobody listed: thick along the holes that run through a wood, thinner where you only see the edge of it
    const x = GRID.x0 + R() * (GRID.w - 1), z = GRID.z0 + R() * (GRID.h - 1), w = woodAt(x, z); if (!w || mown(x, z)) continue; const { d, h } = nearest(x, z), wooded = h === h13 || (h && WOODED.includes(h.n)), thick = d < (h === h13 ? 42 : wooded ? 20 : 12), low = w === 1 && 7 + 4 * R();
    if (w === 1 && !(wooded && thick)) { const k = R() < 0.5 ? 6 : either(), t = k === 6 ? 5.4 + 1.6 * R() : 7 + 3 * R(); if (woodAt(x - 2, z) && woodAt(x + 2, z) && woodAt(x, z - 2) && woodAt(x, z + 2) && free(x, z, 3.2) && clear(x, z) > KIND[k][1] * t - 3.5 && !onPath(x, z)) add(k, x, z, t); continue; } // belts and edges: small trees with hawthorn below, clear of the line
    if (!free(x, z, thick ? (wooded ? 1.5 : 2.4) + 1.4 * noise(x / 6, z / 6 + 9) : d < 60 ? 5 : 5.8)) continue; const c = clear(x, z); if (c < 0 || onPath(x, z)) continue;
    const edge = !woodAt(x + 5, z) || !woodAt(x - 5, z) || !woodAt(x, z + 5) || !woodAt(x, z - 5), mix = noise(x / 17 + 3, z / 17);
    if (thick) add(edge && !low && R() < 0.25 && c > 2 ? either() : mix < 0.42 ? 0 : mix < 0.62 ? 2 : 1, x, z, low); else add(d < 60 && R() < 0.5 ? (R() * 3) | 0 : either(), x, z);
  }
  for (const n of [13, ...WOODED]) { const [x0, x1, z0, z1] = box(Object.values(holes[n - 1].route).flat(), 30); for (let i = (x1 - x0) * (z1 - z0) / 8.5; i > 0; i--) { // understorey
    const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0), q = noise(x / 9 + 20, z / 9); if (q < 0.52 || !inWood(x, z) || !free(x, z, 1.5) || clear(x, z) < 0.5 || onPath(x, z)) continue; add(R() < 0.4 && clear(x, z) > 2 ? 5 : 8, x, z); } }
  for (const [x, z] of AVENUE) real.add(add(7, x, z));
  // Last, what the photos show: no made-up stem where the ground is open, and the trees one sees. One within 4 m of a trunk in the register is that trunk, and keeps its place.
  R = rng(77); const gone = new Set(), taken = new Set(), aside = (p) => { for (const l of paths) { const { d, s } = along(l, p), q = pointAt(l, s); if (d < 1.9) return p.map((v, i) => q[i] + (v - q[i]) * 1.9 / (d || 1)); } return p; }; // a tree judged by eye never stands on a path
  const plant = ([x, z], k, h0, { stems = 1, lean, ivy } = {}, right) => { if (k === 4 || k === 9) stems = Math.min(stems, 3); const many = stems > 1; for (let j = 0; j < stems; j++) { const w = many ? j / stems * 6.28 + R() : right, r = many ? 0.35 + 0.2 * R() : 0, t = add(k, x + Math.cos(w) * r, z + Math.sin(w) * r, h0 * (many ? 0.8 + 0.25 * R() : 1)); real.add(t); if (many || lean) { t.lean = lean ?? 0.08 + 0.14 * R(); t.yaw = -w; } } if (ivy) real.add(add(10, x, z, ivy)); };
  for (const { hole: n, from, open, none = [], seen } of SEEN) {
    const { h, to, way, L } = photo(n, from), bare = open.map(to), away = none.map(to);
    const spots = seen.map((q) => { const p = to(q), near = TRUNKS.filter((t) => flat(t, p) < 4 && !taken.has(t)).sort((u, v) => flat(u, p) - flat(v, p))[0]; if (near) taken.add(near); return near || aside(p); });
    for (const t of trees) if ((!real.has(t) && inside(bare, t.x, t.z)) || away.some((p) => flat(p, [t.x, t.z]) < 1) || spots.some((p, i) => flat(p, [t.x, t.z]) < (real.has(t) ? 0.1 : KIND[seen[i][2]][3] > 0.012 ? 2 : 1))) gone.add(t);
    seen.forEach(([d, , k, h0, o], i) => plant(spots[i], k, h0, o, way(h.route[from] ? Math.max(0, d) : L) + Math.PI / 2));
  }
  // Where the video looked it decides alone, registered trunks included. Only the trees of the mandos stay.
  const post = (p) => mandos.some((m) => !m.gate && flat(m.p, p) < 3.5), shown = [...FILMED.flatMap(({ way, seen }) => seen.filter((q) => !post(q)).map((q) => { const { s } = along(way, q), a = pointAt(way, Math.max(0, s - 2)), b = pointAt(way, s + 2); return [q, Math.atan2(b[1] - a[1], b[0] - a[0])]; })), ...VIEWS.flatMap(({ dir, seen }) => seen.map((q) => [q, dir]))];
  for (const t of trees) if (shown.some(([q]) => flat(q, [t.x, t.z]) < (post([t.x, t.z]) ? 0.9 : 2)) || (!post([t.x, t.z]) && inFilm(t.x, t.z)) || (!real.has(t) && t.kind === 'bush' && (VIEWS.some((v) => inView(v, t.x, t.z, 25)) || [...holes.flatMap((h) => Object.values(h.tee)), ...VIEWS.map((v) => v.eye)].some((p) => flat(p, [t.x, t.z]) < t.r + 1.5)))) gone.add(t); // no made-up bush over a tee either
  for (const [[x, z, k, h0, o], dir] of shown) plant([x, z], k, h0, o, dir + Math.PI / 2);
  for (const u of [-gate.half, gate.half]) { const p = gate.to(u); for (const t of trees) if (flat(p, [t.x, t.z]) < 1.5) gone.add(t); real.add(Object.assign(add(0, ...p, 13), { lean: 0 })); } // the two trees that carry the gate
  for (const t of trees) if (!real.has(t) && HOUSES.some(([x, z, a, b, w]) => { const u = t.x - x, v = t.z - z, c = Math.cos(w), s = Math.sin(w); return Math.abs(u * c + v * s) < a + 0.5 && Math.abs(v * c - u * s) < b + 0.5; })) gone.add(t); // no made-up stem through a house next door
  trees.splice(0, trees.length, ...trees.filter((t) => !gone.has(t)));
}
/** Changes whenever a tree moves, so a test can tell that the baked light is out of date. */
export const woodMark = trees.reduce((h, t) => (Math.imul(h, 31) + Math.round(t.x * 50) + Math.round(t.z * 50) * 7 + Math.round(t.h * 50)) | 0, trees.length);
const CELL = 4, cells = new Map(), ck = (i, j) => (i + 500) * 4096 + j + 500, none = [];
for (const t of trees) { t.lx = t.lean * Math.cos(t.yaw); t.lz = -t.lean * Math.sin(t.yaw); const r = Math.max(t.r, t.tr) + 0.5 + Math.abs(t.lean) * t.h; for (let i = Math.floor((t.x - r) / CELL); i <= (t.x + r) / CELL; i++) for (let j = Math.floor((t.z - r) / CELL); j <= (t.z + r) / CELL; j++) { const k = ck(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); } }
export const treesNear = (x, z) => cells.get(ck(Math.floor(x / CELL), Math.floor(z / CELL))) || none;
export const SH = { n: 5, w: Math.ceil(GRID.w / 5) + 1, h: Math.ceil(GRID.h / 5) + 1 }; let cover = new Float32Array(SH.w * SH.h);
for (const t of trees) if (t.k !== 8 && t.k !== 7) { const i = Math.round((t.x - GRID.x0) / 5), j = Math.round((t.z - GRID.z0) / 5); if (i >= 0 && j >= 0 && i < SH.w && j < SH.h) cover[j * SH.w + i] += Math.PI * t.r * t.r / 25; }
for (let k = 0; k < 2; k++) { const b = cover.slice(); for (let j = 1; j < SH.h - 1; j++) for (let i = 1; i < SH.w - 1; i++) { let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) s += cover[(j + v) * SH.w + i + u]; b[j * SH.w + i] = s / 9; } cover = b; }
export const shelterGrid = cover.map((v) => Math.min(1, v * 1.15));
export function shelter(x, z) { const u = Math.max(0, Math.min(SH.w - 1.01, (x - GRID.x0) / 5)), v = Math.max(0, Math.min(SH.h - 1.01, (z - GRID.z0) / 5)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * SH.w + i, c = shelterGrid; return (c[k] * (1 - f) + c[k + 1] * f) * (1 - g) + (c[k + SH.w] * (1 - f) + c[k + SH.w + 1] * f) * g; }
/** Where the video shows bare, trodden earth from one side of a lane to the other: [the way through it, half its width]. */
export const soil = FILMED.flatMap(({ way, soil = [] }) => soil.map(([from, to, w]) => { const l = [pointAt(way, from)], L = along(way, way.at(-1)).L; for (let s = from + 4; s < Math.min(to, L); s += 4) l.push(pointAt(way, s)); l.push(pointAt(way, Math.min(to, L))); return [l, w / 2]; })), soilBox = soil.map(([l, w]) => box(l, w));
/** gravel, asphalt, dirt (worn trail), litter (wood floor) or grass */
const ways = [...asphalt.map((l) => ['asphalt', 1.4, l]), ...roads.map((l) => ['asphalt', ROAD, l]), ...gravel.map((l) => ['gravel', 1.1, l]), ...pads.map(([l, r]) => ['gravel', r, l])].map((w) => [...w, box(w[2], 2)]);
export function surface(x, z) { for (const [k, r, l, b] of ways) if (within(b, x, z) && along(l, [x, z]).d < r) return k; if (holes.some((h) => h.at.some(({ basket: b }) => Math.hypot(x - b[0], z - b[1]) < 2.6)) || trailD(x, z) < 0.75 || soil.some(([l, w], i) => within(soilBox[i], x, z) && along(l, [x, z]).d < w)) return 'dirt'; return inWood(x, z) && !mown(x, z) ? 'litter' : 'grass'; }
