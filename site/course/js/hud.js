// What lies over the picture: markers for the basket and your disc, the line of the coming throw, the map and the click gauge.
import { HEDGES, HOUSES, PLACES } from './near.js';
import * as M from './mathx.js';
import * as C from './course.js';
import { STEPS, Pull } from './clicks.js';
import { LENS } from './shaders.js';

const $ = (s) => document.querySelector(s), PAPER = '#fbfbf8', CORAL = '#ff5a3c', GOLD = '#ffc23d', SHADE = 'rgba(20,24,31,.6)'; // as in index.html
const FONT = (px) => `condensed 800 ${px}px "Bricolage Grotesque","Arial Narrow",sans-serif`;
/** Sizes a canvas to its box and clears it. Returns its context and its size in page pixels. */
function sheet(cv, o) { const d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d', o); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }

/** World point to page pixels, bent by the same lens as the picture. z is the distance ahead, below 0 when it is behind you. */
export function project(e, p, w, h) {
  const d = M.sub(p, e.cam), z = M.dot(d, e.fwd), asp = w / h, k = 2 * Math.tan(e.fov / 2) * Math.max(z, 1e-3), x = M.dot(d, e.right) / (k * asp), y = -M.dot(d, e.up) / k;
  let a = x, b = y; for (let i = 0; i < 6; i++) { const s = LENS[0] + LENS[1] * Math.min(2, (a * asp) ** 2 + b * b); a = x / s; b = y / s; }
  return [(0.5 + a) * w, (0.5 + b) * h, z];
}

// --- Signs ------------------------------------------------------------------------------------------
function basketSign(g, x, y, s, col) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = g.strokeStyle = col; g.lineWidth = 0.11; g.fillRect(-0.42, -1, 0.84, 0.2); g.fillRect(-0.5, -0.12, 1, 0.26); g.fillRect(-0.07, 0.1, 0.14, 0.9);
  g.beginPath(); for (const [a, b] of [[-0.34, -0.12], [0, 0], [0.34, 0.12]]) { g.moveTo(a, -0.8); g.lineTo(b, -0.12); } g.stroke(); g.restore();
}
function discSign(g, x, y, s, col) { g.beginPath(); g.ellipse(x, y, s, s * 0.5, 0, 0, 6.2832); g.fillStyle = col; g.fill(); g.lineWidth = 1.5; g.strokeStyle = PAPER; g.stroke(); }
function words(g, t, x, y, px = 20, col = PAPER) { g.font = FONT(px); g.textAlign = 'center'; g.textBaseline = 'middle'; const room = g.measureText(t).width / 2 + 8; x = M.clamp(x, room, g.canvas.clientWidth - room); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = SHADE; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
function arrow(g, x, y, a, col, s = 7) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.7, -s * 0.85); g.lineTo(-s * 0.7, s * 0.85); g.closePath(); g.lineWidth = 3; g.strokeStyle = SHADE; g.stroke(); g.fillStyle = col; g.fill(); g.restore(); }
/** A sign that hangs over (way -1) or under (way 1) a point, and waits at the edge of the screen when the point is out of view. */
function pin(g, e, w, h, p, way, text, col, sign) {
  const [x, y, z] = project(e, p, w, h), m = 44, right = M.dot(M.sub(p, e.cam), e.right) > 0;
  if (z < 0.1 || x < m || x > w - m) { const X = right ? w - m : m, Y = h * (way < 0 ? 0.46 : 0.6); arrow(g, X + (right ? 27 : -27), Y, right ? 0 : Math.PI, col); sign(X, Y); words(g, text, X, Y + 30); return; }
  if (y < 84) way = 1; else if (y > h - 90) way = -1; // always on the side with room, so the arrow points at the real spot
  const Y = M.clamp(y, 4, h - 16); arrow(g, x, Y + way * 11, way < 0 ? Math.PI / 2 : -Math.PI / 2, col, 6); sign(x, Y + way * 32); words(g, text, x, Y + way * 60);
}

