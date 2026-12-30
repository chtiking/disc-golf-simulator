// Writes site/course/js/near.js: what really stands around the course, from OpenStreetMap. The hedge ring of the Rose Garden and of the theme gardens, the houses next door, benches, and the names of a few places.
// node tools/course/near.mjs <file>   where the file is the answer of https://overpass-api.de/api/interpreter to
// [out:json];(way(55.6370,12.5100,55.6458,12.5230)[barrier=hedge];way(55.6370,12.5100,55.6458,12.5230)[building];node(55.6370,12.5100,55.6458,12.5230)[amenity=bench];);out tags geom;
import { readFileSync, writeFileSync } from 'node:fs';
import { ORIGIN } from '../../site/course/js/osm.js'; import { holes } from '../../site/course/js/course.js';
const { elements, osm3s } = JSON.parse(readFileSync(process.argv[2], 'utf8')), KX = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180), KZ = 111200, flat = (p) => [(p.lon - ORIGIN.lon) * KX, -(p.lat - ORIGIN.lat) * KZ], r1 = (v) => Math.round(v * 10) / 10;
const line = holes.flatMap((h) => h.route.white), off = ([x, z]) => Math.min(...line.map((p) => Math.hypot(p[0] - x, p[1] - z))), mid = (l) => [0, 1].map((k) => l.reduce((s, p) => s + p[k], 0) / l.length);
/** The smallest box around a footprint: middle, half sizes, and the angle of its long side. */
function box(l) {
  let best = null; for (let i = 1; i < l.length; i++) { const a = Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]), c = Math.cos(a), s = Math.sin(a), u = l.map((p) => p[0] * c + p[1] * s), v = l.map((p) => p[1] * c - p[0] * s), [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)], area = (u1 - u0) * (v1 - v0); if (!best || area < best.area) best = { area, a, m: [(u0 + u1) / 2, (v0 + v1) / 2], h: [(u1 - u0) / 2, (v1 - v0) / 2] }; }
  const { a, m, h } = best, x = m[0] * Math.cos(a) - m[1] * Math.sin(a), z = m[0] * Math.sin(a) + m[1] * Math.cos(a), long = h[0] >= h[1]; return [x, z, ...(long ? h : [h[1], h[0]]), long ? a : a + Math.PI / 2].map((v, i) => (i === 4 ? Math.round(((v % Math.PI) + Math.PI) % Math.PI * 100) / 100 : r1(v)));
}
/** Set by hand at what OpenStreetMap shows there. */
const PLACES = [['Rose Garden', 99, 84], ['Theme gardens', 258, 12], ['Café', 251, -46], ['Playground', 246, -108], ['Nature playground', 290, -328], ['Allotments', -152, -146], ['Allotments', -148, -24], ['Allotments', 70, 210]];
const of = (f) => elements.filter((e) => f(e.tags || {})), poly = (e) => e.geometry.map(flat), str = (l) => l.map((p) => p.map(r1).join()).join(' ');
const hedges = of((t) => t.barrier === 'hedge').map(poly).filter((l) => off(mid(l)) < 230), houses = of((t) => t.building).filter((e) => e.geometry).map((e) => box(poly(e))).filter((b) => off(b) < 130 && b[2] * b[3] > 1), benches = of((t) => t.amenity === 'bench').map(flat).filter((p) => off(p) < 40);
writeFileSync(new URL('../../site/course/js/near.js', import.meta.url), `// What stands around the course, from OpenStreetMap, ${osm3s.timestamp_osm_base.slice(0, 10)}. (c) OpenStreetMap contributors. This file is made available under the Open Database
// License 1.0, https://opendatacommons.org/licenses/odbl/1-0/, https://www.openstreetmap.org/copyright. Written by tools/course/near.mjs: do not edit by hand.
// Metres east and south of the origin in osm.js. Footprints are mapped, heights and colours are not: those are estimates in farMesh() in geo.js.
const P = (s) => s.split(' ').map((p) => p.split(',').map(Number));
/** Clipped hedges: the ring of the Rose Garden with its openings, and those of the theme gardens. */
export const HEDGES = [\n${hedges.map((l) => `  P('${str(l)}'),`).join('\n')}\n];
/** Houses, most of them in the allotments next door: middle x and z, half length, half width, angle of the long side. */
export const HOUSES = P('${houses.map((b) => b.join()).join(' ')}');
export const BENCHES = P('${str(benches)}');
/** Names for the map, each at the edge that faces the course. */
export const PLACES = ${JSON.stringify(PLACES).replaceAll('"', "'").replaceAll(',', ', ')};
`); console.log(`${hedges.length} hedges, ${houses.length} houses, ${benches.length} benches`);
