// Cuts the park out of three open files of the City of Copenhagen and writes site/course/js/city.js. Needed only when the city publishes new ones:
//   npm i --no-save geotiff proj4 @mlightcad/libredwg-web && node tools/course/city.mjs <folder>
// The folder holds, all from www.opendata.dk/city-of-copenhagen, each marked CC BY 4.0 there (seen 2026-12-30):
//   vb2_dtmflade2011.dwg   ground as triangles, 2011        kobenhavn-3d-bymodel, "Terræn DWG"
//   crowns.tif             crown height classes, June 2024  traekronedaekke-2024-for-kobenhavn
//   trae_basis.json        the city's tree register, 2026   trae-basis-kommunale-traeer, cut to the park with &bbox=
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { fromFile } from 'geotiff'; import proj4 from 'proj4'; import { LibreDwg, Dwg_File_Type } from '@mlightcad/libredwg-web';
const from = resolve(process.argv[2]), root = fileURLToPath(new URL('../../', import.meta.url)), LAT = 55.6414, LON = 12.516, K = 111320, C = Math.cos(LAT * Math.PI / 180); // the origin that osm.js uses
const P = proj4('EPSG:4326', '+proj=utm +zone=32 +ellps=GRS80 +units=m +no_defs'), utm = (x, z) => P.forward([LON + x / (K * C), LAT - z / K]), here = (lon, lat) => [(lon - LON) * K * C, -(lat - LAT) * K];
const X0 = -230, Z0 = -440, W = 481, H = 521, r1 = (v) => Math.round(v * 10) / 10;                    // GRID in course.js

// --- Ground: heights every 4 m, in steps of 2 cm above the lowest
const ST = 4, GW = (W - 1) / ST + 1, GH = (H - 1) / ST + 1, hs = new Float64Array(GW * GH).fill(NaN);
{
  const lib = await LibreDwg.create(root + 'node_modules/@mlightcad/libredwg-web/wasm'), b = readFileSync(from + '/vb2_dtmflade2011.dwg');
  for (const e of lib.convert(lib.dwg_read_data(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), Dwg_File_Type.DWG)).entities) {
    const [p, q, r] = [e.corner1, e.corner2, e.corner3].map((c) => { const [x, z] = here(...P.inverse([c.x, c.y])); return [(x - X0) / ST, (z - Z0) / ST, c.z]; }), D = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]), lim = (a, n, f) => Math[f](n ? Math.min(p[a], q[a], r[a]) : Math.max(p[a], q[a], r[a])); if (Math.abs(D) < 1e-9) continue;
    for (let j = Math.max(0, lim(1, 1, 'ceil')); j <= Math.min(GH - 1, lim(1, 0, 'floor')); j++) for (let i = Math.max(0, lim(0, 1, 'ceil')); i <= Math.min(GW - 1, lim(0, 0, 'floor')); i++) { const u = ((q[1] - r[1]) * (i - r[0]) + (r[0] - q[0]) * (j - r[1])) / D, v = ((r[1] - p[1]) * (i - r[0]) + (p[0] - r[0]) * (j - r[1])) / D; if (u > -1e-4 && v > -1e-4 && u + v < 1.0001) hs[j * GW + i] = u * p[2] + v * q[2] + (1 - u - v) * r[2]; }
  }
  for (let left = 1; left;) { left = 0; const c = hs.slice(); c.forEach((v, k) => { if (!isNaN(v)) return; const n = [k % GW ? k - 1 : -1, (k + 1) % GW ? k + 1 : -1, k - GW, k + GW].map((q) => c[q]).filter((q) => q === q && q !== undefined); if (n.length) hs[k] = n.reduce((a, q) => a + q) / n.length; else left = 1; }); } // sheds were cut out of the mesh: fill from the sides
}
const low = Math.floor(Math.min(...hs) * 10) / 10, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', height = Array.from(hs, (v) => { const n = Math.round((v - low) * 50); return A[n >> 6] + A[n & 63]; }).join('');

