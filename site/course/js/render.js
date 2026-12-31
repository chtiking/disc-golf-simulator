// The frame: shadows, sky, relit probes, HDR scene, volumetric light, frames added up, exposure, lens.
import { FOUND } from './filmed.js'; import { BASKET } from './sim.js'; import { HEDGES, HOUSES } from './near.js';
import { gl, initGL, Program, texture, target, free, bind, full, FULL_VS, buffer, vao, drop, image, unpack } from './gl.js';
import { get } from './files.js';
import * as M from './mathx.js';
import * as S from './shaders.js';
import { FRAME } from './glsl.js';
import { makeSky } from './sky.js';
import { makeGI } from './gi.js';
import * as C from './course.js';
import * as G from './geo.js';
import { byId } from './discs.js'; import { lookOf, rgb } from './looks.js'; import { inkFor } from './prints.js'; import { KINDS as PACKS } from './packs.js'; import { stampImage, stampOf } from './stamps.js';

/** The finished picture has every pixel of the screen, up to four million: 1340 across on a phone. That many take some 250 MB of graphics memory with all that is kept for the next frame (worked out, not measured). Frames add up at three quarters of it at least: against all of it that kept the same detail in a still view, for half the work. */
const PIXELS = 4e6, FINE = 0.75;
const NONE = [0, 0, 0, 0], BLACK = [0, 0, 0], SPLIT = [13, 42, 150], IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const BARK = { ash: 'ash', oak: 'oak', maple: 'ash', hazel: 'smooth', hawthorn: 'ash', poplar: 'ash', ivy: 'ash', birch: 'smooth' }, LEAFT = { ash: 'ash', oak: 'oak', maple: 'maple', hazel: 'maple', hawthorn: 'ash', poplar: 'maple', ivy: 'maple', birch: 'maple' };

const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const lights = new Map();
/** The baked light of a hole. Asked for early, it is there when the players arrive. */
export function light(n) { if (!lights.has(n)) lights.set(n, unpack(`data/light/${n}.json`).catch((e) => { lights.delete(n); throw e; })); return lights.get(n); }

