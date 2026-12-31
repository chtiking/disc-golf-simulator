// Lays the club's drawn course map over real ground and writes site/course/js/holes.js.
// 1. The drawn paths are fitted to the same paths in OpenStreetMap. 2. The 17 tees and baskets that OpenStreetMap has as surveyed
// points replace the drawn ones, and pull their neighbours along. 3. Lines that would run through a tree of the city's register give way.
// 4. Every tee that nobody surveyed slides along its line to the official length.
import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { HOLES, MANDOS, PONDS, GRAVEL, ASPHALT, OB, BENCHES, GATE, STONES, MOUNDS } from '../../archive/course18-data/mapdata.js'; import { ORIGIN, GRAVEL as OG, ASPHALT as OA, ROADS as OR } from '../../site/course/js/osm.js'; import { TRUNKS } from '../../site/course/js/city.js'; import { MARKED } from '../../site/course/js/seen.js';
// OpenStreetMap nodes tagged disc_golf=basket or tee, 2026-12-29, (c) OpenStreetMap contributors, Open Database License 1.0, https://opendatacommons.org/licenses/odbl/1-0/. Each one is the only drawn point near it.
const SURVEY = { B16: [55.6414594, 12.5164874], B17: [55.642025, 12.5165752], B5: [55.6425753, 12.515958], B14: [55.6438769, 12.5163358], B4: [55.6437176, 12.5165353], B1: [55.6423323, 12.518769], T18yellow: [55.6423769, 12.5166877], T16yellow: [55.6425861, 12.514953], T7white: [55.6436432, 12.5149781], T7yellow: [55.6438326, 12.5152419], T15white: [55.6436705, 12.5162286], T15yellow: [55.6435038, 12.5162302], T10yellow: [55.643337, 12.518469], T10red: [55.6431957, 12.5185475], T3white: [55.6436555, 12.5187512], T5white: [55.6427029, 12.517888], T5yellow: [55.6426869, 12.5174673] };
const metres = ([la, lo]) => [(lo - ORIGIN.lon) * 111320 * Math.cos(ORIGIN.lat * Math.PI / 180), -(la - ORIGIN.lat) * 111320];
function curve(d, st) { const n = d.match(/[MLC]|-?[\d.]+/g), o = []; let i = 0, c = '', x = 0, y = 0; while (i < n.length) { if (/[MLC]/.test(n[i])) c = n[i++]; const q = c === 'C' ? n.slice(i, i += 6).map(Number) : [x, y, 0, 0, +n[i++], +n[i++]], X = q[4], Y = q[5]; if (c === 'M') o.push([X, Y]); else for (let j = 1, k = Math.ceil(Math.hypot(X - x, Y - y) / st); j <= k; j++) { const t = j / k, s = 1 - t; o.push(c === 'L' ? [x + (X - x) * t, y + (Y - y) * t] : [0, 1].map((a) => s ** 3 * [x, y][a] + 3 * s * s * t * q[a] + 3 * s * t * t * q[2 + a] + t ** 3 * q[4 + a])); } x = X; y = Y; } return o; }
const nearest = (lines, p) => { let b = [1e9]; for (const l of lines) for (let i = 1; i < l.length; i++) { const a = l[i - 1], u = [l[i][0] - a[0], l[i][1] - a[1]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1))), q = [a[0] + u[0] * t, a[1] + u[1] * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < b[0]) b = [d, q]; } return b; };
const solve = (A, b) => { A = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < 3; i++) { let p = i; for (let j = i; j < 3; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < 3; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k < 4; k++) A[j][k] -= f * A[i][k]; } } return A.map((r, i) => r[3] / r[i]); };
const unit = (p) => [(p[0] - 747) / 1000, (p[1] - 960) / 1000, 1], fit = (pairs) => [0, 1].map((a) => solve([0, 1, 2].map((i) => [0, 1, 2].map((j) => pairs.reduce((s, [p]) => s + unit(p)[i] * unit(p)[j], 0))), [0, 1, 2].map((i) => pairs.reduce((s, [p, q]) => s + unit(p)[i] * q[a], 0)))), use = (T, p) => T.map((r) => r.reduce((s, v, i) => s + v * unit(p)[i], 0));
// A first guess from two crossings that are easy to name: the northern fork, and the west path meeting the south path.
let T = fit([[[1343, 57], [138, -403]], [[195, 1790], [-70, 37]], [[2209.5, 631], [358, -299]]]), used = [];
const samples = [...GRAVEL.map((d) => [d, OG]), ...ASPHALT.map((d) => [d, OA])].flatMap(([d, to]) => curve(d, 12).map((p) => [p, to]));
for (let k = 0; k < 40; k++) { used = samples.map(([p, to]) => { const [d, q] = nearest(to, use(T, p)); return [p, q, d]; }).filter((s) => s[2] < (k < 10 ? 40 : k < 25 ? 22 : 14)); T = fit(used); }
const drawn = (key) => { const h = HOLES[+key.match(/\d+/)[0] - 1]; return key[0] === 'B' ? h.basket : h.tee[key.match(/[a-z]+/)[0]]; };
const pull = Object.entries(SURVEY).map(([k, g]) => { const m = metres(g), a = use(T, drawn(k)); return { k, a, m, r: [m[0] - a[0], m[1] - a[1]] }; });
/** Map pixel to metres, moved by what the surveyed points nearby say. */
const place = (p) => { const a = use(T, p); let w = 0.5, x = 0, z = 0; for (const q of pull) { const k = Math.exp(-((q.a[0] - a[0]) ** 2 + (q.a[1] - a[1]) ** 2) / (2 * 40 ** 2)); w += k; x += k * q.r[0]; z += k * q.r[1]; } return [a[0] + x / w, a[1] + z / w]; };
const r1 = (p) => p.map((v) => Math.round(v * 10) / 10), at = (k) => MARKED[k] || (SURVEY[k] ? metres(SURVEY[k]) : place(drawn(k))), len = (l) => l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
const bend = (p) => { const q = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const c = p[i], n = p[i + 1], e = i === p.length - 2 ? n : [(c[0] + n[0]) / 2, (c[1] + n[1]) / 2], o = q.at(-1); for (let k = 1; k <= 8; k++) { const u = k / 8; q.push([0, 1].map((j) => (1 - u) ** 2 * o[j] + 2 * u * (1 - u) * c[j] + u * u * e[j])); } } return p.length === 2 ? p : q; };
/** The smallest move of the ends that nobody surveyed, 6 m at most, that lets the lines of a hole pass between the trunks and brings surveyed tees nearer
 * to their official length. That is as far as the drawing is off on average. */