// --- Crowns on a 1 m grid. Classes: 1 and 2 are bushes, 3 is roughly 5 to 12 m, 4 is taller. The file does not say so; the limits come from comparing.
const im = await (await fromFile(from + '/crowns.tif')).getImage(), [ox, oy] = im.getOrigin(), px = 0.4, cs = [[X0, Z0], [X0 + W, Z0], [X0, Z0 + H], [X0 + W, Z0 + H]].map((p) => utm(...p)), x0 = Math.floor((Math.min(...cs.map((c) => c[0])) - ox) / px) - 2, x1 = Math.ceil((Math.max(...cs.map((c) => c[0])) - ox) / px) + 2, y0 = Math.floor((oy - Math.max(...cs.map((c) => c[1]))) / px) - 2, y1 = Math.ceil((oy - Math.min(...cs.map((c) => c[1]))) / px) + 2, [raster] = await im.readRasters({ window: [x0, y0, x1, y1] });
const crown = (x, z) => { const [e, n] = utm(x, z); return raster[(Math.floor((oy - n) / px) - y0) * (x1 - x0) + Math.floor((e - ox) / px) - x0] || 0; };
/** Share of a square around every cell where the crowns reach class c. */
const share = (c, r) => { const o = new Float32Array(W * H), hit = new Uint8Array(W * H).map((_, k) => +(crown(X0 + k % W, Z0 + (k / W | 0)) >= c)); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (i + u >= 0 && i + u < W && j + v >= 0 && j + v < H) { n++; s += hit[(j + v) * W + i + u]; } o[j * W + i] = s / n; } return o; };
/** Groups of touching cells that share a value. */
const groups = (g) => { const seen = new Uint8Array(W * H), out = []; for (let k = 0; k < g.length; k++) if (!seen[k]) { const l = [k]; seen[k] = 1; for (let n = 0; n < l.length; n++) { const q = l[n], i = q % W; for (const m of [i ? q - 1 : -1, i < W - 1 ? q + 1 : -1, q - W, q + W]) if (m >= 0 && m < g.length && !seen[m] && g[m] === g[q]) { seen[m] = 1; l.push(m); } } out.push(l); } return out; };
const tidy = (g, land, gap) => { for (const l of groups(g)) if (l.length < (g[l[0]] ? land : gap)) for (const k of l) g[k] ^= 1; return g; };
const wood = tidy(Uint8Array.from(share(3, 2), (v) => +(v >= 0.5)), 220, 40), tall = tidy(Uint8Array.from(share(4, 3), (v, k) => +(wood[k] && v >= 0.45)), 90, 90);
/** Outlines of a mask. A clearing is joined to the outline around it by a cut, so filling a shape or asking what lies inside needs no second list. */
function outlines(g) {
  const at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && g[j * W + i], next = new Map(), put = (a, b) => { const k = a.join(); if (!next.has(k)) next.set(k, []); next.get(k).push(b); }, rings = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (at(i, j)) { if (!at(i, j - 1)) put([i, j], [i + 1, j]); if (!at(i + 1, j)) put([i + 1, j], [i + 1, j + 1]); if (!at(i, j + 1)) put([i + 1, j + 1], [i, j + 1]); if (!at(i - 1, j)) put([i, j + 1], [i, j]); }
  while (next.size) { const s = next.keys().next().value, r = []; let k = s; do { const l = next.get(k), p = l.pop(); if (!l.length) next.delete(k); r.push(p); k = p.join(); } while (k !== s && next.has(k)); rings.push(r); }
  const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, off = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
  const thin = (l) => { let m = 1.1, k = 0; for (let i = 1; i < l.length - 1; i++) { const d = off(l[i], l[0], l.at(-1)); if (d > m) { m = d; k = i; } } return k ? [...thin(l.slice(0, k + 1)).slice(0, -1), ...thin(l.slice(k))] : [l[0], l.at(-1)]; }, simple = (r) => { const h = r.length >> 1; return [...thin(r.slice(0, h + 1)).slice(0, -1), ...thin([...r.slice(h), r[0]]).slice(0, -1)]; };
  const inside = (r, p) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const outer = rings.filter((r) => area(r) > 0).map((r) => ({ r, s: simple(r) }));
  for (const h of rings.filter((r) => area(r) < 0)) { const m = [h[0][0] + 0.01, h[0][1] + 0.01], o = outer.filter((q) => inside(q.r, m)).sort((a, b) => area(a.r) - area(b.r))[0], c = simple(h); if (!o || c.length < 3) continue; let b = [1e9]; o.s.forEach((p, i) => c.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < b[0]) b = [d, i, j]; })); o.s.splice(b[1] + 1, 0, ...c.slice(b[2]), ...c.slice(0, b[2] + 1), o.s[b[1]]); }
  return outer.filter((o) => o.s.length > 2).map((o) => o.s.map(([i, j]) => `${i + X0 - 0.5},${j + Z0 - 0.5}`).join(' '));
}