export async function makeRenderer(canvas, quality, progress) {
  initGL(canvas); const Q = { low: { res: 0.75, dpr: 2, tuft: [5000, 8, 8000, 30], herb: [1600, 17], lit: 2000, near: 0.45, fog: 4, sh: 1024, thin: 60, card: 80 }, medium: { res: 0.85, dpr: 1.25, tuft: [12000, 9, 18000, 38], herb: [4000, 24], lit: 5000, near: 0.85, fog: 2, sh: 2048, thin: 110, card: 130 }, high: { res: 1, pace: 32, dpr: 1.75, tuft: [22000, 10, 34000, 46], herb: [9000, 32], lit: 9000, near: 1.1, fog: 2, sh: 2048, thin: 170, card: 190 } }[quality], SHN = Q.sh; if (matchMedia('(pointer: coarse)').matches) Q.dpr = Math.max(2, Q.dpr); // a phone's screen is finer than a desk's: Medium must not be blurrier than Light
  // A mode begins with res x dpr pixels a point, which is never fewer than it drew when dpr was also the finest picture it could show. unit turns that into a share of the finished picture. card: from how many metres on a tree is a picture of itself.
  const own = () => window.devicePixelRatio || 1, fine = () => Math.min(own(), Math.max(Q.dpr, Math.sqrt(PIXELS / Math.max(1, canvas.clientWidth * canvas.clientHeight)))), unit = Math.min(own(), Q.dpr) / fine(), start = Q.res * unit;
  const discs = new Map(), meshes = new Map(), metal = (h) => rgb(h).map((v) => (v / 255) ** 2.2); let pack;
  let done = 0; const step = (n, t) => { done += n; progress(done, t); }, tick = () => new Promise((r) => setTimeout(r));
  const P = { bark: ['bark', S.barkVS, S.barkFS], leaf: ['leaf', S.leafVS, S.leafFS], pose: ['pose', S.poseVS, S.poseFS], shrink: ['shrink', FULL_VS, S.shrinkFS], card: ['card', S.cardVS, S.cardFS], tsh: ['tsh', S.treeShVS, S.treeShFS], ter: ['terrain', S.terVS, S.terFS], water: ['water', S.waterVS, S.waterFS], tuft: ['tuft', S.tuftVS, S.tuftFS], lit: ['litter', S.litVS, S.litFS], herb: ['herb', S.herbVS, S.herbFS], prop: ['prop', S.propVS, S.propFS], psh: ['psh', S.propShVS, 'void main(){}'], sky: ['sky', S.skyVS, S.skyFS], pre: ['precip', S.preVS, S.preFS], veil: ['veil', FULL_VS, S.veilFS], spl: ['splash', S.splVS, S.splFS], fog: ['fog', FULL_VS, S.fogFS], ao: ['ao', FULL_VS, S.aoFS], blur: ['blur', FULL_VS, S.blurFS], down: ['down', FULL_VS, S.downFS], up: ['up', FULL_VS, S.upFS], exp: ['exposure', FULL_VS, S.expFS], air: ['air', FULL_VS, S.airFS], taa: ['frames', FULL_VS, S.taaFS], out: ['lens', FULL_VS, S.outFS] };
  for (const k in P) P[k] = new Program(...P[k]);
  // --- Data
  const tx = {}, names = ['oak_bark', 'ash_bark', 'smooth_bark'], lin = ['oak_bark_n', 'ash_bark_n', 'smooth_bark_n'], png = ['ash_leaf', 'oak_leaf', 'maple_leaf', 'leaves'];
  const [td, baked, body] = await Promise.all([unpack('data/trees.json').then((x) => (step(0.12, 'Growing the wood'), x)), light(C.hole.n).then((x) => (step(0.08, 'Reading how light travels'), x)), unpack('data/body.json'), soils().then((x) => { tx.soil = x; step(0.14, 'Loading bark and soil'); }), ...names.map(async (n) => { tx[n] = await image(`tex/${n}.jpg`, {}); step(0.02, 'Loading bark and soil'); }), ...lin.map(async (n) => { tx[n] = await image(`tex/${n}.jpg`, { linear: true }); step(0.02, 'Loading bark and soil'); }), ...png.map(async (n) => { tx[n] = await image(`tex/${n}.png`, { flip: n !== 'leaves', cut: n !== 'leaves', wrapT: gl.CLAMP_TO_EDGE, repeat: n !== 'leaves' }); step(0.02, 'Loading leaves'); })]);
  step(0.05, 'Mixing the sky'); await tick(); const sky = makeSky(), gi = makeGI(sky);
  step(0.1, 'Laying the ground'); await tick();
  const hgt = texture(C.GRID.w, C.GRID.h, gl.getExtension('OES_texture_float_linear') ? 'r32f' : 'r16', { data: C.heights }), shel = texture(C.SH.w, C.SH.h, 'r8', { data: Uint8Array.from(C.shelterGrid, (v) => v * 255) });
  const grid = [C.GRID.x0, C.GRID.z0, C.GRID.w, C.GRID.h], shelBox = [C.GRID.x0 - 2.5, C.GRID.z0 - 2.5, C.SH.w * 5, C.SH.h * 5], ctl = paint(grid[0], grid[1], grid[2] - 1, grid[3] - 1, 960, 1040); let near, ctlN, ground;
  const pond = ponds();
  // --- Trees: one buffer per kind and detail level, refilled when the camera moves.
  const picture = (k, list) => { const data = new Float32Array(Math.max(1, list.length) * 8), ib = buffer(data, true), q = k.lods[2], p = [td[q.branches.key + 'p'], td[q.leaves.key + 'p']]; let w = 0, h = 0; for (const a of p) for (let i = 0; i < a.length; i += 4) { w = Math.max(w, Math.sqrt(a[i] * a[i] + a[i + 2] * a[i + 2])); h = Math.max(h, a[i + 1]); } return { data, ib, n: 0, w: w / 32767 * k.M * 1.08, h: h / 32767 * k.M * 1.04, on: -1, v: vao([[4, ib, 4, gl.FLOAT, false, 32, 0, 1], [5, ib, 4, gl.FLOAT, false, 32, 16, 1]]).v }; };
  const kinds = td.meta.kinds.map((k, i) => { const list = C.trees.filter((t) => t.k === i), lods = [...k.lods, k.lods[2]].map((L, l) => { const ib = buffer(new Float32Array(Math.max(1, list.length) * 8), true), o = { ib, n: 0, data: new Float32Array(Math.max(1, list.length) * 8) }; for (const part of ['branches', 'leaves']) { const q = L[part]; if (!q) continue; const a = buffer(td[q.key + 'p']), b = buffer(td[q.key + 'a']), c = buffer(td[q.key + 't']), ix = td[q.key + 'i']; o[part] = vao([[0, a, 4, gl.SHORT, true], [1, b, 4, gl.UNSIGNED_BYTE, true], [2, c, 2, gl.UNSIGNED_SHORT, true], [4, ib, 4, gl.FLOAT, false, 32, 0, 1], [5, ib, 4, gl.FLOAT, false, 32, 16, 1]], part === 'leaves' ? halves(ix) : ix); } if (l === 3) o.branches.n = Math.floor(o.branches.n / 9) * 3; if (o.leaves) o.half = Math.ceil(o.leaves.n / 12) * 6; return o; }); return { ...k, i, list, lods, card: picture(k, list) }; });
  for (const t of C.trees) { const d = C.nearest(t.x, t.z), k = kinds[t.k]; const amt = d.h && t.k < 5 ? Math.max(0, 1 - Math.max(0, d.d - 1.8) / 4) * (0.5 + 0.5 * t.ph) : 0; const from = d.h ? C.pointAt(d.l, Math.max(0, d.s - 9)) : [0, 0], a = Math.atan2(from[1] - t.z, from[0] - t.x); const face = (((a + t.yaw) / 6.28318) % 1 + 1) % 1; t.inst = [t.x, t.y - 0.04, t.z, t.h / k.H, t.yaw, t.ph, t.lean, Math.floor(face * 63.99) + Math.min(0.98, amt)]; }
  // Without leaves half the cards are drawn, as bare twigs. Farther trees pay for them with as many of their thinnest branches, so winter draws no more triangles than before.
  const bare = (k, w) => w.on[k.sp] < 0.1, cards = (k, l, w) => (bare(k, w) ? l.half : l.leaves.n), wood = (k, l, w) => l.branches.n - (l.half && l !== k.lods[0] && bare(k, w) ? l.half : 0);
  const TINT = { maple: [0.68, 0.62, 0.56, 1], hazel: [0.54, 0.43, 0.34, 1], birch: [0.68, 0.63, 0.5, 1] }, POLE = [[1.05, 1.13, 0.98, 1], [1.7, 1.75, 1.6, 1], [0.80, 0.72, 0.48, 1]], tint = (k) => POLE[k.i] || TINT[k.sp] || [0.78, 0.74, 0.64, 1]; // young stems are pale, grey-green in the sun, as in the video
  const SIDES = 8, CELL = [96, 192], album = target(['srgb8', 'rgba8'].map((f) => texture(SIDES * CELL[0], kinds.length * CELL[1], f, { levels: 4 }))), sheet = target(['srgb8', 'rgba8'].map((f) => texture(4 * CELL[0], 4 * CELL[1], f, { levels: 3 })), texture(4 * CELL[0], 4 * CELL[1], 'depth', { nearest: true })), mips = (t) => t.tex.forEach((x) => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(x.target, x.t); gl.generateMipmap(x.target); });
  /** Takes the pictures of the far trees, again when leaves have come or gone. */
  function pose(s) {
    let fresh = false; for (const k of kinds) { const on = s.on[k.sp], c = k.card, l = k.lods[2]; if (Math.abs(on - c.on) < 0.04 && on < 0.1 === c.on < 0.1) continue; c.on = on; fresh = true;
      for (let v = 0; v < SIDES; v++) {
        bind(sheet); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const u = { uKind: [k.M, k.H, k.tr, 0], uCard: [c.w, c.h, v / SIDES * 2 * Math.PI], uOn: on, uTwig: twig, uAut: s.aut[k.sp] };
        P.pose.use({ ...u, uLeaf: 0, uTex: tx[BARK[k.sp] + '_bark'], uTint: tint(k) }); gl.bindVertexArray(l.branches.v); gl.drawElements(gl.TRIANGLES, l.branches.n, l.branches.it, 0); P.pose.use({ uLeaf: 1, uTex: tx[LEAFT[k.sp] + '_leaf'] }); gl.bindVertexArray(l.leaves.v); gl.drawElements(gl.TRIANGLES, cards(k, l, s), l.leaves.it, 0);
        mips(sheet); bind(album); gl.viewport(v * CELL[0], k.i * CELL[1], ...CELL); gl.disable(gl.DEPTH_TEST); P.shrink.use({ uA: sheet.tex[0], uB: sheet.tex[1] }); full();
      } } if (fresh) mips(album);
  }
  const rnd = (n, s) => { const r = C.rng(s), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  /** Small things strewn within r metres of the player: n of them, none nearer than from. dx, dz move them against another kind with the same dice. */
  const strew = (mesh, n, r, seed, from = 0, dx = 0, dz = 0) => { const a = rnd(n, seed), ib = buffer(a, true); return { ...mesh(ib), ib, a, out: new Float32Array(n * 4), num: 0, r, from, dx, dz }; };
  const [n0, r0, n1, r1] = Q.tuft, tufts = [strew(tuftMesh, n0, r0, 3), strew(tuftMesh, n1, r1, 3, r0 * 0.8)], herbs = [0, 1].map((i) => strew(herbMesh, Q.herb[0] >> 1, Q.herb[1], 6, 0, i * 0.37, i * 0.61)), litter = strew((ib) => vao([[4, ib, 4, gl.FLOAT, false, 0, 0, 1]], new Uint16Array([0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4, 3, 4, 6, 4, 7, 6, 4, 5, 7, 5, 8, 7])), Q.lit, 6.5, 4), drops = vao([[4, buffer(rnd(9000, 5)), 4, gl.FLOAT, false, 0, 0, 1]]);
  // --- Course furniture
  step(0.1, 'Hanging the chains'); await tick();
  const white = G.canvasTex(4, 4, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); }), chTex = G.chainTex(), twig = G.twigTex(), cm = G.chainMesh(), stat = [];
  const hand = G.upload(body.handp, even(body.handn, body.handi, 7), body.handc, body.handi), shoe = G.upload(body.shoep, body.shoen, body.shoec, body.shoei);
  for (const h of C.holes) furniture(h); landmarks();
  const ubo = gl.createBuffer(), UB = new Float32Array(16 * 6 + 4 * 26); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, UB.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
  const shTex = texture(SHN, SHN, 'depth', { depth: 4, array: true, levels: 1, compare: true }), shF = [0, 1, 2, 3].map((i) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, shTex.t, 0, i); gl.drawBuffers([gl.NONE]); return f; }), shM = [IDENT, IDENT, IDENT], far = { lay: 3, todo: [], L: [0, 1, 0], on: -1 };
  step(0.1, 'Compiling the light'); await tick();
  let R = null, forget = true, prevVP = IDENT, frame = 0, eCur = 0, lastPre = 0, first = true, primed = false; const expo = [0, 1].map(() => target([texture(1, 1, 'r16f', { nearest: true })]));
  settle(baked);
  

  function size() {
    const dpr = fine(), W = Math.max(2, Math.round(canvas.clientWidth * dpr)), H = Math.max(2, Math.round(canvas.clientHeight * dpr)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const w = Math.max(2, Math.round(W * api.scale)), h = Math.max(2, Math.round(H * api.scale)), f = Math.max(FINE, api.scale), sw = Math.round(W * f), sh = Math.round(H * f); if (R && R.w === w && R.h === h && R.sum[0].w === sw && R.sum[0].h === sh) return; const keep = R?.sum[0].w === sw && R.sum[0].h === sh; R?.all.forEach(free);
    const q = Math.min(1, start / api.scale), mk = (a, b, f = 'rgba16f', o) => target([texture(a, b, f, o)]), dep = () => texture(w, h, 'depth', { nearest: true }), flat = (t) => Object.assign(t, { flat: target(t.tex.slice(0, 1)), last: target(t.tex.slice(-1)) }); // one colour alone, for a pass that reads the depth or has one thing to say
    const sum = keep ? R.sum : [0, 1].map(() => mk(sw, sh)); if (!keep) { if (R && !forget) { const a = R.sum[1 - (frame & 1)], b = sum[1 - (frame & 1)]; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.f); gl.blitFramebuffer(0, 0, a.w, a.h, 0, 0, b.w, b.h, gl.COLOR_BUFFER_BIT, gl.LINEAR); bind(null); /* deleting one that is still bound upsets a driver */ } else forget = true; R?.sum.forEach(free); }
    R = { w, h, sum, hdr: [0, 1].map(() => flat(target([texture(w, h, 'rgba16f')], dep()))), fog: [0, 1].map((i) => { const a = Math.ceil(w * q / Q.fog), b = Math.ceil(h * q / Q.fog); return flat(target([a, a].slice(i).map(() => texture(a, b, 'rgba16f')))); }), ao: [0, 1].map(() => mk(w * q >> 1, h * q >> 1, 'rgba8')), bloom: [] }; /* q: air, contact shade and glow are soft and stay as coarse as the mode begins */ for (let a = w * q >> 1, b = h * q >> 1, i = 0; i < 7 && a > 4 && b > 4; i++, a >>= 1, b >>= 1) R.bloom.push([mk(a, b), mk(a, b)]); R.all = [...R.hdr, ...[...R.hdr, ...R.fog].map((t) => [t.flat, t.last]).flat(), ...R.fog, ...R.ao, ...R.bloom.flat()];
  }
  const inSight = (o, cam) => !o.far || (o.m[12] - cam[0]) ** 2 + (o.m[14] - cam[2]) ** 2 < o.far * o.far;
  /** True when a mesh can show between these planes: a ball around it, set by its matrix, which never scales. */
  const inView = (o, pl) => { const { m, mesh: { c, r } } = o; return M.seen(pl, m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12], m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13], m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14], r); };
  const foc = (s, r) => [s.cam[0] + s.fwd[0] * r * 0.6, 0, s.cam[2] + s.fwd[2] * r * 0.6];
  /** Keeps what is in view and near enough, by the sum the shaders do for the place, and draws it: nine tufts in ten are behind you or beside the picture. */
  function sow(o, s, pl) {
    const { a, out, r: R } = o, w = 2 * R, [fx, , fz] = foc(s, R), [cx, , cz] = s.cam, far = R * R, near = (o.from * 0.8) ** 2; let n = 0;
    for (let i = 0; i < a.length; i += 4) { let x = (a[i] + o.dx) % 1 * w, z = (a[i + 1] + o.dz) % 1 * w; x += Math.floor((fx - x) / w + 0.5) * w; z += Math.floor((fz - z) / w + 0.5) * w; const d = (x - cx) ** 2 + (z - cz) ** 2; if (d > far || d < near || !M.seen(pl, x, C.ground(x, z) + 0.2, z, 0.6)) continue; out[n++] = a[i]; out[n++] = a[i + 1]; out[n++] = a[i + 2]; out[n++] = a[i + 3]; }
    if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, o.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, n); gl.bindVertexArray(o.v); gl.drawElementsInstanced(gl.TRIANGLES, o.n, o.it, 0, n / 4);
  }
  function lodFill(cam, pl) {
    const [cx, , cz] = cam, n = Q.near;
    for (const k of kinds) { k.card.n = 0; k.lods.forEach((l) => { l.n = 0; }); for (const t of k.list) { const d = Math.sqrt((t.x - cx) ** 2 + (t.z - cz) ** 2), r = t.h * 0.62 + 1; if (!M.seen(pl, t.x, t.y + t.h * 0.5, t.z, r)) continue; const l = d > Q.card * (0.9 + 0.2 * t.ph) ? k.card : k.lods[d < (k.i > 2 ? 17 : 13) * n ? 0 : d < 38 * n ? 1 : d < Q.thin ? 2 : 3]; l.data.set(t.inst, l.n++ * 8); } for (const l of [k.card, ...k.lods]) if (l.n) { gl.bindBuffer(gl.ARRAY_BUFFER, l.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.data, 0, l.n * 8); } }
  }
  const season = (k, s) => ({ uTintL: s.tint[k.sp], uAut: s.aut[k.sp], uBlos: [k.sp === 'ivy' ? 0.8 : 0, 0, 0, k.sp === 'hawthorn' ? s.blossom : 0] });
  const treeUni = (k, w) => ({ uKind: [k.M, k.H, k.tr, k.i === 5 || k.i === 6 || k.i === 8 ? 1 : 0], uShelBox: shelBox, uShel: shel, uOn: w.on[k.sp] });
  /** Draws trees into the shadow map that is bound. */
  function cast(k, lod, list, mm, s) {
    const buf = k.shB ||= new Float32Array(Math.max(1, k.list.length) * 8), n = list.length; if (!n) return; for (let i = 0; i < n; i++) buf.set(list[i].inst, i * 8); gl.bindBuffer(gl.ARRAY_BUFFER, lod.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8);
    P.tsh.use({ ...treeUni(k, s), uM: mm, uLeaf: 0, uTex: tx[LEAFT[k.sp] + '_leaf'] }); gl.bindVertexArray(lod.branches.v); gl.drawElementsInstanced(gl.TRIANGLES, lod.branches.n, lod.branches.it, 0, n); if (lod.leaves && !bare(k, s)) { P.tsh.use({ uLeaf: 1 }); gl.bindVertexArray(lod.leaves.v); gl.drawElementsInstanced(gl.TRIANGLES, lod.leaves.n, lod.leaves.it, 0, n); }
  }
  const under = []; // the trees one shadow map needs, one kind at a time
  function shadows(s) {
    const L = s.key, up = Math.abs(L[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0], z = L, x = M.norm(M.cross(up, z)), y = M.cross(z, x); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2.5); gl.viewport(0, 0, SHN, SHN);
    const box = (r, ctr) => { const tx_ = 2 * r / SHN, px = Math.round(M.dot(ctr, x) / tx_) * tx_, py = Math.round(M.dot(ctr, y) / tx_) * tx_, pz = M.dot(ctr, z), p = [0, 1, 2].map((k) => x[k] * px + y[k] * py + z[k] * pz); return M.mul(M.ortho(-r, r, -r, r, -170, 170), M.view(x, y, z, p)); }, reach = (k, ctr, r, pl, out) => { out.length = 0; for (const t of k.list) if ((t.x - ctr[0]) ** 2 + (t.z - ctr[2]) ** 2 < (r + 45) ** 2 && M.seen(pl, t.x, t.y + t.h * 0.5, t.z, t.h * 0.6)) out.push(t); return out; };
    for (let c = 0; c < 2; c++) {
      if (!first && frame % (c ? 4 : 2) !== c) continue; // one of them a frame at most
      const r = SPLIT[c], f = r * 0.55, ctr = [s.cam[0] + s.fwd[0] * f, s.cam[1], s.cam[2] + s.fwd[2] * f], mm = shM[c] = box(r, ctr), pl = M.planes(mm); gl.bindFramebuffer(gl.FRAMEBUFFER, shF[c]); gl.clear(gl.DEPTH_BUFFER_BIT);
      for (const k of kinds) cast(k, k.lods[c ? bare(k, s) ? 2 : 3 : 1], reach(k, ctr, r, pl, under), mm, s);
      P.psh.use({ uL: mm }); for (const l of [stat, s.items]) for (const o of l) if (o.shadow !== false && inSight(o, s.cam) && inView(o, pl)) { P.psh.use({ uM: o.m }); gl.bindVertexArray(o.mesh.v); gl.drawElements(gl.TRIANGLES, o.mesh.n, o.mesh.it, 0); }
    }
    // The far one takes a million triangles. It only changes when you move or the light does, and is then drawn into a spare layer over a few frames, which takes its place when it is done.
    const gone = far.at ? Math.sqrt((far.at[0] - s.cam[0]) ** 2 + (far.at[2] - s.cam[2]) ** 2) : 1e9, now = first || gone > 40;
    if (now || (!far.todo.length && (gone > 3 || M.dot(L, far.L) < 1 - 2e-6 || Math.abs(s.leafOn - far.on) > 0.02))) {
      Object.assign(far, { at: [...s.cam], L: [...L], on: s.leafOn, mm: box(SPLIT[2], s.cam), todo: [] }); const pl = M.planes(far.mm); for (const k of kinds) { const l = reach(k, s.cam, SPLIT[2], pl, []), step = Math.ceil(1e5 / ((k.lods[3].branches.n + (k.lods[3].leaves?.n || 0)) / 3)); for (let i = 0; i < l.length; i += step) far.todo.push([k, l.slice(i, i + step)]); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, shF[5 - far.lay]); gl.clear(gl.DEPTH_BUFFER_BIT);
    } else if (far.todo.length) gl.bindFramebuffer(gl.FRAMEBUFFER, shF[5 - far.lay]);
    if (far.todo.length) { let room = 1e5; while (far.todo.length && (now || room > 0)) { const [k, l] = far.todo.pop(); cast(k, k.lods[3], l, far.mm, s); room -= l.length * (k.lods[3].branches.n + (k.lods[3].leaves?.n || 0)) / 3; } if (!far.todo.length) { far.lay = 5 - far.lay; shM[2] = far.mm; } }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true);
  }
  function frameBlock(s, VP) {
    const u = UB; let o = 0; const m = (a) => { u.set(a, o); o += 16; }, v = (...a) => { u.set(a.length === 1 ? a[0] : a, o); o += 4; }; m(VP); m(M.invert(VP)); m(prevVP); shM.forEach(m);
    v([...s.cam, s.t]); v([...s.key, 0]); v([...s.keyC, s.cloudShadow]); v(s.wind.d[0], s.wind.d[1], s.wind.v, s.wind.gust); s.wind.waves.forEach((w) => v(w.k, w.a, w.p, w.skew)); v(s.wet, s.puddle, s.snow, s.rain); v(s.leafOn, s.autumn, s.fresh, s.frost); v(s.fog, s.fogFall, s.mist, s.night); v(s.cloudOff[0], s.cloudOff[1], s.cover, s.soft); v(...SPLIT, far.lay);
    for (const l of [0, 1, 2]) { const q = s.lamps[l]; v(q ? [...q.p, q.r] : [0, 0, 0, 0]); v(q ? [q.c[0] * s.pre, q.c[1] * s.pre, q.c[2] * s.pre, 1] : [0, 0, 0, 0]); } v(gi.meta.x0, gi.meta.z0, gi.meta.s, gi.meta.nx); v(gi.meta.nz, 6, gi.meta.open, frame % 4096); v(R.w, R.h, Math.log2(R.w / R.sum[0].w) - 0.4, 0); v([...s.glow, 0]); v(0, 0, 0, 0); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, u);
  }
  function scene(s, VP) {
    const lit = { uShadow: shTex, ...gi.tex, uSkySH: sky.sh, uEnv: sky.env, uCov: sky.cov, uNoise: sky.noise }, gr = { uHgt: hgt, uCtl: ctl, uCtlN: ctlN, uGrid: grid, uNear: near, uShelBox: shelBox, uShel: shel, uHerb: s.herb };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const pl = M.planes(VP); lodFill(s.cam, pl);
    const prop = (o) => { if (o.ghost || !inSight(o, s.cam) || !inView(o, pl)) return; if (o.sign) { o.tex = o.sign(); o.sign = null; } P.prop.use({ uM: o.m, uTex: o.tex || white, uColor: o.color || [1, 1, 1], uLook: o.look || NONE, uFoil: o.foil || BLACK, uInk: o.ink || BLACK, uTear: o.tear || NONE, uEmis: (o.emis || [0, 0, 0]).map((v) => v * s.pre), uGy: o.gy ?? 0, uSnowy: o.snowy ? 1 : 0, uHeld: o.held || 0, uHand: o.shadow === false ? 1 : 0, uHit: s.hit, uPush: s.push }); gl.bindVertexArray(o.mesh.v); gl.drawElements(gl.TRIANGLES, o.mesh.n, o.mesh.it, 0); }; P.prop.use(lit); for (const l of [s.items, stat]) for (const o of l) if (!o.front) prop(o);
    if (api.sub) api.sub('props'); P.bark.use(lit); for (const k of kinds) { const b = BARK[k.sp]; P.bark.use({ ...treeUni(k, s), uTex: tx[b + '_bark'], uNrm: tx[b + '_bark_n'], uTint: tint(k) }); for (const l of k.lods) if (l.n) { gl.bindVertexArray(l.branches.v); gl.drawElementsInstanced(gl.TRIANGLES, wood(k, l, s), l.branches.it, 0, l.n); } }
    if (api.sub) api.sub('bark'); P.leaf.use({ ...lit, uTwig: twig }); for (const k of kinds) { P.leaf.use({ ...treeUni(k, s), ...season(k, s), uTex: tx[LEAFT[k.sp] + '_leaf'] }); for (const l of k.lods) if (l.n && l.leaves) { gl.bindVertexArray(l.leaves.v); gl.drawElementsInstanced(gl.TRIANGLES, cards(k, l, s), l.leaves.it, 0, l.n); } }
    P.card.use({ ...lit, uA: album.tex[0], uB: album.tex[1] }); for (const k of kinds) if (k.card.n) { P.card.use({ ...treeUni(k, s), ...season(k, s), uCard: [k.card.w, k.card.h, k.i, k.sp === 'ivy' ? 0.6 : 0] }); gl.bindVertexArray(k.card.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k.card.n); }
    if (api.sub) api.sub('leaf'); P.ter.use({ ...lit, ...gr, uMat: tx.soil, uGrassT: s.grass, uPrev: R.hdr[1 - (frame & 1)].tex[0], uPrevD: R.hdr[1 - (frame & 1)].depth }); gl.bindVertexArray(ground.v); const shows = (q) => M.seen(pl, q.c[0], q.c[1], q.c[2], q.r); for (let i = 0, l = ground.tiles; i < l.length; i++) { let n = 0; const o = l[i].o; for (; i < l.length && shows(l[i]); i++) n += l[i].n; if (n) gl.drawElements(gl.TRIANGLES, n, ground.it, o * 4); }
    if (api.sub) api.sub('terrain'); P.water.use(lit); gl.bindVertexArray(pond.v); gl.drawElements(gl.TRIANGLES, pond.n, pond.it, 0);
    P.tuft.use({ ...lit, ...gr, uMat: tx.soil, uGrassT: s.grass }); for (const o of tufts) { P.tuft.use({ uR: o.r, uIn: o.from, uFoc: foc(s, o.r) }); sow(o, s, pl); }
    if (s.herb > 0.05) { P.herb.use({ ...lit, ...gr, uR: Q.herb[1], uFoc: foc(s, Q.herb[1]) }); for (const [i, l] of ['ash', 'maple'].entries()) { P.herb.use({ uTex: tx[l + '_leaf'], uAlt: i }); sow(herbs[i], s, pl); } }
    if (s.snow < 0.03) { P.lit.use({ ...lit, ...gr, uR: litter.r, uFoc: foc(s, litter.r), uTex: tx.leaves, uFall: s.fall }); sow(litter, s, pl); }
    if (api.sub) api.sub('grass'); P.sky.use({ uTrans: sky.trans, uView: sky.view, uCloudA: sky.a, uCloudB: sky.b, uCloudMix: sky.mix, uTrueSun: s.sun, uMoonD: s.moon, uMoonC: s.moonC, uSunDisc: s.sunDisc, uGmst: s.gmst, uPre: s.pre }); gl.depthMask(false); full(); gl.bindVertexArray(null);
    const loose = s.snow < 0.03 ? Math.min(220, Math.max(0, s.wind.v - 1.5) * (22 + 18 * s.autumn)) : 0; if (s.rain > 0.01 || s.snowing > 0.01 || loose > 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.8); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.CONSTANT_ALPHA); /* alpha tells the frames pass that this moves */ for (const [k, amt, sn, R0, v] of [['r', s.rain, 0, 9, 7.6], ['s', s.snowing, 1, 8, 1.25]]) if (amt > 0.01) { P.pre.use({ ...lit, ...gr, uBlow: s.blown, uP: [sn, R0, v, amt] }); gl.bindVertexArray(drops.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sn ? 9000 : 8000); } if (loose > 1) { P.pre.use({ ...lit, ...gr, uBlow: s.blown, uP: [2, 9, 0.45, 1] }); gl.bindVertexArray(drops.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, loose | 0); } if (s.rain > 0.01) { P.spl.use({ ...lit, ...gr, uP: [0, 0, 0, s.rain] }); gl.bindVertexArray(drops.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 900); } gl.disable(gl.BLEND); }
    if (s.veil) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.ONE); P.veil.use({ uExp: expo[eCur].tex[0], uVeil: s.veil.c, uDark: [...s.veil.k, ...s.veil.way] }); full(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
    gl.depthMask(true); if (s.items.some((o) => o.front)) { P.prop.use(lit); for (const o of s.items) if (o.front) prop(o); }
  }

  const api = {
    quality, pace: Q.pace || 24, scale: start, least: 0.5 * unit, most: 1, get share() { return R ? R.w * R.h / (canvas.clientWidth * canvas.clientHeight * own() ** 2) : 0; }, kinds, sky, stat, white, G, tx, hand, shoe,
    /** Mesh, skin and surface of a disc of somebody's own. Skins that have not been asked for in a while make room. */
    disc(x) {
      const st = stampOf(x), here = st && stampImage(st), l = lookOf(x), k = [x.id, x.color, l.r, x.seed, x.n, here ? st.id : ''].join(); let m = discs.get(k); if (!meshes.has(x.id)) meshes.set(x.id, G.discMesh(byId.get(x.id)));
      if (m) { discs.delete(k); discs.set(k, m); } else { if (discs.size > 23) { const [q, o] = discs.entries().next().value; gl.deleteTexture(o.tex.t); discs.delete(q); } const tex = G.discTex(x); discs.set(k, m = { mesh: meshes.get(x.id), tex, foil: tex.own && l.foil ? metal(l.foil) : [0, 0, 0], ink: metal(inkFor(l)), look: [l.rim ? 3.6 : l.r, 0, tex.own ? 0 : st.foil ? 2 : 1, (x.seed || 0) % 97 / 97] }); }
      m.look[1] = x.w || 0; return m;
    },
    get pack() { return pack ||= { mesh: G.packMesh(), tex: {} }; }, packTex(k) { return api.pack.tex[k] ||= G.packTex(PACKS[k]); },
    warm() { for (const k in P) P[k].ready(); },
    /** Moves the fine ground, its painting and the light to the hole in play. */
    hole(baked) { settle(baked); },
    render(s) {
      const pf = api.prof ? (n) => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); const t = performance.now(); api.prof[n] = (api.prof[n] || 0) + t - api.pt; api.pt = t; } : () => {}; if (api.prof) { bind(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); api.pt = performance.now(); }
      size(); if (first || s.instant) forget = true; const asp = R.w / R.h, V = M.view(s.right, s.up, [-s.fwd[0], -s.fwd[1], -s.fwd[2]], s.cam), lens = M.persp(s.fov, asp, 0.06, 1400), rim = S.LENS[0] + S.LENS[1] * (asp * asp + 1) / 4; lens[0] /= rim; lens[5] /= rim; /* the lens never shows what lies past the corners: do not draw it */ const still = M.mul(lens, V), jx = (halton(frame % 32 + 1, 2) - 0.5) / R.w, jy = (halton(frame % 32 + 1, 3) - 0.5) / R.h; lens[8] -= 2 * jx; lens[9] -= 2 * jy; const VP = M.mul(lens, V); if (first) prevVP = still;
      gl.disable(gl.SCISSOR_TEST); frameBlock(s, VP); pose(s); sky.update({ sun: s.sun, E: 10 * s.pre, haze: s.haze, cloud: s.cloud, instant: s.instant || first, speedUp: s.fast }); pf('sky'); shadows(s); if (api.prof) { bind(expo[0]); pf('shadow'); } frameBlock(s, VP);
      const lit = { uShadow: shTex, uSkySH: sky.sh, uEnv: sky.env, uCov: sky.cov, uNoise: sky.noise, uHgt: hgt }, ex = { uTrueSun: s.sun, uLeafC: s.leafGIset, uBare: s.grass.map((v, i) => v * [0.10, 0.135, 0.04][i]), uGrid: grid }; for (let i = primed && !s.instant ? 1 : 5; i--;) gi.update(lit, ex, !primed || s.instant); primed = true; pf('gi');
      const cur = R.hdr[frame & 1]; bind(cur); scene(s, VP);
      pf('scene'); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const D = cur.depth;
      const blur = (a) => { const q = 1 / a[0].w, r = 1 / a[0].h; bind(a[1]); P.blur.use({ uT: a[0].tex[0], uD: D, uS: [q, 0] }); full(); bind(a[0].flat || a[0]); P.blur.use({ uT: a[1].tex[0], uS: [0, r] }); full(); };
      bind(R.fog[0]); P.fog.use({ ...lit, ...gi.tex, uTrans: sky.trans, uView: sky.view, uCloudA: sky.a, uCloudB: sky.b, uCloudMix: sky.mix, uD: D, uGrid: grid, uTrueSun: s.sun }); full(); blur(R.fog); blur([R.fog[0].last, R.fog[1]]); pf('fog'); bind(R.ao[0]); P.ao.use({ uD: D }); full(); blur(R.ao); if (api.prof) { bind(expo[0]); pf('ao'); }
      bind(cur.flat); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.ONE); P.air.use({ uD: D, uFogT: R.fog[0].tex[0], uFarT: R.fog[0].tex[1], uAO: R.ao[0].tex[0] }); full(); gl.disable(gl.BLEND);
      const sum = R.sum[frame & 1]; bind(sum); P.taa.use({ uT: cur.tex[0], uD: D, uOld: R.sum[1 - (frame & 1)].tex[0], uExp: expo[eCur].tex[0], uJ: [jx, jy, lastPre ? s.pre / lastPre : 1, forget ? 1 : 0] }); full(); forget = false; pf('frames');
      let src = sum.tex[0]; R.bloom.forEach((b, i) => { bind(b[0]); P.down.use({ uT: src, uS: [0.5 / b[0].w, 0.5 / b[0].h], uFirst: i ? 0 : 1 }); full(); src = b[0].tex[0]; });
      pf('down'); const l = R.bloom.length - 1, ch = lastPre ? lastPre / s.pre : 1; bind(expo[1 - eCur]); P.exp.use({ uT: R.bloom[l][0].tex[0], uOld: expo[eCur].tex[0], uK: s.hold ? 0 : first || s.instant ? 1 : 1 - Math.exp(-s.dt * 1.5), uScale: ch, uMin: 0.03, uMax: 60, uKey: s.key0 }); full(); eCur = 1 - eCur; lastPre = s.pre;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = l; i > 0; i--) { bind(R.bloom[i - 1][0]); P.up.use({ uT: R.bloom[i][0].tex[0], uS: [1 / R.bloom[i][0].w, 1 / R.bloom[i][0].h] }); full(); } gl.disable(gl.BLEND);
      pf('up'); bind(null); P.out.use({ uLens: S.LENS.map((v) => v / rim), uT: sum.tex[0], uBloom: R.bloom[0][0].tex[0], uExp: expo[eCur].tex[0], uFade: s.fade ?? 1, uSat: s.sat, uGrain: 0.02 + 0.026 * s.night }); full(); prevVP = still; frame++; first = false; if (api.prof) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); const t = performance.now(); api.prof.out = (api.prof.out || 0) + t - api.pt; }
    },
  };
  return api;

  /** Grass, litter, soil and gravel as one layered texture, height in alpha: graphics cards allow only 16 textures per shader. */
  async function soils() {
    const n = 1024, all = new Uint8Array(n * n * 4 * 4), px = async (f) => { const b = await createImageBitmap(await (await get(`tex/${f}.jpg`)).blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, n, n); b.close(); return g.getImageData(0, 0, n, n).data; };
    await Promise.all(['grass', 'litter', 'dirt', 'gravel'].map(async (f, l) => { const [c, h] = await Promise.all([px(f), l < 3 ? px(f + '_h') : null]), o = l * n * n * 4; for (let i = 0; i < c.length; i += 4) { all[o + i] = c[i]; all[o + i + 1] = c[i + 1]; all[o + i + 2] = c[i + 2]; all[o + i + 3] = h ? h[i] : 255; } }));
    return texture(n, n, 'srgb8', { depth: 4, array: true, data: all, mips: true, repeat: true, aniso: 8 });
  }
  /** Every other leaf card first, so that half of them can be drawn. */
  function halves(ix) { const n = ix.length / 6, r = new ix.constructor(ix.length); for (let i = 0; i < n; i++) r.set(ix.subarray(i * 6, i * 6 + 6), (i % 2 ? Math.ceil(n / 2) + (i >> 1) : i / 2) * 6); return r; }
  /** Evens out normals: the creases modelled into the hand look like stripes in low sun. */
  function even(n, idx, times) { let a = Float32Array.from(n); for (; times--;) { const b = Float32Array.from(a); for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const v = idx[i + k] * 3, w = idx[i + (k + 1) % 3] * 3; for (let c = 0; c < 3; c++) b[v + c] += a[w + c]; } for (let i = 0; i < b.length; i += 3) { const l = 127 / (Math.hypot(b[i], b[i + 1], b[i + 2]) || 1); b[i] *= l; b[i + 1] *= l; b[i + 2] *= l; } a = b; } return Int8Array.from(a); }
  // --- Builders ------------------------------------------------------------------------------------
  function paint(x0, z0, w, h, W, H) { // R worn soil, G wood floor, B gravel, A fairway
    const [c, c2] = [0, 1].map(() => { const q = document.createElement('canvas'); q.width = W; q.height = H; return q; }), [g, g2] = [c, c2].map((q) => q.getContext('2d', { willReadFrequently: true })), sx = W / w; const run = (ch, fn, bl) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.setTransform(W / w, 0, 0, H / h, -x0 * W / w, -z0 * H / h); g.lineCap = g.lineJoin = 'round'; fn(); if ('filter' in g2) { g2.filter = `blur(${(bl * sx).toFixed(2)}px)`; g2.drawImage(c, 0, 0); } else { const k = Math.max(1, bl * sx * 1.5), a = Math.ceil(W / k), b = Math.ceil(H / k), e = document.createElement('canvas'); e.width = a; e.height = b; e.getContext('2d').drawImage(c, 0, 0, a, b); g2.imageSmoothingQuality = 'high'; g2.drawImage(e, 0, 0, W, H); } const d = g2.getImageData(0, 0, W, H).data; // Safari has no canvas blur: down and up again is close
      // one blur a layer: a blur on every stroke takes seconds
      for (let i = 0; i < d.length; i += 4) out[i + ch] = d[i]; }, out = new Uint8Array(W * H * 4).fill(255);
    const path = (l) => { g.beginPath(); l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); }, line = (l, wd, s) => { path(l); g.lineWidth = wd; g.strokeStyle = s; g.stroke(); }, dot = (x, z, r, s) => { g.beginPath(); g.arc(x, z, r, 0, 7); g.fillStyle = s; g.fill(); };
    run(1, () => { g.fillStyle = '#fff'; for (const p of [...C.WOODSX]) { path(p); g.closePath(); g.fill(); } g.lineCap = 'butt'; for (const { l, r } of C.lawns) { line(l, 2 * r, '#000'); dot(...l[0], r, '#000'); } g.lineCap = 'round'; }, 1.4);
    run(0, () => { // dirt
      g.globalCompositeOperation = 'lighter'; const here = (p) => p[0] > x0 - 9 && p[0] < x0 + w + 9 && p[1] > z0 - 9 && p[1] < z0 + h + 9; for (const t of C.trails) { const main = C.worn.includes(t); line(t, main ? 2.2 : 0.9, '#565656'); line(t, main ? 0.9 : 0.45, '#8a8a8a'); }
      for (const [l, w] of C.soil) for (const k of [2, 1.6, 1]) line(l, w * k, '#484848'); const bare = { 1: 5, 2: 5, 4: 4, 5: 2.2, 7: 5, 8: 6, 10: 6, 16: 3.6, 18: 8 }; for (const q of C.holes) { const spots = [...q.at.map((a) => a.basket), ...Object.values(q.tee), ...(q.dz ? [q.dz] : [])]; spots.forEach((p, k) => { if (!here(p)) return; const i = k >= q.at.length, r = !k && bare[q.n]; if (r) { dot(...p, r, '#555'); dot(...p, r * 0.7, '#555'); } dot(...p, i ? 2.6 : 3.4, i ? '#666' : '#555'); dot(...p, i ? 1.4 : 1.7, i ? '#888' : '#999'); }); }
      const r = C.rng(8); for (const t of C.worn) { const L = C.along(t, t.at(-1)).L; for (let i = 0; i < L * 3.8; i++) { const p = C.pointAt(t, r() * L); dot(p[0] + (r() - 0.5) * 4, p[1] + (r() - 0.5) * 4, 0.2 + r() * 0.5, '#444'); } }
      for (const q of C.hills) if (here([q.x, q.z])) for (let i = 0; i < 80; i++) { const a = r() * 6.28, d = q.r * (0.25 + 0.55 * r()); dot(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d, 0.15 + 0.4 * r(), '#ccc'); } // the sides of the two hills are trodden and torn
    }, 0.24);
    run(2, () => { for (const l of C.gravel) line(l, 2.1, '#fff'); for (const l of C.asphalt) line(l, 2.6, '#fff'); for (const l of C.roads) line(l, 2 * C.ROAD, '#fff'); for (const [l, r] of C.pads) for (const [k, s] of [[0.7, '#444'], [0, '#999'], [-0.7, '#fff']]) line(l, 2 * r + k, s); }, 0.12); run(3, () => { // black: a meadow nobody mows, grey: mown now and then, white: kept short
      const grey = '#4d4d4d', wide = { 4: 5, 5: 8, 6: 5, 7: 8, 8: 3, 9: 8, 12: 3.2, 13: 3, 14: 5, 15: 8 }; g.fillStyle = grey; g.fillRect(x0 - 9, z0 - 9, w + 18, h + 18); path(C.MEADOW); g.closePath(); g.fillStyle = '#000'; g.fill(); for (const l of C.gravel) line(l, 7, grey); line(C.holes[3].route.red, 24, grey); for (const q of C.holes) for (const t of Object.values(q.tee)) dot(...t, 7, grey);
      for (const q of C.holes) for (const { route, basket } of q.at) { for (const r of Object.values(route)) line(r, wide[q.n] || 11, '#fff'); dot(...basket, 5, '#fff'); }
      for (const q of C.hills) { dot(q.x, q.z, q.r * 0.86, '#1c1c1c'); if (q.flat > 1) dot(q.x, q.z, q.flat + 0.9, '#fff'); } // tussocks up the sides, short on top
    }, 0.8); return texture(W, H, 'rgba8', { data: out, mips: false });
  }
  function settle(baked) {
    const l = Object.values(C.hole.route).flat(), x = l.map((p) => p[0]), z = l.map((p) => p[1]), lo = (v, m) => Math.max(m + 2, Math.floor((v - 16) / 2) * 2), hi = (v, m) => Math.min(m - 2, Math.ceil((v + 16) / 2) * 2), x0 = lo(Math.min(...x), C.GRID.x0), z0 = lo(Math.min(...z), C.GRID.z0), w = hi(Math.max(...x), C.GRID.x0 + C.GRID.w - 1) - x0, h = hi(Math.max(...z), C.GRID.z0 + C.GRID.h - 1) - z0, q = Math.min(9.4, 2048 / Math.max(w, h));
    drop(ground); free(ctlN); near = [x0, z0, w, h]; ctlN = paint(...near, Math.round(w * q), Math.round(h * q)); ground = terrain(x0, z0, x0 + w, z0 + h); gi.load(baked); primed = false; first = true;
  }
  /** Fine around the hole in play, coarser over the park, and a plain beyond it. */
  function terrain(X0, Z0, X1, Z1) {
    const p = [], n = [], idx = [], tiles = [], T = 24, E = [C.GRID.x0, C.GRID.z0, C.GRID.x0 + C.GRID.w - 1, C.GRID.z0 + C.GRID.h - 1];
    const patch = (x0, z0, x1, z1, st, skip) => { const nx = Math.round((x1 - x0) / st), nz = Math.round((z1 - z0) / st), o = p.length / 3, wide = Math.ceil(nx / T), own = Array.from({ length: wide * Math.ceil(nz / T) }, () => []); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * st, z = z0 + j * st, a = (C.ground(x - 1, z) - C.ground(x + 1, z)) / 2, b = (C.ground(x, z - 1) - C.ground(x, z + 1)) / 2, l = Math.hypot(a, 1, b); let y = C.ground(x, z);
      if (st < 1) { const u = (((j === 0 || j === nz ? x : z) % 2) + 2) % 2; if (u && (i === 0 || i === nx || j === 0 || j === nz)) { const lx = j === 0 || j === nz ? 1 : 0, g0 = C.ground(x - lx * u, z - (1 - lx) * u), g1 = C.ground(x + lx * (2 - u), z + (1 - lx) * (2 - u)); y = g0 + (g1 - g0) * u / 2; } } // the rim follows the coarser mesh, or the sky shows through
      p.push(x, y, z); n.push(a / l * 127, 127 / l, b / l * 127, 0); if (i < nx && j < nz && !(skip && x >= skip[0] - 0.01 && x + st <= skip[2] + 0.01 && z >= skip[1] - 0.01 && z + st <= skip[3] + 0.01)) { const e = o + j * (nx + 1) + i; own[(j / T | 0) * wide + (i / T | 0)].push(e, e + nx + 1, e + 1, e + 1, e + nx + 1, e + nx + 2); } }
      for (const q of own) if (q.length) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of q) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[v * 3 + k]); hi[k] = Math.max(hi[k], p[v * 3 + k]); } tiles.push({ o: idx.length, n: q.length, c: lo.map((v, k) => (v + hi[k]) / 2), r: Math.hypot(...hi.map((v, k) => (v - lo[k]) / 2)) + 0.6 }); /* 0.6: snow lies on top */ for (const v of q) idx.push(v); } };
    patch(X0, Z0, X1, Z1, 0.5); patch(...E, 2, [X0, Z0, X1, Z1]); patch(E[0] - 960, E[1] - 960, E[2] + 960, E[3] + 960, 40, E); return { tiles, ...vao([[0, buffer(new Float32Array(p)), 3, gl.FLOAT], [1, buffer(new Int8Array(n)), 4, gl.BYTE, true]], new Uint32Array(idx)) };
  }
  function ponds() { const p = [], idx = []; for (const q of C.ponds) { const o = p.length / 3, cx = q.reduce((s, v) => s + v[0], 0) / q.length, cz = q.reduce((s, v) => s + v[1], 0) / q.length; const y = C.pondY[C.ponds.indexOf(q)]; p.push(cx, y, cz); q.forEach(([x, z]) => p.push(cx + (x - cx) * 1.12, y, cz + (z - cz) * 1.12)); q.forEach((_, i) => idx.push(o, o + 1 + i, o + 1 + (i + 1) % q.length)); } return vao([[0, buffer(new Float32Array(p)), 3, gl.FLOAT]], new Uint16Array(idx)); }
  /** Six sprigs that lean out from one root, unit height. */
  function herbMesh(ib) { const p = [], t = [], ix = [], r = C.rng(11); for (let b = 0; b < 6; b++) { const a = b * 1.047 + r() * 0.7, ca = Math.cos(a), sa = Math.sin(a), out = 0.35 + r() * 0.55, h = 0.7 + r() * 0.3, o = p.length / 3; for (let s = 0; s <= 3; s++) { const u = s / 3, d = out * u * (0.55 + 0.6 * u), y = h * (u - 0.32 * out * u * u * u); for (const e of [-1, 1]) { p.push(ca * d - sa * e * 0.42 * h, y - 0.1 * u * Math.abs(e), sa * d + ca * e * 0.42 * h); t.push(e * 0.5 + 0.5, u); } if (s < 3) { const i = o + s * 2; ix.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } } } return vao([[0, buffer(new Float32Array(p)), 3, gl.FLOAT], [3, buffer(new Float32Array(t)), 2, gl.FLOAT], [4, ib, 4, gl.FLOAT, false, 0, 0, 1]], new Uint16Array(ix)); }
  function tuftMesh(ib) { const p = [], t = [], ix = [], r = C.rng(5); for (let b = 0; b < 6; b++) { const a = r() * 6.28, d = 0.012 + r() * 0.07, cx = Math.cos(a * 3) * d, cz = Math.sin(a * 3) * d, w = 0.0024 + r() * 0.0014, h = 0.6 + r() * 0.5, le = 0.02 + r() * 0.07, o = p.length / 3; for (let s = 0; s <= 2; s++) { const u = s / 2, ww = w * (1 - u * u * 0.95), bx = cx + Math.cos(a) * le * u * u, bz = cz + Math.sin(a) * le * u * u; p.push(bx - Math.sin(a) * ww, h * u, bz + Math.cos(a) * ww, bx + Math.sin(a) * ww, h * u, bz - Math.cos(a) * ww); t.push(b, u, b + 0.5, u); if (s < 2) { const i = o + s * 2; ix.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } } } return vao([[0, buffer(new Float32Array(p)), 3, gl.FLOAT], [3, buffer(new Float32Array(t)), 2, gl.FLOAT], [4, ib, 4, gl.FLOAT, false, 0, 0, 1]], new Uint16Array(ix)); }
  function furniture(hole) {
    const B = hole.basket, gyB = C.foot(hole), next = C.next(hole), nextTee = next.tee.white, plates = {}, face = C.front(hole), wall = hole.up > 0;
    const at = (x, y, z, a = 0) => M.model([Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)], [x, y, z]), put = (mesh, m, o = {}) => stat.push({ mesh, m, snowy: true, ...o });
    put(G.basketMesh(hole.n), at(B[0], gyB, B[1]), { gy: gyB, far: 260 }); put(cm, at(B[0], gyB, B[1]), { gy: gyB, tex: chTex, far: 120 });
    if (wall) { // the plinth: boards that lean in, and a lid. Bare wood on hole 18, black on hole 8
      const { h, low, top } = C.PLINTH, m = new G.Mesh(), c = hole.n === 18 ? [142, 122, 98] : [38, 35, 33], y0 = -0.2, w0 = low + (low - top) * 0.2 / h; for (let i = 0; i < 4; i++) { const p = (r, y, s) => [[r, y, s], [-s, y, r], [-r, y, -s], [s, y, -r]][i]; m.quad([p(w0, y0, w0), p(w0, y0, -w0), p(top, h, -top), p(top, h, top)], [[0, 0], [0.75, 0], [0.6, h], [0.1, h]], c, 2); }
      m.box([0, h - 0.012, 0], [top + 0.004, 0.014, top + 0.004], c, 2); put(m.build(), at(B[0], gyB - hole.up, B[1], -face), { gy: gyB - hole.up, far: 260 });
    }
    // The number on a white plaque on the band, front and back, with an arrow to the next tee.
    const toNext = Math.atan2(nextTee[1] - B[1], nextTee[0] - B[0]), plate = (arrow) => () => plates[arrow] ||= G.canvasTex(256, 128, (x) => { x.fillStyle = '#eef1ec'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#20262a'; x.textAlign = 'center'; x.font = 'condensed 800 118px "Bricolage Grotesque",sans-serif'; x.fillText(hole.n, 128 - arrow * 34, 106); x.fillStyle = '#ff7a1a'; x.translate(128 + arrow * 74, 66); x.scale(arrow * 1.15, 1.15); x.beginPath(); x.moveTo(-34, -7); x.lineTo(8, -7); x.lineTo(8, -20); x.lineTo(38, 0); x.lineTo(8, 20); x.lineTo(8, 7); x.lineTo(-34, 7); x.fill(); });
    const nx = Math.cos(toNext) * -Math.sin(face) + Math.sin(toNext) * Math.cos(face), card = (w, h, uv = [[0, 1], [1, 1], [1, 0], [0, 0]]) => new G.Mesh().quad([[-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0]], uv).build(), cd = card(0.1, 0.05);
    // A card's own right-hand side is seen on the viewer's right; +z faces the viewer.
    for (const k of [1, -1]) put(cd, at(B[0] + Math.cos(face) * 0.304 * k, gyB + BASKET.chainTop + 0.06, B[1] + Math.sin(face) * 0.304 * k, k * Math.PI / 2 - face), { gy: gyB, sign: plate(nx > 0 === k > 0 ? -1 : 1), far: 90 });
    const rgbOf = (t) => ({ white: [233, 233, 226], yellow: [229, 189, 31], red: [185, 42, 32] })[t], back = new G.Mesh().tube([0, 0, -0.022], [0, 0, -0.003], 0.127, 0.127, 20, [92, 74, 56], 2, true).build();
    // The sign on a tee post, a little map: grass, water and paths as patches, the line of the hole and its number.
    const map = () => plates.map ||= G.canvasTex(256, 256, (x) => {
      const R = C.rng(hole.n * 7), T = hole.route.white, a = Math.atan2(B[1] - T[0][1], B[0] - T[0][0]), flat = T.map(([X, Z]) => [-(X - B[0]) * Math.sin(a) + (Z - B[1]) * Math.cos(a), (X - B[0]) * Math.cos(a) + (Z - B[1]) * Math.sin(a)]), side = flat.map((q) => q[0]), k = 176 / -flat[0][1], mid = (Math.min(...side) + Math.max(...side)) / 2;
      x.beginPath(); x.arc(128, 128, 126, 0, 7); x.clip(); x.fillStyle = '#6fae5c'; x.fillRect(0, 0, 256, 256); for (const c of ['#3f7fc0', '#d8613c', '#3f7fc0', '#d8613c', '#4c8b45']) { const p = R() * 6.28; x.fillStyle = c; x.beginPath(); x.ellipse(128 + Math.cos(p) * 104, 128 + Math.sin(p) * 104, 34 + R() * 34, 20 + R() * 22, R() * 3, 0, 7); x.fill(); }
      x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#f6f4e6'; x.lineWidth = 11; x.beginPath(); flat.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](128 + (u - mid) * k, 40 - v * k)); x.stroke(); x.fillStyle = '#ff7a1a'; x.beginPath(); x.arc(128 - mid * k, 40, 13, 0, 7); x.fill();
      x.textAlign = 'center'; x.font = 'condensed 800 150px "Bricolage Grotesque",sans-serif'; x.lineWidth = 20; x.strokeStyle = '#173324'; x.strokeText(hole.n, 128, 182); x.fillStyle = '#fff'; x.fillText(hole.n, 128, 182);
    });
    for (const t in hole.tee) { // turf mat, and left of its front the post with the sign
      const p = hole.tee[t], q = C.pointAt(hole.route[t], 9), a = Math.atan2(q[1] - p[1], q[0] - p[0]), y = C.ground(...p), m = new G.Mesh(); if (t !== 'red') m.box([-1.25, 0.0, 0], [1.5, 0.03, 0.75], [116, 116, 80], 3); // a loose mat, bleached to a pale olive in the video; red tees are bare ground
      if (hole.n === 11 && t === 'yellow') { for (const s of [-1, 1]) m.box([-1.25, 0.012, s * 0.785], [1.57, 0.045, 0.035], [112, 88, 62], 2); m.box([0.285, 0.012, 0], [0.035, 0.045, 0.75], [112, 88, 62], 2); m.box([-2.785, 0.012, 0], [0.035, 0.045, 0.75], [112, 88, 62], 2); } // the one with a plank edge
      const same = Object.keys(hole.tee).filter((q) => hole.tee[q].join() === p.join()), [u, z] = hole.n === 6 && t === 'yellow' ? [2.1, 1.4] : [0.1, -1.35]; if (same[0] === t) { m.tube([u, -0.1, z], [u, 0.4, z], 0.07, 0.07, 14, [92, 74, 56], 2); same.forEach((q, i) => m.tube([u, 0.31 - i * 0.09, z], [u, 0.39 - i * 0.09, z], 0.072, 0.072, 14, rgbOf(q), 0)); }
      put(m.build(), at(p[0], y, p[1], -a), { gy: y, far: 160 }); if (same[0] !== t) continue;
      const c = Math.cos(a), g = Math.sin(a), k = Math.SQRT1_2, M0 = M.model([-g, 0, c], [c * k, k, g * k], [-c * k, k, -g * k], [p[0] + c * (u - 0.01) - g * z, y + 0.46, p[1] + g * (u - 0.01) + c * z]); put(plates.face ||= card(0.125, 0.125), M0, { gy: y, sign: map, snowy: false, far: 90 }); put(back, M0, { gy: y, far: 120 });
    }
    if (hole.dz) { const y = C.ground(...hole.dz); put(new G.Mesh().box([0, 0.32, 0], [0.045, 0.32, 0.045], [225, 110, 30], 0).build(), at(hole.dz[0], y, hole.dz[1]), { gy: y, far: 120 }); }
    if (hole.n === C.gate.n) { const y = C.ground(...C.gate.p); put(G.gateMesh(C.gate.bars), at(C.gate.p[0], y, C.gate.p[1], -C.gate.a - Math.PI / 2), { gy: y, far: 260 }); }
    for (const { hole: n, p, dir, gate } of C.mandos) if (n === hole.n && !gate) { // a red arrow on the trunk, facing the tee
      const w = hole.tee.white, sd = Math.sign((w[0] - p[0]) * -dir[1] + (w[1] - p[1]) * dir[0]) || 1, nx = -dir[1] * sd, nz = dir[0] * sd, y = C.ground(...p), rt = Math.sign(dir[0] * nz - dir[1] * nx); // +x of a card facing (nx, nz) is (nz, -nx)
      const img = () => G.canvasTex(256, 160, (x) => { x.clearRect(0, 0, 256, 160); x.fillStyle = '#d0281c'; x.translate(128, 80); x.scale(rt, 1); x.beginPath(); x.moveTo(-104, -24); x.lineTo(20, -24); x.lineTo(20, -66); x.lineTo(108, 0); x.lineTo(20, 66); x.lineTo(20, 24); x.lineTo(-104, 24); x.fill(); }), T = [p[0] - dir[0] * 0.25, p[1] - dir[1] * 0.25];
      put(card(0.36, 0.225), at(T[0] + nx * 0.27, y + 2.1, T[1] + nz * 0.27, Math.atan2(nx, nz)), { gy: y, sign: img, far: 160 }); 
    }
  }
  /** What stands in the park besides the course: hedges and houses, lamps, a bench, a cabinet and trunks on the ground. */
  function landmarks() {
    const put = (mesh, x, z, a, o) => { const y = C.ground(x, z), c = Math.cos(a), s = Math.sin(a); stat.push({ mesh, m: M.model([c, 0, s], [0, 1, 0], [-s, 0, c], [x, y, z]), gy: y, snowy: true, ...o }); }, lamp = G.lampMesh();
    stat.push({ mesh: G.farMesh(HEDGES, HOUSES, C.ground), m: IDENT, gy: 0, snowy: true, shadow: false }); for (const p of C.lamps) put(lamp, ...p, 0, { far: 220 }); const seat = G.benchMesh(); for (const b of C.benches) put(seat, ...b.p, b.a, { far: 160 }); stat.push({ mesh: G.stoneMesh(C.stones, C.ground), m: IDENT, gy: 0, snowy: true, shadow: false });
    const table = G.tableMesh(), bin = G.binMesh(); for (const [x, z, a] of C.tables) put(table, x, z, a, { far: 200 }); for (const p of C.bins) put(bin, ...p, 0, { far: 160 }); stat.push({ mesh: G.pileMesh(C.pile, C.ground), m: IDENT, gy: 0, snowy: true }); put(G.rockMesh(0.75), ...FOUND.boulder, 0.6, { far: 260 }); put(G.boardMesh(), ...FOUND.board, { far: 160 });
    for (const q of C.stumps) put(G.stumpMesh(q), ...q.p, 0, { far: 160 });
    put(new G.Mesh().box([0, 0.9, 0], [0.24, 0.9, 0.55], [116, 124, 128], 0).build(), ...C.cabinet, C.bench.a, { far: 200 });
    for (const { a, b, r, up } of C.logs) { const y = (q) => C.ground(...q); stat.push({ mesh: new G.Mesh().tube([a[0], y(a) + up, a[1]], [b[0], y(b) + up * 0.9, b[1]], r, r * 0.85, 20, [128, 110, 88], 2, true).build(), m: IDENT, gy: y(a), snowy: true }); }
  }
}