/** The line a throw would fly: a ribbon in the air, coral once leaves have probably caught it, dashed once it has touched something, and a ring where it stops. Gold: let go now. */
function flightLine(g, e, w, h, L, good, note) {
  const P = L.path.map((p) => project(e, p, w, h)), col = good ? GOLD : PAPER, k = h / (2 * Math.tan(e.fov / 2));
  // Wide near your hand, thin far away, as a ribbon in the air would look.
  const ribbon = (a, b, c) => { const l = P.slice(a, b + 1).filter((p) => p[2] > 1.1); if (l.length < 2) return; const side = (s) => l.map((p, i) => { const u = l[Math.max(0, i - 1)], v = l[Math.min(l.length - 1, i + 1)], x = v[0] - u[0], y = v[1] - u[1], m = Math.hypot(x, y) || 1, r = M.clamp(0.034 * k / p[2], 1.6, 9) * s; return [p[0] - y / m * r, p[1] + x / m * r]; }); g.beginPath(); [...side(1), ...side(-1).reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(20,24,31,.35)'; g.stroke(); g.fillStyle = c; g.fill(); };
  const run = (a, b, dash, c, lw) => { g.beginPath(); let on = false; for (let i = a; i <= b; i++) { const [x, y, z] = P[i]; if (z < 0.4) { on = false; continue; } if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } g.setLineDash(dash); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); g.setLineDash([]); };
  g.lineJoin = g.lineCap = 'round'; ribbon(0, L.leaf || L.touch, col); if (L.leaf) ribbon(L.leaf, L.touch, CORAL); run(L.touch, P.length - 1, [2, 7], L.leaf ? CORAL : col, 3.5);
  const end = L.path.at(-1), q = P.at(-1), [tx, ty, tz] = P[L.touch];
  if ((L.hit === 'trunk' || L.hit === 'bench') && tz > 0.4) { g.lineWidth = 4; g.strokeStyle = CORAL; g.beginPath(); g.moveTo(tx - 7, ty - 7); g.lineTo(tx + 7, ty + 7); g.moveTo(tx + 7, ty - 7); g.lineTo(tx - 7, ty + 7); g.stroke(); words(g, L.hit === 'bench' ? 'Hits the bench' : 'Hits a trunk', tx, ty - 22, 19, CORAL); }
  if (q[2] < 0.4) return; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.2832, [x, y] = project(e, [end[0] + Math.cos(a), end[1], end[2] + Math.sin(a)], w, h); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.lineWidth = 7; g.strokeStyle = 'rgba(20,24,31,.35)'; g.stroke(); g.lineWidth = 4; g.strokeStyle = good ? GOLD : CORAL; g.stroke(); words(g, note || (L.holed ? 'In the basket' : `${L.left.toFixed(0)} m left`), q[0], q[1] + 24, 20, col); if (L.leaf) words(g, 'through leaves', q[0], q[1] + 45, 17, CORAL);
}

// --- Map ----------------------------------------------------------------------------------------------
// The ground around a hole is painted once, 5 pixels to the metre, then only moved and turned so the hole always plays upwards.
const SOFT = { willReadFrequently: true }, PX = 5; let paint = null, seen = null; // both map canvases stay off the graphics card, which smeared the turned picture in testing
function painted(hole) {
  const l = Object.values(hole.route).flat(), xs = l.map((p) => p[0]), zs = l.map((p) => p[1]), m = 60, x0 = Math.floor(Math.min(...xs)) - m, z0 = Math.floor(Math.min(...zs)) - m, box = [x0, z0, Math.ceil(Math.max(...xs)) + m - x0, Math.ceil(Math.max(...zs)) + m - z0], [bx, bz] = hole.basket, up = Math.atan2(bz - hole.tee.white[1], bx - hole.tee.white[0]), F = [Math.cos(up), Math.sin(up)];
  const cv = document.createElement('canvas'), g = cv.getContext('2d', SOFT); cv.width = box[2] * PX; cv.height = box[3] * PX; g.scale(PX, PX); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
  const trace = (l) => { g.beginPath(); l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); }, area = (l, c) => { trace(l); g.closePath(); g.fillStyle = c; g.fill(); }, way = (l, c, w) => { trace(l); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  g.fillStyle = '#6d8a4c'; g.fillRect(...box); for (const l of C.WOODSX) area(l, '#3d5a35'); for (const l of C.trails) way(l, '#a98f63', 1.7); for (const l of C.gravel) way(l, '#c9bea6', 2.2); for (const l of C.asphalt) way(l, '#9a9c9d', 2.8); for (const l of C.roads) way(l, '#9a9c9d', 2 * C.ROAD); for (const l of C.ponds) area(l, '#4b8fb8');
  g.fillStyle = 'rgba(255,80,40,.32)'; for (let z = z0; z < z0 + box[3]; z += 2) for (let x = x0; x < x0 + box[2]; x += 2) if (C.outOfBounds(hole.n, x + 1, z + 1) === 'line') g.fillRect(x, z, 2.05, 2.05);
  const T = C.trees.filter((t) => t.x > x0 - 6 && t.x < x0 + box[2] + 6 && t.z > z0 - 6 && t.z < z0 + box[3] + 6); for (const t of T) { g.fillStyle = 'rgba(18,42,18,.24)'; g.beginPath(); g.arc(t.x, t.z, t.r, 0, 6.2832); g.fill(); } g.fillStyle = '#1b130c'; for (const t of T) if (t.kind !== 'bush') { g.beginPath(); g.arc(t.x, t.z, Math.max(0.3, t.tr), 0, 6.2832); g.fill(); }
  for (const b of C.bars) way([b.a, b.b], '#54402b', 0.8); for (const l of HEDGES) way(l, '#2f4a2a', 1.6); for (const [x, z, a, b, w] of HOUSES) { const c = Math.cos(w), s = Math.sin(w); area([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [x + c * a * u - s * b * v, z + s * a * u + c * b * v]), '#7d5a48'); } return { n: hole.n, B: hole.basket, cv, box, F, R: [-F[1], F[0]] };
}
function drawMap(s) {
  const [g, w, h] = sheet($('#map canvas'), SOFT); if (!w) return; const hole = C.hole, B = hole.basket, route = hole.route[s.tee]; if (paint?.n !== hole.n || paint.B !== B) { paint = painted(hole); seen = null; } const wide = w > h * 1.4; if (paint.wide !== wide) { paint.wide = wide; seen = null; } const F = wide ? paint.R.map((v) => -v) : paint.F, R = wide ? paint.F : paint.R; // a wide map lies on its side: the hole runs from left to right
  // Everything that matters stays in view, and the map closes in as you get near the basket.
  const pts = [[s.me.x, s.me.z], B, s.disc.p, ...(s.fly ? [s.fly.p] : []), ...route.filter((_, i) => i % 3 === 0 && C.along(route, route[i]).s > C.along(route, [s.me.x, s.me.z]).s)].map((p) => (p.length === 3 ? [p[0], p[2]] : p)), a = pts.map((p) => p[0] * R[0] + p[1] * R[1]), b = pts.map((p) => p[0] * F[0] + p[1] * F[1]), a0 = Math.min(...a), a1 = Math.max(...a), b0 = Math.min(...b), b1 = Math.max(...b);
  const want = [(a0 + a1) / 2, (b0 + b1) / 2, Math.min((w - 56) / (a1 - a0 || 1), (h - 76) / (b1 - b0 || 1), w / 22)], k = 1 - Math.exp(-s.dt * 4); seen = seen ? seen.map((v, i) => v + (want[i] - v) * k) : want;
  const [u, v, q] = seen, at = (x, z) => [w / 2 + q * (x * R[0] + z * R[1] - u), h / 2 - q * (x * F[0] + z * F[1] - v)];
  g.fillStyle = '#6d8a4c'; g.fillRect(0, 0, w, h); g.save(); g.transform(q * R[0], -q * F[0], q * R[1], -q * F[1], w / 2 - q * u, h / 2 + q * v); g.drawImage(paint.cv, ...paint.box); g.restore();
  const path = (l, c, lw, dash = []) => { g.beginPath(); l.forEach((p, i) => { const [x, y] = at(p[0], p[2]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.setLineDash(dash); g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = c; g.stroke(); g.setLineDash([]); };
  // Names of places. One up to 90 m beyond the edge is written at the edge, with an arrow that way.
  const taken = []; g.font = FONT(12); for (const [n, x, z] of PLACES) {
    const [X, Y] = at(x, z), m = g.measureText(n).width / 2 + 6, px = M.clamp(X, m + 12, w - m - 12), py = M.clamp(Y, 24, h - 46), far = Math.hypot(X - px, Y - py), [bx0, bz0, bw, bh] = paint.box; if (far > 90 * q || (far < 1 && (x < bx0 || z < bz0 || x > bx0 + bw || z > bz0 + bh)) || taken.some(([a, b, c]) => Math.abs(a - px) < c + m + 14 && Math.abs(b - py) < 18)) continue;
    taken.push([px, py, m]); words(g, n, px, py, 12, PAPER); if (far > 14) { const side = Math.abs(X - px) > Math.abs(Y - py), o = Math.sign(side ? X - px : Y - py); arrow(g, px + (side ? o * (m + 3) : 0), py + (side ? 0 : o * 13), side ? (o < 0 ? Math.PI : 0) : o * Math.PI / 2, PAPER, 4); }
  }
  path(route.map(([x, z]) => [x, 0, z]), 'rgba(251,251,248,.6)', 1.5, [5, 5]);
  const [tx, ty] = at(...hole.tee[s.tee]); g.fillStyle = PAPER; g.fillRect(tx - 5, ty - 2, 10, 4);
  for (const m of C.mandos) if (m.hole === hole.n && !m.over) { const [x0, y0] = at(...m.p), o = m.gate ? 9 : 0, x = x0 - o * (m.dir[0] * R[0] + m.dir[1] * R[1]), y = y0 + o * (m.dir[0] * F[0] + m.dir[1] * F[1]); arrow(g, x, y, Math.atan2(-(m.dir[0] * F[0] + m.dir[1] * F[1]), m.dir[0] * R[0] + m.dir[1] * R[1]), CORAL, 6); } if (hole.dz) words(g, 'DZ', ...at(...hole.dz), 13, CORAL);
  if (s.pull?.line || s.shot || s.aim) { const L = (s.pull?.line ? s.pull : s.shot || s.aim).line; path(L.path.slice(0, L.touch + 1), PAPER, 2); path(L.path.slice(L.touch), PAPER, 2, [2, 3]); } if (s.fly) path(s.fly.trail, s.fly.color, 2.5);
  const [bx, by] = at(...B); basketSign(g, bx, by, 13, SHADE); basketSign(g, bx, by, 11, CORAL);
  const dot = (p, c, r) => { const [x, y] = at(p[0], p[2]); g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = c; g.fill(); g.lineWidth = r > 4 ? 2 : 1; g.strokeStyle = PAPER; g.stroke(); }; for (const d of s.discs) dot(d.p, d.color, 3); if (s.disc.show) dot(s.disc.p, s.disc.color, 5);
  const [mx, my] = at(s.me.x, s.me.z), c = Math.cos(s.me.yaw), n = Math.sin(s.me.yaw), t = Math.atan2(-(c * F[0] + n * F[1]), c * R[0] + n * R[1]); g.beginPath(); g.moveTo(mx, my); g.arc(mx, my, 36, t - 0.5, t + 0.5); g.closePath(); g.fillStyle = 'rgba(251,251,248,.3)'; g.fill(); arrow(g, mx, my, t, PAPER, 8); if (s.fly) dot(s.fly.p, s.fly.color, 5);
}

// --- The pull ------------------------------------------------------------------------------------------
/** Where the disc is held and how far a full pull goes, in page pixels. Below it has to be room for the thumb. */
export const puck = (w, h) => (h > w ? { x: w / 2, y: h * 0.74, r: Math.min(170, h * 0.2) } : { x: w - 128, y: Math.max(h * 0.44, Math.min(h - 200, 420)), r: Math.min(170, h * 0.42) });
/** One arc over the disc: white as far as the best power reaches, coral past full power. The gold sits at the power you hold and is as wide as a Perfect release, with a Great one at its thin ends. The marker swings through it: let go inside. */
function drawPull(g, w, h, p, t, bare) {
  const c = puck(w, h); if (!p?.on) { const k = 0.5 + 0.5 * Math.sin(t * 3.2), ring = (s, lw) => { g.beginPath(); g.arc(c.x, c.y, 50 + 4 * k, 0, 6.2832); g.lineWidth = lw; g.strokeStyle = s; g.stroke(); }; g.globalAlpha = 0.55 + 0.35 * k; ring(SHADE, 8); ring(PAPER, 4); arrow(g, c.x, c.y + 72 + 6 * k, Math.PI / 2, PAPER, 9); g.globalAlpha = 1; return; }
  const rx = Math.min(158, w - c.x - 14), ry = rx * 0.68, SWING = 0.2, at = (power) => power / Pull.HI * 0.82, now = at(p.v.power), { good, great } = p.bands, hard = p.v.power > 1, u = (e) => now + e * SWING, spot = (v, r) => { const a = Math.PI * (1 + v); return [c.x + Math.cos(a) * (rx + r), c.y + Math.sin(a) * (ry + r)]; };
  const arc = (a, b, s, lw, cap = 'round') => { g.beginPath(); g.ellipse(c.x, c.y, rx, ry, 0, Math.PI * (1 + a), Math.PI * (1 + b)); g.lineCap = cap; g.lineWidth = lw; g.strokeStyle = s; g.stroke(); };
  arc(0, 1, SHADE, 22); arc(0, bare ? at(1) : at(p.best), PAPER, 12); arc(at(1), 1, CORAL, 12); arc(u(-great), u(great), SHADE, 14, 'butt'); arc(u(-great), u(great), GOLD, 8, 'butt'); arc(u(-good) - 0.006, u(good) + 0.006, SHADE, 30, 'butt'); arc(u(-good), u(good), hard ? CORAL : GOLD, 24, 'butt');
  const m = u(p.e), [x0, y0] = spot(m, -21), [x1, y1] = spot(m, 21); g.lineCap = 'round'; for (const [s, lw] of [['#14181f', 15], ['#fff', 9]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = lw; g.strokeStyle = s; g.stroke(); }
}
/** A ribbon behind the disc, wide and bright at the disc, gone about thirty metres back. */
function drawTrail(g, e, w, h, f) {
  const k = h / (2 * Math.tan(e.fov / 2)), P = f.trail.slice(-54).map((p) => project(e, p, w, h)); while (P.length && P[0][2] < 0.6) P.shift(); const n = P.length; if (n < 4) return; const [q, z] = [P[0], P[n - 1]];
  // One shape with a soft edge, not a row of strokes: those show as beads.
  for (const [wide, col, off = 0] of f.strands ? f.strands.map((c, k) => [0.034, c, k * 2.1]).concat([[0.1, f.strands[0]]]) : [[0.075, f.color], [0.022, f.clean ? '#ffffff' : f.color]]) { // a Legendary trails three strands that wind around each other
    const side = (s) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, r = Math.min(wide * 70, wide * (f.fat || 1) * k / p[2]) * (i / n) * s + (off || wide === 0.034 ? Math.min(9, 0.06 * (f.fat || 1) * k / p[2]) * 1.6 * (i / n) * (1 - (i / n) ** 4) * Math.sin(i * 0.42 + off) : 0); /* and come together at the disc */ return [p[0] - y / l * r, p[1] + x / l * r]; }), edge = [...side(1), ...side(-1).reverse()], paint = g.createLinearGradient(q[0], q[1], z[0], z[1] + 0.1);
    paint.addColorStop(0, `${col}00`); paint.addColorStop(1, `${col}${wide > 0.05 ? '70' : 'd0'}`); g.fillStyle = paint; g.beginPath(); edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
  }
  if (f.hide) { const [x, y, d] = project(e, f.hide.p, w, h), r = f.hide.r * k / d; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, r, r * f.hide.flat, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; } // the disc is in front of its trail
}
/** The disc of your best round: a thin pale trail while it flies, its name for a moment, and a mark where it came to rest. */
function drawRival(g, e, w, h, s) {
  const { p, fly, t } = s.rival, [x, y, z] = project(e, p, w, h), seen = z > 0.6 && x > -20 && x < w + 20 && y > 0 && y < h; g.globalAlpha = 0.75 * s.near; if (fly) drawTrail(g, e, w, h, { trail: s.rival.trail(), color: GOLD, fat: 0.7 });
  if (seen && z < 70) { g.globalAlpha = s.near * (fly ? M.clamp(3 - t, 0, 1) : 0.9); if (g.globalAlpha > 0 && (fly || !s.cine)) words(g, 'Best round', x, y - 20, 14); } g.globalAlpha = 1;
}
const CALM = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches; let bits = [];
/** 0 clears what is still falling. */
export function confetti(n) { if (!n) bits = []; if (CALM) return; const w = innerWidth, h = innerHeight; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5, v = h * (0.5 + Math.random() * 0.75), l = i % 2; bits.push({ x: l ? w * 0.9 : w * 0.1, y: h * 0.72, vx: Math.cos(a) * v * 0.6 + (l ? -1 : 1) * w * 0.35, vy: Math.sin(a) * v, r: Math.random() * 6, s: 5 + Math.random() * 7, c: [CORAL, GOLD, '#35b48d', PAPER, '#35b5ff'][i % 5], t: 0 }); } }
function drawBits(g, dt, h) { for (const b of bits) { b.t += dt; b.vy += h * 0.9 * dt; b.vx *= 1 - dt; b.vy *= 1 - 0.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 7; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 1.7)); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66); g.restore(); } bits = bits.filter((b) => b.y < h + 20 && b.t < 5); }

