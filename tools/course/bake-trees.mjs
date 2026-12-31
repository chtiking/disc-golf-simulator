// Grows the tree kinds once, at three levels of detail, and stores compact vertex data.
import { fileURLToPath } from 'node:url';
import { Tree } from './vendor/eztree/tree.js'; import { presets } from './vendor/eztree/presets.js'; import { pack } from './pack.mjs';
const pole = (t, o) => { Object.assign(t.branch, { levels: 2, angle: { 1: o.a, 2: 48, 3: 40 }, children: { 0: o.n, 1: 4, 2: 0 }, gnarliness: { 0: 0.012, 1: 0.10, 2: 0.14, 3: 0.05 }, length: { 0: 46, 1: o.l, 2: 6.5, 3: 3 }, radius: { 0: 0.56, 1: 0.44, 2: 0.6, 3: 0.6 }, sections: { 0: 12, 1: 5, 2: 3, 3: 2 }, segments: { 0: 8, 1: 4, 2: 3, 3: 3 }, start: { 1: o.s, 2: 0.25, 3: 0 }, taper: { 0: 0.72, 1: 0.7, 2: 0.7, 3: 0.7 }, twist: { 0: 0.02, 1: 0, 2: 0, 3: 0 }, force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.006 } }); Object.assign(t.leaves, { count: 10, size: 2.35, angle: 42, start: 0.08 }); };
/** A grown tree as they stand in the park: no single leader, but a trunk that soon opens into long limbs climbing steeply, with fine wood at their ends. n limbs, r trunk radius, b its length, l and a the limbs' length and angle. */
const grown = (t, o) => { Object.assign(t.branch, { levels: 3, angle: { 1: o.a, 2: 36, 3: 42 }, children: { 0: o.n, 1: 7, 2: 3 }, gnarliness: { 0: 0.02, 1: 0.07, 2: 0.12, 3: 0.16 }, length: { 0: o.b, 1: o.l, 2: 13, 3: 5.5 }, radius: { 0: o.r, 1: 0.5, 2: 0.52, 3: 0.5 }, sections: { 0: 6, 1: 6, 2: 3, 3: 2 }, segments: { 0: 10, 1: 5, 2: 3, 3: 3 }, start: { 1: o.s, 2: 0.22, 3: 0.15 }, taper: { 0: 0.22, 1: 0.78, 2: 0.75, 3: 0.7 }, twist: { 0: 0.05, 1: 0, 2: 0, 3: 0 }, force: { direction: { x: 0, y: 1, z: 0 }, strength: o.up } }); Object.assign(t.leaves, { count: 9, size: 2.7, angle: 42, start: 0.1 }); };
const V = [
  { sp: 'ash', p: 'ash_medium', seed: 411, o: (t) => pole(t, { a: 46, n: 15, l: 11, s: 0.45 }) },
  { sp: 'oak', p: 'oak_medium', seed: 97, o: (t) => pole(t, { a: 58, n: 15, l: 10, s: 0.38 }) },
  { sp: 'maple', p: 'ash_medium', seed: 1203, o: (t) => pole(t, { a: 50, n: 16, l: 10.5, s: 0.36 }) },
  { sp: 'oak', p: 'oak_medium', seed: 11, o: (t) => grown(t, { r: 1.15, b: 24, n: 7, l: 33, a: 48, s: 0.42, up: 0.012 }) },
  { sp: 'ash', p: 'ash_medium', seed: 36330, o: (t) => grown(t, { r: 1.1, b: 22, n: 6, l: 40, a: 30, s: 0.5, up: 0.014 }) },
  { sp: 'hazel', p: 'bush_2', seed: 5, o: () => {} },
  { sp: 'hawthorn', p: 'ash_medium', seed: 91, o: (t) => { grown(t, { r: 0.62, b: 5, n: 10, l: 29, a: 50, s: 0.08, up: 0.004 }); t.branch.gnarliness[1] = 0.16; t.branch.start[2] = 0.38; t.branch.children[1] = 5; t.leaves.size = 3.1; } }, // bare stems that fan out from the ground, and the crown on top of them
  { sp: 'poplar', p: 'ash_medium', seed: 77, o: (t) => { pole(t, { a: 17, n: 34, l: 17, s: 0.06 }); t.branch.radius[0] = 0.75; t.branch.length[0] = 60; t.leaves.count = 9; t.leaves.size = 3; } },
  { sp: 'maple', p: 'ash_medium', seed: 8, o: (t) => { pole(t, { a: 55, n: 9, l: 9, s: 0.25 }); t.branch.length[0] = 26; t.branch.radius[0] = 0.34; t.leaves.size = 3.6; t.leaves.count = 5; } },
  // From the owner's photos: a trunk a metre thick that forks low, ivy to put around a trunk, and a birch with hanging twigs.
  { sp: 'oak', p: 'oak_medium', seed: 23, o: (t) => { grown(t, { r: 1.7, b: 17, n: 6, l: 36, a: 38, s: 0.5, up: 0.012 }); t.branch.gnarliness[1] = 0.1; } },
  { sp: 'ivy', p: 'ash_medium', seed: 5, o: (t) => { pole(t, { a: 66, n: 64, l: 9, s: 0.0 }); t.branch.levels = 1; t.branch.length[0] = 48; Object.assign(t.leaves, { count: 26, size: 3.8, start: 0.0 }); }, wide: (u) => 0.3 + 1.6 * st(0.2, 0.5, u) * (1 - 0.5 * st(0.7, 1, u)) },
  { sp: 'birch', p: 'ash_medium', seed: 61, o: (t) => { pole(t, { a: 40, n: 11, l: 17, s: 0.3 }); t.branch.radius[0] = 1.3; t.branch.length[2] = 9; t.branch.force.strength = -0.02; t.branch.gnarliness[1] = 0.16; t.leaves.count = 9; t.leaves.size = 3; } },
];
const LOD = [{}, { sectionStride: 3, segmentFactor: 0.6, leafStride: 3, leafScale: 1.7, billboard: 'single' }, { sectionStride: 6, segmentFactor: 0.34, leafStride: 8, leafScale: 2.75, billboard: 'single' }];
const h2 = (n) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); }, st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const arrays = {}, kinds = [];
V.forEach((v, k) => {
  const t = new Tree(), o = structuredClone(presets[v.p]); o.seed = v.seed; o.leaves.sizeVariance = 0.5; v.o(o); t.options.copy(o); t.generate(); const g = LOD.map((l) => t.createGeometry(l));
  if (v.wide) { const top = Math.max(...g[0].leaves.attributes.position.array.filter((_, i) => i % 3 === 1)); for (const { leaves: q } of g) for (let a = q.attributes.position, i = 0; i < a.count; i++) { const w = v.wide(a.getY(i) / top); a.setX(i, a.getX(i) * w); a.setZ(i, a.getZ(i) * w); } }
  const p = g[0].leaves.attributes.position, rs = []; let H = 0, low = []; for (let i = 0; i < p.count; i++) { rs.push(Math.hypot(p.getX(i), p.getZ(i))); H = Math.max(H, p.getY(i)); low.push(p.getY(i)); } rs.sort((a, b) => a - b); low.sort((a, b) => a - b);
  const R = rs[(rs.length * 0.88) | 0], B = Math.max(0, low[(low.length * 0.03) | 0]), bp = g[0].branches.attributes.position; let tr = 0; for (let i = 0; i < 12; i++) tr = Math.max(tr, Math.hypot(bp.getX(i), bp.getZ(i)));
  const M = Math.max(rs[rs.length - 1], H) * 1.08, kind = { sp: v.sp, H, R, B, tr, M, lods: [] };
  g.forEach((q, l) => { const L = {};
    for (const part of ['branches', 'leaves']) { if (!q[part].attributes.position) continue;
      const a = q[part].attributes, n = a.position.count, pos = new Int16Array(n * 4), aux = new Uint8Array(n * 4), uv = new Float32Array(n * 2), ix = q[part].index.array, leaf = part === 'leaves';
      let uvM = 1; if (!leaf) { for (let i = 0; i < n * 2; i++) uvM = Math.max(uvM, Math.abs(a.uv.array[i])); }
      const u16 = new Uint16Array(n * 2);
      for (let i = 0; i < n; i++) {
        const x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i); let nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i), ao = 1; const id = leaf ? h2((i >> 2) * 1.37 + k * 13 + l) : 0;
        if (leaf) { const cy = B + (H - B) * 0.45; let ox = x / R, oy = (y - cy) / (H - cy), oz = z / R; const d = Math.hypot(ox, oy, oz); ao = 0.3 + 0.7 * st(0.2, 1, d); const s = (nx * ox + ny * oy + nz * oz) < 0 ? -1 : 1, e = 1 / (d || 1); nx = nx * s * 0.6 + ox * e * 0.55; ny = ny * s * 0.6 + oy * e * 0.55 + 0.1; nz = nz * s * 0.6 + oz * e * 0.55; }
        const e = 1 / (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1); nx *= e; ny *= e; nz *= e; let u = nx, w = nz; if (ny < 0) { u = (1 - Math.abs(nz)) * Math.sign(nx || 1); w = (1 - Math.abs(nx)) * Math.sign(nz || 1); }
        pos.set([...[x, y, z].map((v) => Math.max(-32767, Math.min(32767, Math.round(v / M * 32767)))), 0], i * 4); aux.set([Math.round((u * 0.5 + 0.5) * 255), Math.round((w * 0.5 + 0.5) * 255), Math.round(ao * 255), Math.round(id * 255)], i * 4);
        u16[i * 2] = Math.round((a.uv.getX(i) / uvM * 0.5 + 0.5) * 65535); u16[i * 2 + 1] = Math.round((a.uv.getY(i) / uvM * 0.5 + 0.5) * 65535);
      }
      const key = `${k}_${l}_${part[0]}`; arrays[key + 'p'] = pos; arrays[key + 'a'] = aux; arrays[key + 't'] = u16; arrays[key + 'i'] = n > 65535 ? Uint32Array.from(ix) : Uint16Array.from(ix); L[part] = { key, n: ix.length, uvM };
    } kind.lods.push(L); });
  kinds.push(kind); console.log(v.sp, 'H', H.toFixed(1), 'R', R.toFixed(1), 'B', B.toFixed(1), 'trunk', tr.toFixed(2), kind.lods.map((l) => (l.branches.n / 3 | 0) + '+' + (l.leaves.n / 3 | 0)).join(' '));
});
pack(fileURLToPath(new URL('../../site/course/data/trees.json', import.meta.url)), arrays, { kinds });
