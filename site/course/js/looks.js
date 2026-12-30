// How a disc looks: its rarity and its plastic. Beauty only: nothing in here reaches the flight, and tests/packs.test.mjs holds that.
/** odds: the share of discs, before what packs.js guarantees. tag and ink: the label. veil: the shade the park takes when one turns up. */
export const RARITY = [
  { name: 'Common', odds: 0.6, tag: '#fbfbf8', ink: '#14181f', veil: '#1c1814' },
  { name: 'Uncommon', odds: 0.25, tag: '#35b48d', ink: '#0b2420', veil: '#0b2f2a' },
  { name: 'Rare', odds: 0.11, tag: '#ffc23d', ink: '#2a1a00', veil: '#33200a' },
  { name: 'Epic', odds: 0.035, tag: '#c9f1ff', ink: '#1b1450', veil: '#1a1050' },
  { name: 'Legendary', odds: 0.005, tag: '#ffffff', ink: '#14181f', veil: '#0b0d12' },
];
// Uncommon: two tones. Rare: a dark plastic and its foil. Epic: three colours that light shines through.
const MIX = {
  1: [['#12906c', '#eab878'], ['#1f6fd0', '#f4efe2'], ['#e8553c', '#ffd27a'], ['#7a4bd0', '#ffb3d1'], ['#0f7f9c', '#c9ec7a'], ['#d63a6a', '#fff0e0']],
  2: [['#2b2f37', '#e8a93a'], ['#123a5e', '#dde6ee'], ['#4a1024', '#f0a870'], ['#0f3d33', '#e7c35a'], ['#3a2460', '#d2d9ea'], ['#7e1a16', '#ffcf7a']],
  3: [['#3a2bd0', '#8fe6ff', '#b06bff'], ['#e0336b', '#ffc46b', '#ff7ab8'], ['#0a8f78', '#b9ff8a', '#37c8ff'], ['#ff5a2c', '#ffe27a', '#e0307a'], ['#1546c8', '#e9f4ff', '#37e0c8']],
};
/** Park legends: a number, a name, a line that is true, and a trail of their own. */
export const LEGENDS = {
  chainsong: { no: 1, name: 'Chainsong', story: 'Eighteen baskets, eighteen notes. Play them in order and you hear the song of the park.', mix: ['#141b2e', '#2b3f6b', '#7fd6ff'], foil: '#f4f7ff', trail: ['#7fd6ff', '#ffd98a', '#ff8fb1'] },
};
/** The colours of a disc: { mix: plastic, foil }. x: a disc of somebody's own, { color, r: rarity, seed, n: which legend }. */
export function lookOf(x) {
  const r = x.r || 0; if (r === 4) { const l = LEGENDS[x.n] || LEGENDS.chainsong; return { r, mix: l.mix, foil: l.foil, trail: l.trail }; } if (!r) return { r, mix: [x.color], foil: null, trail: null };
  const m = MIX[r][(x.seed || 0) % MIX[r].length]; return { r, mix: r === 2 ? [m[0]] : m, foil: r === 2 ? m[1] : null, trail: r === 3 ? [m[1], m[2], m[0]] : null };
}
/** The one colour that stands for a disc on the map, in its trail and behind its name. */
export const colorOf = (r, seed, n, plain) => { const l = r ? lookOf({ r, seed, n }) : null; return l ? (r === 2 ? l.foil : r === 4 ? l.mix[2] : l.mix[0]) : plain; };
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const hash = (x, y, s) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = hash(i, j, s), q = hash(i, j + 1, s); return (p + (hash(i + 1, j, s) - p) * a) * (1 - b) + (q + (hash(i + 1, j + 1, s) - q) * a) * b; };
const flow = (x, y, s) => vn(x, y, s) * 0.55 + vn(x * 2.1, y * 2.1, s + 7) * 0.3 + vn(x * 4.3, y * 4.3, s + 13) * 0.15, st = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** The plastic from above, n by n points of red, green, blue and 255. A pour never comes out the same twice: seed decides. */
export function plasticOf(x, n = 256) {
  const { r, mix } = lookOf(x), c = mix.map(rgb), s = (x.seed || 0) % 9973, out = new Uint8ClampedArray(n * n * 4), white = [255, 252, 244];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, q = c[0];
    if (r === 1) { const a = flow(u * 1.5 + 9, v * 1.5, s), b = flow(u * 1.5, v * 1.5 + 5, s + 3), f = flow(u * 1.1 + a * 2.6, v * 1.1 + b * 2.6, s + 5), e = (f - 0.5) / 0.03; q = mixed(mixed(c[0], c[1], st(0.46, 0.54, f)), white, 0.75 * Math.exp(-e * e)); }
    if (r === 2) q = mixed(c[0], white, 0.05 * flow(u * 3, v * 3, s));
    if (r === 3) { const d = Math.hypot(u, v), k = (1.1 - d) * 1.9, X = u * Math.cos(k) - v * Math.sin(k), Y = u * Math.sin(k) + v * Math.cos(k), f = flow(X * 1.3 + flow(Y * 1.6, X * 1.6, s) * 2.2, Y * 1.3 + 4, s + 5), w = 0.5 + 0.5 * Math.sin(f * 23); q = mixed(mixed(c[0], c[2], st(0.35, 0.65, f)), c[1], st(0.62, 0.98, w)); q = mixed(q, white, 0.6 * st(0.965, 1, w)); }
    if (r === 4) { const f = flow(u * 2 + flow(v * 2, u * 2, s) * 1.5, v * 2, s + 5); q = mixed(c[0], c[1], st(0.35, 0.7, f)); }
    const o = (j * n + i) * 4; out[o] = q[0]; out[o + 1] = q[1]; out[o + 2] = q[2]; out[o + 3] = 255;
  }
  return out;
}
