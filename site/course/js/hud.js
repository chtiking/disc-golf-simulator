// What lies over the picture: markers for the basket and your disc, the line of the coming throw, the map and the click gauge.
import * as M from './mathx.js';
import * as C from './course.js';
import { STEPS } from './clicks.js';
import { LENS } from './shaders.js';

const $ = (s) => document.querySelector(s), INK = '#f6f7f2', ORANGE = '#ff7a1a', GREEN = '#8be04e', SHADE = 'rgba(8,14,10,.75)';
const FONT = (px) => `700 ${px}px "Barlow Condensed","Arial Narrow",sans-serif`;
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
function discSign(g, x, y, s, col) { g.beginPath(); g.ellipse(x, y, s, s * 0.5, 0, 0, 6.2832); g.fillStyle = col; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); }
function words(g, t, x, y, px = 20, col = INK) { g.font = FONT(px); g.textAlign = 'center'; g.textBaseline = 'middle'; const room = g.measureText(t).width / 2 + 8; x = M.clamp(x, room, g.canvas.clientWidth - room); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = SHADE; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
function arrow(g, x, y, a, col, s = 7) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.7, -s * 0.85); g.lineTo(-s * 0.7, s * 0.85); g.closePath(); g.lineWidth = 3; g.strokeStyle = SHADE; g.stroke(); g.fillStyle = col; g.fill(); g.restore(); }
/** A sign that hangs over (way -1) or under (way 1) a point, and waits at the edge of the screen when the point is out of view. */
function pin(g, e, w, h, p, way, text, col, sign) {
  const [x, y, z] = project(e, p, w, h), m = 44, right = M.dot(M.sub(p, e.cam), e.right) > 0;
  if (z < 0.1 || x < m || x > w - m) { const X = right ? w - m : m, Y = h * (way < 0 ? 0.46 : 0.6); arrow(g, X + (right ? 27 : -27), Y, right ? 0 : Math.PI, col); sign(X, Y); words(g, text, X, Y + 30); return; }
  if (y < 84) way = 1; else if (y > h - 90) way = -1; // always on the side with room, so the arrow points at the real spot
  const Y = M.clamp(y, 4, h - 16); arrow(g, x, Y + way * 11, way < 0 ? Math.PI / 2 : -Math.PI / 2, col, 6); sign(x, Y + way * 32); words(g, text, x, Y + way * 60);
}

/** The line a throw would fly: solid in the air, orange once leaves have probably caught it, dashed once it has touched something, and a ring where it stops. */
function flightLine(g, e, w, h, L, good, note) {
  const P = L.path.map((p) => project(e, p, w, h)), col = good ? GREEN : INK;
  const run = (a, b, dash, c, lw) => { g.beginPath(); let on = false; for (let i = a; i <= b; i++) { const [x, y, z] = P[i]; if (z < 0.4) { on = false; continue; } if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } g.setLineDash(dash); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); g.setLineDash([]); };
  g.lineJoin = g.lineCap = 'round'; run(0, L.touch, [], 'rgba(8,14,10,.45)', 6); run(0, L.leaf || L.touch, [], col, 3); if (L.leaf) run(L.leaf, L.touch, [], ORANGE, 3); run(L.touch, P.length - 1, [2, 7], L.leaf ? ORANGE : col, 3);
  const end = L.path.at(-1), q = P.at(-1), [tx, ty, tz] = P[L.touch];
  if (L.leaf && P[L.leaf][2] > 0.4 && !(L.hit === 'trunk' && Math.hypot(P[L.leaf][0] - tx, P[L.leaf][1] - ty) < 60)) words(g, 'Through leaves', P[L.leaf][0], M.clamp(P[L.leaf][1] - 18, 24, h), 18, ORANGE);
  if (L.hit === 'trunk' && tz > 0.4) { g.lineWidth = 4; g.strokeStyle = ORANGE; g.beginPath(); g.moveTo(tx - 7, ty - 7); g.lineTo(tx + 7, ty + 7); g.moveTo(tx + 7, ty - 7); g.lineTo(tx - 7, ty + 7); g.stroke(); words(g, 'Hits a trunk', tx, ty - 22, 18, ORANGE); }
  if (q[2] < 0.4) return; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.2832, [x, y] = project(e, [end[0] + Math.cos(a), end[1], end[2] + Math.sin(a)], w, h); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.lineWidth = 2.5; g.strokeStyle = col; g.stroke(); words(g, note || (L.holed ? 'In the basket' : `${L.left.toFixed(0)} m left`), q[0], q[1] + 22, 18, col);
}