function giveWay(lines, fixed, m) {
  const ts = Object.keys(lines), ring = [[0, 0]]; for (let r = 1; r <= 6; r++) for (let a = 0; a < 12; a++) ring.push([r * Math.cos(a * 0.5236), r * Math.sin(a * 0.5236)]);
  const near = TRUNKS.filter((k) => ts.some((t) => nearest([bend(lines[t])], k)[0] < 14)), far = (v) => Math.hypot(...v), move = (l, tee, basket) => l.map((p, i) => { const s = len(l.slice(0, i + 1)) / len(l); return [0, 1].map((a) => p[a] + tee[a] * (1 - s) + basket[a] * s); });
  const paths = [...OG, ...OA, ...OR], onPath = (p, q) => [0.25, 0.5, 0.75, 1].some((s) => nearest(paths, [0, 1].map((a) => p[a] + (q[a] - p[a]) * s))[0] < 2.5); // an end neither lands on a path nor crosses it
  const cost = (l, t, basket) => (fixed(t) && !fixed('basket') ? 0.01 * (len(bend(l)) - m[t]) ** 2 : 0) + near.reduce((s, k) => s + (Math.hypot(k[0] - l[0][0], k[1] - l[0][1]) > 2 ? Math.max(0, 2.4 - nearest([bend(l)], k)[0]) ** 2 : 0) + 0.5 * Math.max(0, 3 - Math.hypot(k[0] - l.at(-1)[0], k[1] - l.at(-1)[1])) ** 2, 0) + 0.12 * far(basket) / ts.length;
  let best = [1e9]; for (const b of fixed('basket') ? [[0, 0]] : ring) { const o = lines[ts[0]].at(-1); if (far(b) && onPath(o, [o[0] + b[0], o[1] + b[1]])) continue; let sum = 0; const tee = {}; for (const t of ts) { let q = [1e9]; for (const e of fixed(t) ? [[0, 0]] : ring) { const o = lines[t][0]; if (far(e) && onPath(o, [o[0] + e[0], o[1] + e[1]])) continue; const v = cost(move(lines[t], e, b), t, b) + 0.12 * far(e); if (v < q[0]) q = [v, e]; } sum += q[0]; tee[t] = q[1]; } if (sum < best[0]) best = [sum, b, tee]; }
  for (const t of ts) lines[t] = move(lines[t], best[2][t], best[1]); return ['basket', ...ts].map((k) => [k, far(k === 'basket' ? best[1] : best[2][k])]).filter(([, d]) => d).map(([k, d]) => `${k} ${d.toFixed(0)} m`).join(', ');
}
const out = HOLES.map((h) => {
  const o = { n: h.n, par: h.par, ...(h.parWhite ? { parWhite: h.parWhite } : {}), m: h.m, basket: at(`B${h.n}`), tee: {}, via: {}, ...(h.dz ? { dz: r1(place(h.dz)) } : {}), survey: [] }; if (SURVEY[`B${h.n}`]) o.survey.push('basket');
  if (h.winter) { const s = place(h.basket), w = place(h.winter); o.winter = r1(MARKED[`W${h.n}`] || [0, 1].map((i) => o.basket[i] + w[i] - s[i])); } // as far from the summer spot as on the drawing
  if (h.n === 13) { const B = [-87.3, -143.3]; o.basket = B; for (const t in h.m) { const d = h.m[t], s = 0.44 * Math.sin(Math.PI * d / 68); o.tee[t] = [B[0] + 0.4037 * d - 0.9149 * s, B[1] + 0.9149 * d + 0.4037 * s]; o.via[t] = MARKED[`V13${t}`]; } } // already played and reviewed: its ends stay where they were, the line runs through the gap of the video
  else {
    const lines = Object.fromEntries(Object.keys(h.m).map((t) => [t, [at(`T${h.n}${t}`), ...(MARKED[`V${h.n}`] || (h.via?.[t] || []).map(place)), o.basket]])), fixed = (k) => ((q) => SURVEY[q] || MARKED[q])(k === 'basket' ? `B${h.n}` : `T${h.n}${k}`);
    const slide = () => { for (const t in lines) if (!fixed(t)) for (let k = 0, p = lines[t]; k < 14; k++) { const e = h.m[t] - len(bend(p)), u = [p[1][0] - p[0][0], p[1][1] - p[0][1]], l = Math.hypot(...u); p[0] = [p[0][0] - u[0] / l * e * 0.9, p[0][1] - u[1] / l * e * 0.9]; } };
    slide(); const moved = giveWay(lines, fixed, h.m), via = (t) => MARKED[`V${h.n}${t}`] || MARKED[`V${h.n}`]; for (const t in lines) if (via(t)) lines[t] = [lines[t][0], ...via(t), lines[t].at(-1)]; slide(); o.basket = lines.white.at(-1); if (moved) console.log(`hole ${h.n} gives way:`, moved);
    for (const t in lines) { const p = lines[t]; if (SURVEY[`T${h.n}${t}`]) o.survey.push(t); o.tee[t] = p[0]; if (p.length > 2) o.via[t] = p.slice(1, -1).map(r1); console.log(String(h.n).padStart(2), t.padEnd(6), 'official', h.m[t], 'here', len(bend(p)).toFixed(0), fixed(t) ? 'surveyed tee' : '', fixed('basket') ? 'surveyed basket' : ''); }
  }
  o.basket = r1(o.basket); for (const t in o.tee) o.tee[t] = h.n === 13 ? o.tee[t].map((v) => +v.toFixed(4)) : r1(o.tee[t]); return o;
});
// A mando drawn within 4 m of a trunk in the city's register is that tree. Any other has to stand clear of the line on its closed
// side: where the drawing puts it too close, it gives way.
const turnOf = Math.atan2(T[1][0], T[0][0]) * 180 / Math.PI, across = (a, b, p, d) => { const r = [b[0] - a[0], b[1] - a[1]], k = r[0] * d[1] - r[1] * d[0], q = [p[0] - a[0], p[1] - a[1]], t = (q[0] * d[1] - q[1] * d[0]) / k; return t >= 0 && t <= 1 ? (q[0] * r[1] - q[1] * r[0]) / k : null; };
const mandos = MANDOS.map(([n, x, y, a], i) => { const known = MARKED[`A${n}${'b'.repeat(MANDOS.slice(0, i).filter((m) => m[0] === n).length)}`], deg = Math.round(a + turnOf), d = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)], drawn = known || place([x, y]), real = TRUNKS.map((t) => [Math.hypot(t[0] - drawn[0], t[1] - drawn[1]), t]).sort((a, b) => a[0] - b[0])[0], p = known ? [0, 1].map((i) => known[i] + d[i] * 0.25) : real[0] < 4 ? [0, 1].map((i) => real[1][i] + d[i] * 0.25) : drawn, h = out[n - 1], room = Object.keys(h.tee).flatMap((t) => { const l = bend([h.tee[t], ...(h.via[t] || []), h.basket]); return l.slice(1).map((b, i) => across(l[i], b, p, d)).filter((v) => v !== null && v > -12); }), push = room.length && !known ? Math.max(0, 3 - Math.min(...room)) : 0; if (real[0] < 4) console.log(`mando on hole ${n} is a registered tree ${real[0].toFixed(1)} m away`); if (push) console.log(`mando on hole ${n} moved ${push.toFixed(1)} m off the line`); return [n, ...r1([p[0] - d[0] * push, p[1] - d[1] * push]), deg]; });
const ob = OB.map(({ line, holes, side }) => ({ line: line.flatMap((b, i) => { if (!i) return [b]; const a = line[i - 1], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 50); return Array.from({ length: k }, (_, j) => [0, 1].map((c) => a[c] + (b[c] - a[c]) * (j + 1) / k)); }).map((p) => { const q = use(T, p), [d, on] = nearest([...OG, ...OA, ...OR], q); return d < 7 ? on : q; }).filter((q, i, l) => !i || i === l.length - 1 || nearest([[l[i - 1], l[i + 1]]], q)[0] > 0.1).map(r1), holes, side }));
const lake = curve(PONDS[3].path.replace('Z', ''), 14).map(place).map((p) => p.map(Math.round).join(',')).join(' ');
const benches = BENCHES.map(place).map(r1), stones = STONES.map((d) => curve(d, 14).map(place).map(r1)), mounds = MOUNDS.map(([x, y, r]) => [...(MARKED[`M${x}`] || r1(place([x, y]))), +(r * Math.hypot(T[0][0], T[1][0]) / 1000).toFixed(1)]);
const rms = (l) => Math.sqrt(l.reduce((s, d) => s + d * d, 0) / l.length).toFixed(1), away = pull.map((q) => Math.hypot(...q.r)); console.log('paths fit to', rms(used.map((s) => s[2])), 'm,', used.length, 'of', samples.length, 'samples; surveyed points sat', rms(away), 'm (worst', Math.max(...away).toFixed(1) + ') from the drawing; turned', turnOf.toFixed(1), 'degrees');
// How far off is an unsurveyed point? Leave each surveyed one out and place it from the others.
const loo = pull.map((q, i) => { const s = pull.splice(i, 1)[0], p = place(drawn(s.k)); pull.splice(i, 0, s); return Math.hypot(p[0] - s.m[0], p[1] - s.m[1]); }); console.log('left out and placed from the rest:', rms(loo), 'm, worst', Math.max(...loo).toFixed(1));
writeFileSync(fileURLToPath(new URL('../../site/course/js/holes.js', import.meta.url)), `// Written by tools/course/place-holes.mjs, do not edit. Metres east and south of the origin in osm.js.
// Lines, lengths, pars and mandos: club map 2025 by way of mhaegeman/kbh-disc-golf. survey lists what OpenStreetMap has as a
// surveyed point; everything else is the drawing laid over the mapped paths, good to about ${Math.ceil(+rms(loo))} m.
// Lines that ran through trees gave way to the trunks in the City of Copenhagen's register, see city.js.
// Contains and is fitted to data from OpenStreetMap, (c) OpenStreetMap contributors, made available under the Open Database License 1.0,
// https://opendatacommons.org/licenses/odbl/1-0/. The club map is used with its owner's permission, see THIRD_PARTY.md.
export const HOLES = [\n${out.map((h) => '  ' + JSON.stringify(h).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,(?=\S)/g, ', ')).join(',\n')},\n];
/** [hole, x, z, heading of the arrow in degrees]: pass on the side the arrow points to. */
export const MANDOS = ${JSON.stringify(mandos).replace(/,/g, ', ')};
/** The lake that hole 17 throws over is on the club map but not in OpenStreetMap. */
export const LAKE = '${lake}';
/** The wooden gate on hole 8. */
export const GATE = ${JSON.stringify(MARKED.G8 || r1(place(GATE)))};
/** Benches, rows of stones by the ponds, and two artificial hills with the radius of their foot, all as the club map has them. */
export const BENCHES = ${JSON.stringify(benches)}, STONES = ${JSON.stringify(stones)}, MOUNDS = ${JSON.stringify(mounds)};
/** Lines that end the course, with the holes they count for (0: all) and the side that is in. Drawn lines that follow a path lie on the mapped path. */
export const OB = ${JSON.stringify(ob).replace(/,/g, ', ')};
`);