// --- Gauge ----------------------------------------------------------------------------------------------
function drawGauge(s, bare) {
  const e = $('#gauge'); e.hidden = !s; if (!s) return; const G = s.g[s.key], pc = (v) => `${(v * 100).toFixed(2)}%`;
  [...$('#gSteps').children].forEach((c, i) => { const k = STEPS[i]; c.className = i === s.i ? 'on' : i < s.i ? (s.good[k] ? 'done hit' : 'done') : ''; c.children[0].textContent = s.g[k].name; c.children[1].textContent = i > s.i ? '' : s.g[k].text(s.v[k]); });
  const good = $('#gGood'), over = $('#gOver'); good.hidden = !s.zone || bare; if (s.zone) { good.style.left = pc(s.zone[0]); good.style.width = pc(s.zone[1] - s.zone[0]); } over.hidden = s.key !== 'power'; over.style.left = pc((1 - G.lo) / (G.hi - G.lo)); $('#gMark').style.left = pc(s.u); $('#gLo').textContent = G.ends[0]; $('#gHi').textContent = G.ends[1];
}

/** The map alone, for the pause screen. */
export const drawMapOnly = (s) => { sheet($('#hud')); drawGauge(); drawMap(s); };
/** Once a frame, after the picture. e is the camera that drew it; s is null when only the picture should show. s.near: 1, and 0 while the camera rides in behind the disc and nothing drawn on top may be in the way. */
export function drawHud(e, s, line) {
  const [g, w, h] = sheet($('#hud')); drawGauge(s?.shot, s?.bare); if (line) drawTrail(g, e, w, h, line); if (!s) return; if (s.rival && s.near > 0) drawRival(g, e, w, h, s); if (s.fly) { g.globalAlpha = s.near; drawTrail(g, e, w, h, s.fly); g.globalAlpha = 1; } if (bits.length) drawBits(g, s.dt, h);
  if (s.bare) { /* without help you see the park and the wind, nothing else */ } else if (s.pull?.line) flightLine(g, e, w, h, s.pull.line, s.pull.onZone); else if (s.shot) flightLine(g, e, w, h, s.shot.line, s.shot.onZone); else if (s.aim) { g.globalAlpha = 0.7; flightLine(g, e, w, h, s.aim.line, false, s.aim.note); g.globalAlpha = 1; } if (s.hold) drawPull(g, w, h, s.pull, s.t, s.bare); if (!s.map) return; const B = C.hole.basket;
  const from = s.cine ? e.cam : [s.me.x, 0, s.me.z], far = (p) => Math.hypot(p[0] - from[0], p[2] - from[2]), pinned = (p, way, near, text, col, sign) => { g.globalAlpha = s.near * C.smooth(near, near * 2, far(p)); if (g.globalAlpha > 0) pin(g, e, w, h, p, way, text, col, sign); g.globalAlpha = 1; };
  const top = [B[0], C.foot(C.hole) + 1.5, B[1]]; pinned(top, -1, 4, `${far(top).toFixed(0)} m`, CORAL, (x, y) => { basketSign(g, x, y, 15, SHADE); basketSign(g, x, y, 13, CORAL); });
  for (const m of C.mandos) if (m.hole === C.hole.n && (m.over || !m.gate)) { // the tree to pass, and on which side, or the gate
    const q = m.over ? C.gate.p : m.p, p = [q[0], C.ground(...q) + (m.over ? 4 : 2.7), q[1]], [x, y, z] = project(e, p, w, h), d = far(p); if (z < 0.5 || d > 90 || x < 0 || x > w || y < 0) continue; const r = Math.sign(m.dir[0] * e.right[0] + m.dir[1] * e.right[2]) || 1; g.globalAlpha = s.near * C.smooth(90, 60, d) * C.smooth(2, 5, d); if (!m.over) arrow(g, x + r * 12, y, r > 0 ? 0 : Math.PI, CORAL, 8); words(g, m.over ? 'Through the gate' : `Pass ${r > 0 ? 'right' : 'left'}`, x, y - 20, 17, CORAL); g.globalAlpha = 1;
  }
  if (s.cine) return; // the camera is with the disc
  if (s.fly) { const [x, y, z] = project(e, s.fly.p, w, h), t = `${s.fly.far.toFixed(0)} m`; if (z > 0.1 && x > 0 && x < w && y > 0 && y < h) { g.beginPath(); g.arc(x, y, 15, 0, 6.2832); g.lineWidth = 2.5; g.strokeStyle = s.fly.color; g.stroke(); words(g, t, x, y + 30); } else pin(g, e, w, h, s.fly.p, 1, t, s.fly.color, (a, b) => discSign(g, a, b, 13, s.fly.color)); }
  else if (s.disc.show) pinned(s.disc.p, 1, 1, `${s.disc.name} ${far(s.disc.p).toFixed(0)} m`, s.disc.color, (x, y) => discSign(g, x, y, 13, s.disc.color));
}