// --- Single trees: the register's trunks, and crowns on the lawn that it does not list
const reg = JSON.parse(readFileSync(from + '/trae_basis.json')).features.map((f) => ({ p: here(...f.geometry.coordinates), g: { Eg: 'o', Ask: 'a' }[f.properties.slaegtsnavn] || (f.properties.slaegtsnavn ? 'x' : ''), year: +f.properties.planteaar || 0, r: 0 })).filter(({ p: [x, z] }) => x > X0 + 2 && x < X0 + W - 3 && z > Z0 + 2 && z < Z0 + H - 3);
const cell = ([x, z]) => Math.round(z - Z0) * W + Math.round(x - X0), about = ([x, z]) => { let m = 0; for (let v = -1.5; v <= 1.5; v += 0.5) for (let u = -1.5; u <= 1.5; u += 0.5) m = Math.max(m, crown(x + u, z + v)); return m; };
const lone = new Uint8Array(W * H).map((_, k) => { const i = k % W, j = k / W | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (wood[(j + v) * W + i + u]) return 0; return +(crown(X0 + i, Z0 + j) >= 2); }), extra = [];
for (const l of groups(lone)) if (lone[l[0]] && l.length > 5) { // the widest circle that fits is a tree; take it away and look again
  const own = new Set(l), mine = reg.filter((t) => own.has(cell(t.p))); if (mine.length) { for (const t of mine) t.r = Math.sqrt(l.length / mine.length / Math.PI); continue; }
  for (;;) { let b = [0]; for (const k of own) { const i = k % W, j = k / W | 0; let d = 1; for (; d < 9; d++) { let ok = true; for (let a = 0; a < 16 && ok; a++) ok = own.has(Math.round(j + d * Math.sin(a * 0.3927)) * W + Math.round(i + d * Math.cos(a * 0.3927))); if (!ok) break; } if (d > b[0]) b = [d, i, j]; } if (b[0] < 2) break; extra.push([b[1] + X0, b[2] + Z0, b[0]]); for (const k of [...own]) if (Math.hypot(k % W - b[1], (k / W | 0) - b[2]) < b[0] + 1.5) own.delete(k); }
}
const gone = [], young = [], stems = []; for (const t of reg) if (about(t.p) >= 2) stems.push(t); else (t.year >= 2015 ? young : gone).push(t); // no crown over a trunk: planted since, or no longer there
const out = (l) => l.map((t) => [r1(t.p[0]), r1(t.p[1]), r1(t.r), t.g].join()).join(' '), woods = outlines(wood), talls = outlines(tall);
console.log('ground', GW, 'x', GH, 'from', low, 'm; woods', wood.reduce((a, v) => a + v), 'm² in', woods.length, 'outlines,', woods.join(' ').split(' ').length, 'points; of it tall', tall.reduce((a, v) => a + v), 'm²; register', stems.length, 'standing,', young.length, 'young,', gone.length, 'without a crown, left out; other crowns', extra.length);
writeFileSync(root + 'site/course/js/city.js', `// Written by tools/course/city.mjs, do not edit. Metres east and south of the origin in osm.js.
// Contains data from the City of Copenhagen, licensed under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed: cut to the park,
// thinned out, rounded. Ground: 3D city model, 2011. Crowns: tree crown cover, June 2024. Trunks: register of municipal trees, 2026.
const P = (s) => s.split(' ').map((p) => p.split(',').map(Number)), T = (s) => s.split(' ').map((p) => { const [x, z, r, g] = p.split(','); return [+x, +z, +r, g]; });
/** Height above the sea on a grid of ${ST} m from the corner of GRID, two letters a value in steps of 2 cm from low. */
export const LAND = { st: ${ST}, w: ${GW}, h: ${GH}, low: ${low}, y: '${height}' };
/** Where crowns above some 5 m close up, and the part of it where they pass some 12 m. Clearings are cut in. */
export const WOODS = [${woods.map((s) => `\n  P('${s}')`).join(',')}];
export const TALL = [${talls.map((s) => `\n  P('${s}')`).join(',')}];
/** Trunks of the register that have a crown: x, z, crown radius (0 inside a wood), o oak, a ash, x another kind, or not known. */
export const TRUNKS = T('${out(stems)}');
/** Trees planted since the crowns were mapped. */
export const YOUNG = T('${out(young)}');
/** Crowns on the lawn that the register does not list: x, z, radius. */
export const CROWNS = T('${extra.map((q) => q.join()).join(' ')}');
`);
