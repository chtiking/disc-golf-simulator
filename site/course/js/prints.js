// What stands on a disc: our own prints, drawn in code, or an official stamp from stamps.js. And the pictures of discs in the menus. No real stamps are copied.
import { get } from './files.js'; import { byId } from './discs.js'; import { LEGENDS, lookOf, plasticOf } from './looks.js'; import { stampImage, stampOf } from './stamps.js'; import { holes } from './course.js';

const TAU = Math.PI * 2, SIZE = 512, R = SIZE / 2 * 0.98; // a disc fills 98% of its picture, as in discMesh
const ring = (g, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
const gull = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-1, -0.18); g.quadraticCurveTo(-0.55, -0.55, 0, 0.08); g.quadraticCurveTo(0.55, -0.55, 1, -0.18); g.quadraticCurveTo(0.5, -0.3, 0, 0.3); g.quadraticCurveTo(-0.5, -0.3, -1, -0.18); g.fill(); g.restore(); };
/** Each draws in white around 0, 0, where 1 is the edge of the disc. */
const PRINTS = {
  /** A row of poplars that looks like a sound. */
  lines(g) { for (let i = -11; i <= 11; i++) { const x = i * 0.052, h = Math.sqrt(0.36 - x * x) * (0.72 + 0.28 * Math.abs(Math.sin(i * 2.1))) * 0.8, w = 0.017 + 0.007 * Math.abs(Math.sin(i * 1.7)); g.beginPath(); g.moveTo(x, -h); g.quadraticCurveTo(x + w * 1.9, 0, x, h); g.quadraticCurveTo(x - w * 1.9, 0, x, -h); g.fill(); } ring(g, 0.655, 0.012); },
  /** Wind over the park, and gulls. */
  wind(g) { for (let k = 0; k < 11; k++) { g.lineWidth = 0.004 + 0.0012 * k; g.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * TAU, r = 0.16 + k * 0.043 + Math.sin(a * 3 + k * 0.55) * 0.022 * (1 + k * 0.12); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); } for (const [x, y, s] of [[-0.2, -0.2, 0.17], [0.21, -0.05, 0.13], [-0.02, 0.24, 0.11]]) { g.globalCompositeOperation = 'destination-out'; gull(g, x, y, s * 1.35); g.globalCompositeOperation = 'source-over'; gull(g, x, y, s); } },
  /** The sun going down over the harbour. */
  harbour(g) { g.save(); g.beginPath(); g.arc(0, 0, 0.62, 0, TAU); g.clip(); g.beginPath(); g.arc(0, -0.02, 0.29, Math.PI, 0); g.fill(); for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const w = 0.62 - (i * 37 % 11) * 0.028; g.fillRect(s < 0 ? -w : 0.006 * (i * 7 % 5), 0.03 + i * 0.045, w * (i % 3 ? 1 : 0.82), 0.007 + i * 0.0022); } g.restore(); ring(g, 0.645, 0.012); gull(g, -0.3, -0.34, 0.1); gull(g, 0.32, -0.42, 0.07); },
  seeds(g) { for (let i = 4; i < 430; i++) { const r = 0.0312 * Math.sqrt(i), a = i * 2.39996; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.0035 + 0.0146 * r, 0, TAU); g.fill(); } ring(g, 0.69, 0.006); },
  /** The basket from above, its chains swinging. */
  chains(g) { ring(g, 0.09, 0.02); ring(g, 0.13, 0.006); for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) for (let j = 0, m = 17 - k * 3; j < m; j++) { const u = (j + 0.6) / m; g.save(); g.rotate(i / 12 * TAU + k * 0.09 + Math.sin(u * Math.PI) * 0.34 + u * 0.12); g.translate(0, -(0.14 + (0.48 - k * 0.11) * u)); g.rotate(j % 2 ? 0.5 : -0.5); g.lineWidth = 0.0075; g.beginPath(); g.ellipse(0, 0, 0.0085, 0.019, 0, 0, TAU); g.stroke(); g.restore(); } ring(g, 0.65, 0.016); ring(g, 0.675, 0.004); },
  frost(g) { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * TAU); g.fillRect(-0.006, -0.6, 0.012, 0.6); for (let k = 1; k < 7; k++) for (const s of [-1, 1]) { const l = 0.18 - Math.abs(k - 3) * 0.032; g.save(); g.translate(0, -(0.08 + k * 0.075)); g.rotate(s * 1.05); g.fillRect(-0.005, -l, 0.01, l); g.restore(); } g.restore(); } ring(g, 0.655, 0.006); },
};
// The molds the designer drew keep their pattern. The others get one from their name, always the same.
const OWN = { Buzzz: 'lines', Hex: 'wind', Mako3: 'harbour', River: 'harbour', Roc: 'seeds', Leopard: 'seeds', TeeBird: 'chains', Aviar: 'chains', Envy: 'frost' }, names = Object.keys(PRINTS);
export const patternOf = (d) => OWN[d.name] || names[[...d.id].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5) % names.length];
/** What the rarer ones carry around their print: ticks for a Rare, a park full of poplars and gulls for an Epic. */
const EDGE = {
  2(g) { ring(g, 0.7, 0.004); for (let i = 0; i < 90; i++) { g.save(); g.rotate(i / 90 * TAU); g.fillRect(-0.002, -0.7, 0.004, i % 5 ? 0.012 : 0.03); g.restore(); } },
  3(g) { for (let i = 0; i < 64; i++) { if (i > 26 && i < 38) continue; const a = i / 64 * TAU + Math.PI, h = 0.05 + 0.028 * Math.abs(Math.sin(i * 2.7)); g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -0.655 - h); g.quadraticCurveTo(0.017, -0.675, 0.004, -0.655); g.lineTo(-0.004, -0.655); g.quadraticCurveTo(-0.017, -0.675, 0, -0.655 - h); g.fill(); g.restore(); } ring(g, 0.652, 0.004); for (const [x, y, s] of [[-0.36, -0.42, 0.05], [0.41, 0.36, 0.045], [0.3, -0.47, 0.035], [-0.45, 0.28, 0.035]]) gull(g, x, y, s); },
};
/** Prints of the park legends. */
const OWNED = {
  /** Eighteen chains, each as long as its hole, hanging in a ring as they do on the first screen. */
  chainsong(g) { const l = holes.map((h) => h.m.yellow), m = Math.max(...l); ring(g, 0.665, 0.01); ring(g, 0.64, 0.003); l.forEach((v, i) => { const n = Math.round(4 + 13 * v / m), a = (i + 0.5) / 18 * TAU; for (let k = 0; k < n; k++) { g.save(); g.rotate(a); g.translate(0, -(0.615 - k * 0.0285)); g.rotate(k % 2 ? 0.45 : -0.45); g.lineWidth = 0.0075; g.beginPath(); g.ellipse(0, 0, 0.0085, 0.0185, 0, 0, TAU); g.stroke(); g.restore(); } g.save(); g.rotate(a); g.beginPath(); g.arc(0, -(0.61 - n * 0.0285), 0.011, 0, TAU); g.fill(); g.restore(); }); },
};
const kept = new Map(), text = (g, t, r, px, low) => { g.save(); g.font = `condensed 800 ${px}px "Bricolage Grotesque",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = [...t], w = l.map((c) => g.measureText(c).width + px * 0.1), s = low ? -1 : 1; g.rotate(-s * w.reduce((a, b) => a + b, 0) / 2 / r); l.forEach((c, i) => { g.rotate(s * w[i] / 2 / r); g.fillText(c, 0, -s * r); g.rotate(s * w[i] / 2 / r); }); g.restore(); };
/** The print of a disc of somebody's own, on nothing: our own in white, which gets its ink later, or an official stamp in its own colours. */
export function printOf(x) {
  const d = byId.get(x.id), r = x.r || 0, st = stampOf(x), img = st && stampImage(st), own = !img, k = img ? st.id : [x.id, r > 1 ? r : 0, r === 4 ? x.n : ''].join(); let c = kept.get(k); if (c) return c;
  if (kept.size > 40) kept.clear(); c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (!own) g.drawImage(img, SIZE / 2 - R, SIZE / 2 - R, 2 * R, 2 * R); else {
    g.translate(SIZE / 2, SIZE / 2); g.fillStyle = g.strokeStyle = '#fff'; g.save(); g.scale(R, R); if (r === 4) (OWNED[x.n] || OWNED.chainsong)(g); else { PRINTS[patternOf(d)](g); EDGE[r]?.(g); } g.restore(); text(g, d.name.toUpperCase(), 0.755 * R, 0.07 * R); if (r === 4) text(g, (LEGENDS[x.n] || LEGENDS.chainsong).name.toUpperCase() + '  No. ' + (LEGENDS[x.n] || LEGENDS.chainsong).no, 0.755 * R, 0.05 * R, true); }
  c.own = own; kept.set(k, c); return c;
}
/** Plastic and print in one picture: red, green and blue are the plastic, or an official stamp where it covers; alpha is how much print there is. */
export function skinOf(x, n = SIZE) {
  const c = document.createElement('canvas'), k = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), q = k.getContext('2d', { willReadFrequently: true }); c.width = c.height = n; k.width = k.height = 256; q.putImageData(new ImageData(plasticOf(x), 256, 256), 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(k, 0, 0, n, n); const a = g.getImageData(0, 0, n, n).data;
  g.clearRect(0, 0, n, n); let p = printOf(x), b; try { g.drawImage(p, 0, 0, n, n); b = g.getImageData(0, 0, n, n).data; } catch { return skinOf({ ...x, st: undefined }, n); /* a stamp the browser will not let us read */ } for (let i = 0; i < a.length; i += 4) { a[i + 3] = b[i + 3]; if (!p.own && b[i + 3]) { a[i] = b[i]; a[i + 1] = b[i + 1]; a[i + 2] = b[i + 2]; } } return { data: new Uint8Array(a.buffer), own: p.own };
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (l) => `#${l.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
/** a mixed with b, t of it. */
export const blend = (a, b, t) => { const q = rgb(b); return hex(rgb(a).map((v, i) => v + (q[i] - v) * t)); };
/** Whether a plastic is so light that its print has to be dark. discs in the park are decided the same way, in the shader. */
export const pale = (h) => { const [r, g, b] = rgb(h).map((v) => (v / 255) ** 2.2); return 0.21 * r + 0.72 * g + 0.07 * b > 0.42; };
const inkOf = (h) => (pale(h) ? blend(h, '#14181f', 0.8) : '#fff3e2');
/** Plastic of several colours has pale parts somewhere, so its print is dark. */
export const inkFor = ({ r, mix }) => (r % 2 ? blend(mix[0], '#14181f', 0.88) : inkOf(mix[0]));

let blank = null; /** Loads the disc without colour that all pictures are made from. */
export async function loadBlank() { const i = new Image(), u = URL.createObjectURL(await (await get('tex/disc.webp')).blob()); i.src = u; await i.decode(); URL.revokeObjectURL(u); blank = i; }
// Where a print lies: from above, and tilted as the button shows it. Worked out from the camera that drew disc.webp.
const LIES = { top: [0, [186.2, 0, 0, 186.2, 200, 200]], hero: [2, [173.2, 6.2, 20.7, 117.8, 202.8, 186.2]] };
/** A canvas waits for a stamp once, and only for the disc it was last asked to show. */
const tag = (x) => [x.id, x.st, x.seed].join(), asked = (cv, x) => { const was = cv.dataset.wait === tag(x); cv.dataset.wait = tag(x); return was; };
/** Paints a disc of somebody's own into a square canvas. view: top or hero. */
export function paintDisc(cv, x, view = 'top', px = cv.clientWidth || 80) {
  const st = stampOf(x); if (!st) delete cv.dataset.wait; const here = !st || stampImage(st, asked(cv, x) ? null : () => { if (cv.dataset.wait === tag(x)) { delete cv.dataset.wait; cv.dataset.is = ''; paintDisc(cv, x, view, px); } }), n = Math.round(px * Math.min(2, window.devicePixelRatio || 1)), { r, mix, foil } = lookOf(x), key = [x.id, x.color, r, x.seed, x.n, st?.id, !!here, view, n].join(); if (cv.dataset.is === key || !blank) return; cv.dataset.is = key; cv.width = cv.height = n; const g = cv.getContext('2d'), [at, lie] = LIES[view], s = n / 400, part = (i) => g.drawImage(blank, (at + i) * 400, 0, 400, 400, 0, 0, n, n), lay = (c, i, k = 1.02) => { c.setTransform(...lie.map((v) => v * s)); c.drawImage(i, -k, -k, 2 * k, 2 * k); c.setTransform(1, 0, 0, 1, 0, 0); }, sheet = () => { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = n; q.imageSmoothingQuality = 'high'; return q; }; g.imageSmoothingQuality = 'high';
  part(0); g.globalCompositeOperation = 'multiply'; if (!r) { g.fillStyle = x.color; g.fillRect(0, 0, n, n); } else { const c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').putImageData(new ImageData(plasticOf(x, 128), 128, 128), 0, 0); g.fillStyle = mix[0]; if (view !== 'top') g.fillRect(0, 0, n, n); lay(g, c, view === 'top' ? 1.1 : 1.3); } g.globalCompositeOperation = 'source-over';
  if (r === 4) { g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.6; const w = g.createConicGradient(1, n / 2, n * 0.42); for (let i = 0; i <= 12; i++) w.addColorStop(i / 12, `hsl(${i * 90 % 360} 90% 60%)`); g.fillStyle = w; g.fillRect(0, 0, n, n); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  const q = sheet(), p = printOf(x); lay(q, p, 1 / 0.98); if (p.own) { q.globalCompositeOperation = 'source-in'; if (foil) { const w = q.createLinearGradient(0, 0, n, n); [0, 0.3, 0.45, 0.55, 0.8, 1].forEach((v, i) => w.addColorStop(v, i % 2 ? blend(foil, '#ffffff', 0.65) : blend(foil, '#000000', 0.18))); q.fillStyle = w; } else q.fillStyle = inkFor({ r, mix }); q.fillRect(0, 0, n, n); } g.globalAlpha = 0.94; g.drawImage(q.canvas, 0, 0); g.globalAlpha = 1;
  g.globalCompositeOperation = 'screen'; part(1); g.globalCompositeOperation = 'destination-in'; part(0); g.globalCompositeOperation = 'source-over';
}