// --- Map ----------------------------------------------------------------------------------------------
// The ground around a hole is painted once, 5 pixels to the metre, then only moved and turned so the hole always plays upwards.
const SOFT = { willReadFrequently: true }, PX = 5; let paint = null, seen = null; // both map canvases stay off the graphics card, which smeared the turned picture in testing
function painted(hole) {
  const l = Object.values(hole.route).flat(), xs = l.map((p) => p[0]), zs = l.map((p) => p[1]), m = 60, x0 = Math.floor(Math.min(...xs)) - m, z0 = Math.floor(Math.min(...zs)) - m, box = [x0, z0, Math.ceil(Math.max(...xs)) + m - x0, Math.ceil(Math.max(...zs)) + m - z0], [bx, bz] = hole.basket, up = Math.atan2(bz - hole.tee.white[1], bx - hole.tee.white[0]), F = [Math.cos(up), Math.sin(up)];
  const cv = document.createElement('canvas'), g = cv.getContext('2d', SOFT); cv.width = box[2] * PX; cv.height = box[3] * PX; g.scale(PX, PX); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
  const trace = (l) => { g.beginPath(); l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); }, area = (l, c) => { trace(l); g.closePath(); g.fillStyle = c; g.fill(); }, way = (l, c, w) => { trace(l); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  g.fillStyle = '#6d8a4c'; g.fillRect(...box); for (const l of C.WOODSX) area(l, '#3d5a35'); for (const l of C.trails) way(l, '#a98f63', 1.7); for (const l of C.gravel) way(l, '#c9bea6', 2.2); for (const l of [...C.asphalt, ...C.roads]) way(l, '#9a9c9d', 2.8); for (const l of C.ponds) area(l, '#4b8fb8');
  g.fillStyle = 'rgba(255,80,40,.32)'; for (let z = z0; z < z0 + box[3]; z += 2) for (let x = x0; x < x0 + box[2]; x += 2) if (C.outOfBounds(hole.n, x + 1, z + 1) === 'line') g.fillRect(x, z, 2.05, 2.05);
  const T = C.trees.filter((t) => t.x > x0 - 6 && t.x < x0 + box[2] + 6 && t.z > z0 - 6 && t.z < z0 + box[3] + 6); for (const t of T) { g.fillStyle = 'rgba(18,42,18,.24)'; g.beginPath(); g.arc(t.x, t.z, t.r, 0, 6.2832); g.fill(); } g.fillStyle = '#1b130c'; for (const t of T) if (t.kind !== 'bush') { g.beginPath(); g.arc(t.x, t.z, Math.max(0.3, t.tr), 0, 6.2832); g.fill(); }
  way([C.log.a, C.log.b], '#54402b', 0.8); return { n: hole.n, cv, box, F, R: [-F[1], F[0]] };
}
function drawMap(s) {
  const [g, w, h] = sheet($('#map canvas'), SOFT); if (!w) return; const hole = C.hole, B = hole.basket, route = hole.route[s.tee]; if (paint?.n !== hole.n) { paint = painted(hole); seen = null; } const { F, R } = paint;
  // Everything that matters stays in view, and the map closes in as you get near the basket.
  const pts = [[s.me.x, s.me.z], B, s.disc.p, ...(s.fly ? [s.fly.p] : []), ...route.filter((_, i) => i % 3 === 0 && C.along(route, route[i]).s > C.along(route, [s.me.x, s.me.z]).s)].map((p) => (p.length === 3 ? [p[0], p[2]] : p)), a = pts.map((p) => p[0] * R[0] + p[1] * R[1]), b = pts.map((p) => p[0] * F[0] + p[1] * F[1]), a0 = Math.min(...a), a1 = Math.max(...a), b0 = Math.min(...b), b1 = Math.max(...b);
  const want = [(a0 + a1) / 2, (b0 + b1) / 2, Math.min((w - 56) / (a1 - a0 || 1), (h - 76) / (b1 - b0 || 1), w / 22)], k = 1 - Math.exp(-s.dt * 4); seen = seen ? seen.map((v, i) => v + (want[i] - v) * k) : want;
  const [u, v, q] = seen, at = (x, z) => [w / 2 + q * (x * R[0] + z * R[1] - u), h / 2 - q * (x * F[0] + z * F[1] - v)];
  g.fillStyle = '#6d8a4c'; g.fillRect(0, 0, w, h); g.save(); g.transform(q * R[0], -q * F[0], q * R[1], -q * F[1], w / 2 - q * u, h / 2 + q * v); g.drawImage(paint.cv, ...paint.box); g.restore();
  const path = (l, c, lw, dash = []) => { g.beginPath(); l.forEach((p, i) => { const [x, y] = at(p[0], p[2]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.setLineDash(dash); g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = c; g.stroke(); g.setLineDash([]); };
  path(route.map(([x, z]) => [x, 0, z]), 'rgba(246,247,242,.5)', 1.5, [5, 5]);
  const [tx, ty] = at(...hole.tee[s.tee]); g.fillStyle = INK; g.fillRect(tx - 5, ty - 2, 10, 4);
  for (const m of C.mandos) if (m.hole === hole.n) { const [x, y] = at(...m.p); arrow(g, x, y, Math.atan2(-(m.dir[0] * F[0] + m.dir[1] * F[1]), m.dir[0] * R[0] + m.dir[1] * R[1]), ORANGE, 6); } if (hole.dz) words(g, 'DZ', ...at(...hole.dz), 13, ORANGE);
  if (s.shot || s.aim) { const L = (s.shot || s.aim).line; path(L.path.slice(0, L.touch + 1), INK, 2); path(L.path.slice(L.touch), INK, 2, [2, 3]); } if (s.fly) path(s.fly.trail, s.fly.color, 2.5);
  const [bx, by] = at(...B); basketSign(g, bx, by, 13, SHADE); basketSign(g, bx, by, 11, ORANGE);
  const dot = (p, c, r) => { const [x, y] = at(p[0], p[2]); g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = c; g.fill(); g.lineWidth = r > 4 ? 2 : 1; g.strokeStyle = INK; g.stroke(); }; for (const d of s.discs) dot(d.p, d.color, 3); if (s.disc.show) dot(s.disc.p, s.disc.color, 5);
  const [mx, my] = at(s.me.x, s.me.z), c = Math.cos(s.me.yaw), n = Math.sin(s.me.yaw), t = Math.atan2(-(c * F[0] + n * F[1]), c * R[0] + n * R[1]); g.beginPath(); g.moveTo(mx, my); g.arc(mx, my, 36, t - 0.5, t + 0.5); g.closePath(); g.fillStyle = 'rgba(246,247,242,.24)'; g.fill(); arrow(g, mx, my, t, INK, 8); if (s.fly) dot(s.fly.p, s.fly.color, 5);
}

// --- Gauge ----------------------------------------------------------------------------------------------
function drawGauge(s) {
  const e = $('#gauge'); e.hidden = !s; if (!s) return; const G = s.g[s.key], pc = (v) => `${(v * 100).toFixed(2)}%`;
  [...$('#gSteps').children].forEach((c, i) => { const k = STEPS[i]; c.className = i === s.i ? 'on' : i < s.i ? (s.good[k] ? 'done hit' : 'done') : ''; c.children[0].textContent = s.g[k].name; c.children[1].textContent = i > s.i ? '' : s.g[k].text(s.v[k]); });
  const good = $('#gGood'), over = $('#gOver'); good.hidden = !s.zone; if (s.zone) { good.style.left = pc(s.zone[0]); good.style.width = pc(s.zone[1] - s.zone[0]); } over.hidden = s.key !== 'power'; over.style.left = pc((1 - G.lo) / (G.hi - G.lo)); $('#gMark').style.left = pc(s.u); $('#gLo').textContent = G.ends[0]; $('#gHi').textContent = G.ends[1];
}

/** Once a frame, after the picture. e is the camera that drew it; s is null when only the picture should show. */
export function drawHud(e, s) {
  const [g, w, h] = sheet($('#hud')); $('#map').hidden = !s?.map; drawGauge(s?.shot); if (!s) return;
  if (s.shot) flightLine(g, e, w, h, s.shot.line, s.shot.onZone); else if (s.aim) { g.globalAlpha = 0.7; flightLine(g, e, w, h, s.aim.line, false, s.aim.note); g.globalAlpha = 1; } if (!s.map) return; drawMap(s); const B = C.hole.basket;
  const far = (p) => Math.hypot(p[0] - s.me.x, p[2] - s.me.z), pinned = (p, way, near, text, col, sign) => { g.globalAlpha = C.smooth(near, near * 2, far(p)); if (g.globalAlpha > 0) pin(g, e, w, h, p, way, text, col, sign); g.globalAlpha = 1; };
  const top = [B[0], C.ground(...B) + 1.5, B[1]]; pinned(top, -1, 4, `${far(top).toFixed(0)} m`, ORANGE, (x, y) => { basketSign(g, x, y, 15, SHADE); basketSign(g, x, y, 13, ORANGE); });
  for (const m of C.mandos) if (m.hole === C.hole.n) { // the tree to pass, and on which side
    const p = [m.p[0], C.ground(...m.p) + 2.7, m.p[1]], [x, y, z] = project(e, p, w, h), d = far(p); if (z < 0.5 || d > 90 || x < 0 || x > w || y < 0) continue; const r = Math.sign(m.dir[0] * e.right[0] + m.dir[1] * e.right[2]) || 1; g.globalAlpha = C.smooth(90, 60, d) * C.smooth(2, 5, d); arrow(g, x + r * 12, y, r > 0 ? 0 : Math.PI, ORANGE, 8); words(g, `Pass ${r > 0 ? 'right' : 'left'}`, x, y - 20, 17, ORANGE); g.globalAlpha = 1;
  }
  if (s.fly) { const [x, y, z] = project(e, s.fly.p, w, h), t = `${s.fly.far.toFixed(0)} m`; if (z > 0.1 && x > 0 && x < w && y > 0 && y < h) { g.beginPath(); g.arc(x, y, 15, 0, 6.2832); g.lineWidth = 2.5; g.strokeStyle = s.fly.color; g.stroke(); words(g, t, x, y + 30); } else pin(g, e, w, h, s.fly.p, 1, t, s.fly.color, (a, b) => discSign(g, a, b, 13, s.fly.color)); }
  else if (s.disc.show) pinned(s.disc.p, 1, 1, `${s.disc.name} ${far(s.disc.p).toFixed(0)} m`, s.disc.color, (x, y) => discSign(g, x, y, 13, s.disc.color));
}
