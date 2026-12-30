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
  2: [['#23262d', '#ffb52e'], ['#0f3358', '#e4eef8'], ['#430d20', '#ff9f63'], ['#0b352b', '#ffc93f'], ['#2f1b56', '#ffcf5e'], ['#6b1411', '#ffe08a']],
  3: [['#3a2bd0', '#8fe6ff', '#b06bff'], ['#e0336b', '#ffc46b', '#ff7ab8'], ['#0a8f78', '#b9ff8a', '#37c8ff'], ['#ff5a2c', '#ffe27a', '#e0307a'], ['#1546c8', '#e9f4ff', '#37e0c8']],
};
/** Legends: a mold, a name, words that are true, and colours, a print and a trail of their own. no: the eight of the park, which come in packs. rim: the colour of the edge, for a disc whose colours are known: it shimmers less. What each story rests on: the 2024 development plan and pages of the City of Copenhagen, UDisc, Innova and the Danish disc golf federation, read on 30 December 2026.
    sport: one of the sport, earned with a throw (feats.js). It names its source, what is known of the disc, and no players until they agree. moment: how the park looks while it is told: month, day, hour, minute, sky, wind, and two captions. */
export const LEGENDS = {
  chainsong: { no: 1, id: 'Latitude 64|River', name: 'Chainsong', story: 'Eighteen baskets, eighteen notes. Play them in order and you hear the song of the park.', mix: ['#141b2e', '#2b3f6b', '#7fd6ff'], foil: '#f4f7ff', trail: ['#7fd6ff', '#ffd98a', '#ff8fb1'] },
  dump: { no: 2, id: 'Kastaplast|Berg', name: 'The Old Dump', story: 'This park was a rubbish dump from 1913 to 1937. Bits of old china still turn up in the soil.', mix: ['#2b2420', '#5d4b3b', '#9ad1e8'], foil: '#f1f6fa', trail: ['#9ad1e8', '#ffffff', '#d99a62'] },
  fire: { no: 3, id: 'Innova|Firebird', name: 'Burning Ground', story: 'Garden plots opened here in 1947. Gas from the old dump seeped up through the soil and could catch fire.', mix: ['#1b0d10', '#7d1f14', '#ff8a3c'], foil: '#ffd98a', trail: ['#ff8a3c', '#ffe27a', '#e0306a'] },
  singers: { no: 4, id: 'Innova|TeeBird', name: 'Night Singers', story: 'Up to 40 threatened kinds of birds live here, among them nightingales, starlings and kingfishers.', mix: ['#0c1030', '#1d3b78', '#8fe6c8'], foil: '#e6fff4', trail: ['#8fe6c8', '#4aa3e8', '#ffd98a'] },
  poplars: { no: 5, id: 'Innova|Valkyrie', name: 'Poplar Avenue', story: 'A straight line of poplars runs one kilometre, from the park gate to the water.', mix: ['#0f2a1b', '#2f6b3a', '#c9ec7a'], foil: '#f3ffd6', trail: ['#c9ec7a', '#37c8a0', '#ffe27a'] },
  busy: { no: 6, id: 'Discraft|Buzzz', name: 'Busiest Course', story: 'Frisbee players built this course in 2004. UDisc counted it the most played in the world in 2022 and 2023.', mix: ['#2a1140', '#6a2f9c', '#ff9fd0'], foil: '#fff0fa', trail: ['#ff9fd0', '#b06bff', '#ffd98a'] },
  eagle: { no: 7, id: 'Dynamic Discs|Judge', name: 'The Only Eagle', story: 'Copenhagen Open 2024, women: a long putt on hole 18, the only eagle there all weekend, forced a playoff.', mix: ['#3a2606', '#a06a12', '#ffd35a'], foil: '#fffbe6', trail: ['#ffd35a', '#ffffff', '#ff7a4a'] },
  long: { no: 8, id: 'Løft Discs|Bohrium', name: '169 Metres', story: 'At the Danish Championships here in 2026, the longest throw of the distance contest was 169 metres.', mix: ['#3b0a12', '#b3172b', '#ffffff'], foil: '#ffffff', trail: ['#ffffff', '#ff4a5e', '#ffffff'] },
  throwin: { sport: true, year: 2021, id: 'Axiom|Envy', p: 'base', name: 'The Throw-In', story: 'World Championships, Utah, 26 June 2021: on the last hole a throw of 75 metres went in and forced a playoff. The title followed.', made: 'Electron plastic, blue rim and yellow core. Its weight is not known', source: 'UDisc', mix: ['#e8b400', '#ffd84a', '#ffd21f'], rim: '#1c56c9', foil: '#10131a', trail: ['#ffd21f', '#1f7fe0', '#ffd21f'], moment: { at: [6, 26, 19, 40], sky: 'clear', wind: 1.5, chains: true, say: ['Utah, 26 June 2021. The last hole.', '75 metres away, and it has to go in.'] } },
  albatross: { sport: true, year: 2016, id: 'Innova|Destroyer', p: 'tough', g: 167, name: 'The Albatross', story: 'Oregon, 11 June 2016: the second throw on a par 5 of 259 metres went in, at a basket that could not be seen from there. Three under par on one hole is an albatross.', made: 'Star plastic, and 167 g as the player remembers it', source: 'Innova', mix: ['#0d2b2a', '#1f6b5c', '#9ff0dc'], foil: '#f0fffb', trail: ['#9ff0dc', '#ffffff', '#4aa3e8'], moment: { at: [6, 11, 9, 20], sky: 'fog', wind: 1, chains: true, say: ['Oregon, 11 June 2016. The second throw.', 'Nobody can see the basket.'] } },
  record: { sport: true, year: 2016, id: 'Innova|Boss', p: 'base', g: 154, name: 'The Record', story: 'Nevada, 28 March 2016: 338 metres, with a wind of 17 metres a second from behind. At the end of 2026 nobody had thrown farther.', made: 'R-Pro plastic, 154 g', source: 'Guinness World Records and WFDF', mix: ['#5b2a10', '#c9662a', '#ffcf9a'], foil: '#fff4e2', trail: ['#ffcf9a', '#ff6a3c', '#ffffff'], moment: { at: [3, 28, 8, 10], sky: 'clear', wind: 15, say: ['Nevada, 28 March 2016. The wind is right.', '338 metres.'] } },
};
/** The ones with a number, which come in packs, and the ones of the sport. */
export const PARK = Object.keys(LEGENDS).filter((n) => !LEGENDS[n].sport), SPORT = Object.keys(LEGENDS).filter((n) => LEGENDS[n].sport);
/** The colours of a disc: { mix: plastic, foil }. x: a disc of somebody's own, { color, r: rarity, seed, n: which legend }. */
export function lookOf(x) {
  const r = x.r || 0; if (r === 4) { const l = LEGENDS[x.n] || LEGENDS.chainsong; return { r, mix: l.mix, foil: l.foil, trail: l.trail, rim: l.rim }; } if (!r) return { r, mix: [x.color], foil: null, trail: null };
  const m = MIX[r][(x.seed || 0) % MIX[r].length]; return { r, mix: r === 2 ? [m[0]] : m, foil: r === 2 ? m[1] : null, trail: null };
}
/** The one colour that stands for a disc on the map, in its trail and behind its name. */
export const colorOf = (r, seed, n, plain) => { const l = r ? lookOf({ r, seed, n }) : null; return l ? (r === 2 ? l.foil : r === 4 ? l.mix[2] : l.mix[0]) : plain; };
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const hash = (x, y, s) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = hash(i, j, s), q = hash(i, j + 1, s); return (p + (hash(i + 1, j, s) - p) * a) * (1 - b) + (q + (hash(i + 1, j + 1, s) - q) * a) * b; };
const flow = (x, y, s) => vn(x, y, s) * 0.55 + vn(x * 2.1, y * 2.1, s + 7) * 0.3 + vn(x * 4.3, y * 4.3, s + 13) * 0.15, st = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** The plastic from above, n by n points of red, green, blue and 255. A pour never comes out the same twice: seed decides. */
export function plasticOf(x, n = 256) {
  const { r, mix, rim: edge } = lookOf(x), c = mix.map(rgb), rim = edge && rgb(edge), s = (x.seed || 0) % 9973, out = new Uint8ClampedArray(n * n * 4), white = [255, 252, 244];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, q = c[0];
    if (r === 1) { const a = flow(u * 1.5 + 9, v * 1.5, s), b = flow(u * 1.5, v * 1.5 + 5, s + 3), f = flow(u * 1.1 + a * 2.6, v * 1.1 + b * 2.6, s + 5), e = (f - 0.5) / 0.03; q = mixed(mixed(c[0], c[1], st(0.46, 0.54, f)), white, 0.75 * Math.exp(-e * e)); }
    if (r === 2) q = mixed(c[0], white, 0.05 * flow(u * 3, v * 3, s));
    if (r === 3) { const d = Math.hypot(u, v), k = (1.1 - d) * 1.9, X = u * Math.cos(k) - v * Math.sin(k), Y = u * Math.sin(k) + v * Math.cos(k), f = flow(X * 1.3 + flow(Y * 1.6, X * 1.6, s) * 2.2, Y * 1.3 + 4, s + 5), w = 0.5 + 0.5 * Math.sin(f * 23); q = mixed(mixed(c[0], c[2], st(0.35, 0.65, f)), c[1], st(0.62, 0.98, w)); q = mixed(q, white, 0.6 * st(0.965, 1, w)); }
    if (r === 4) { const f = flow(u * 2 + flow(v * 2, u * 2, s) * 1.5, v * 2, s + 5); q = mixed(c[0], c[1], st(0.35, 0.7, f)); if (rim) q = mixed(q, rim, st(0.79, 0.81, Math.hypot(u, v))); }
    const o = (j * n + i) * 4; out[o] = q[0]; out[o + 1] = q[1]; out[o + 2] = q[2]; out[o + 3] = 255;
  }
  return out;
}
