// What stands on a disc: six patterns drawn in code, one for every mold, and the pictures of discs in the menus. No real stamps are copied.
import { get } from './files.js';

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
const kept = new Map();
/** The print of a mold, white on nothing. The caller gives it its ink. */
export function printOf(d) {
  let c = kept.get(d.id); if (c) return c; if (kept.size > 40) kept.clear(); c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.translate(SIZE / 2, SIZE / 2); g.fillStyle = g.strokeStyle = '#fff'; g.save(); g.scale(R, R); PRINTS[patternOf(d)](g); g.restore();
  const px = 0.07 * R, r = 0.755 * R; g.font = `condensed 800 ${px}px "Bricolage Grotesque",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = [...d.name.toUpperCase()], w = l.map((t) => g.measureText(t).width + px * 0.1); g.rotate(-w.reduce((a, b) => a + b, 0) / 2 / r); l.forEach((t, i) => { g.rotate(w[i] / 2 / r); g.fillText(t, 0, -r); g.rotate(w[i] / 2 / r); }); kept.set(d.id, c); return c;
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (l) => `#${l.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
/** a mixed with b, t of it. */
export const blend = (a, b, t) => { const q = rgb(b); return hex(rgb(a).map((v, i) => v + (q[i] - v) * t)); };
/** Whether a plastic is so light that its print has to be dark. discs in the park are decided the same way, in the shader. */
export const pale = (h) => { const [r, g, b] = rgb(h).map((v) => (v / 255) ** 2.2); return 0.21 * r + 0.72 * g + 0.07 * b > 0.42; };
const inkOf = (h) => (pale(h) ? blend(h, '#14181f', 0.8) : '#fff3e2');

let blank = null; /** Loads the disc without colour that all pictures are made from. */
export async function loadBlank() { const i = new Image(), u = URL.createObjectURL(await (await get('tex/disc.webp')).blob()); i.src = u; await i.decode(); URL.revokeObjectURL(u); blank = i; }
// Where a print lies: from above, and tilted as the button shows it. Worked out from the camera that drew disc.webp.
const LIES = { top: [0, [186.2, 0, 0, 186.2, 200, 200]], hero: [2, [173.2, 6.2, 20.7, 117.8, 202.8, 186.2]] };
/** Paints a disc of the bag into a square canvas. view: top or hero. */
export function paintDisc(cv, d, color, view = 'top', px = cv.clientWidth || 80) {
  const n = Math.round(px * Math.min(2, window.devicePixelRatio || 1)), key = [d.id, color, view, n].join(); if (cv.dataset.is === key || !blank) return; cv.dataset.is = key; cv.width = cv.height = n; const g = cv.getContext('2d'), [at, lie] = LIES[view], s = n / 400, part = (i) => g.drawImage(blank, (at + i) * 400, 0, 400, 400, 0, 0, n, n); g.imageSmoothingQuality = 'high';
  part(0); g.globalCompositeOperation = 'multiply'; g.fillStyle = color; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over';
  const ink = document.createElement('canvas'), q = ink.getContext('2d'); ink.width = ink.height = n; q.imageSmoothingQuality = 'high'; q.setTransform(...lie.map((v) => v * s)); q.drawImage(printOf(d), -1 / 0.98, -1 / 0.98, 2 / 0.98, 2 / 0.98); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = inkOf(color); q.fillRect(0, 0, n, n); g.globalAlpha = 0.94; g.drawImage(ink, 0, 0); g.globalAlpha = 1;
  g.globalCompositeOperation = 'screen'; part(1); g.globalCompositeOperation = 'destination-in'; part(0); g.globalCompositeOperation = 'source-over';
}
