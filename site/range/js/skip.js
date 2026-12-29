// Ground contact for golf discs. No rendering, no randomness, no rule that knows what a skip is.
//
// The disc is a full rigid body: position, velocity, angular momentum L and symmetry axis n.
// Its skin is the mold's real cross-section turned around the axis: 72 slices of 14 strips. Every strip that
// is below the surface feels
//   1. the soil: stiff until it yields, then flowing at its bearing strength, plus the inertia of what it throws aside
//   2. the cover: grass, leaves or snow, pressed flat and dragged through
//   3. standing water: pressure 0.5 * rho * U * Un, the measured law for skipping stones
//   4. friction, against the slip of that very point, so spin counts
// The rim bends in series with the soil. What bends back while leaving returns only part of its energy.
// Between touches the same lift, drag and pitching moment as js/physics.js apply.
//
// Only + - * / and sqrt are used while simulating (IEEE exact), so every device gets the same bits.
import { DISCS, PLASTICS, WEAR, SURFACES, PHYS, LAWN } from './tune.js';

export const G = 9.81, NA = 72;
const sq = Math.sqrt, PI = 3.141592653589793, RAD = PI / 180;
export const sin = (x) => { let k = Math.floor(x / (2 * PI) + 0.5); x -= k * 2 * PI; if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const y = x * x; return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156 * (1 - y / 210))))))); };
export const cos = (x) => sin(x + PI / 2);
export const atan = (x) => { const s = x < 0 ? -1 : 1; x = Math.abs(x); const inv = x > 1; if (inv) x = 1 / x; for (let i = 0; i < 3; i++) x = x / (1 + sq(1 + x * x)); const y = x * x; let a = 8 * x * (1 - y * (1 / 3 - y * (1 / 5 - y * (1 / 7 - y * (1 / 9 - y / 11))))); if (inv) a = PI / 2 - a; return s * a; };
export const atan2 = (y, x) => x > 0 ? atan(y / x) : x < 0 ? (y >= 0 ? atan(y / x) + PI : atan(y / x) - PI) : (y > 0 ? PI / 2 : y < 0 ? -PI / 2 : 0);
export const asin = (x) => x >= 1 ? PI / 2 : x <= -1 ? -PI / 2 : atan(x / sq(1 - x * x));
const exp = (x) => { let n = Math.floor(x / 0.6931471805599453 + 0.5), r = x - n * 0.6931471805599453, s = 1 + r * (1 + r / 2 * (1 + r / 3 * (1 + r / 4 * (1 + r / 5 * (1 + r / 6 * (1 + r / 7)))))); while (n > 0) { s *= 2; n--; } while (n < 0) { s /= 2; n++; } return s; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---------- the disc ----------
/** Cross-section as [radius, height] in metres, from the centre underneath, round the rim, to the centre on top. */
export function profile(D, wear = 0) {
  const R = D.dia / 200, w = D.rim / 100, h = D.height / 100, dep = Math.min(D.rimDepth / 100, h - 0.0022), zp = (D.nose + WEAR.nose * wear) / 100, e = Math.min((D.edge + WEAR.edge * wear) / 1000, h / 3), f = Math.min(D.flat / 100, w * 0.6), b = D.bead / 1000, ri = R - w;
  // Wing underneath: from the end of the flat to where the rounded nose begins.
  const lx = R - ri - f, ll = sq(lx * lx + zp * zp), ux = lx / ll, uz = zp / ll;
  const p = [[0, dep], [ri * 0.6, dep], [ri, dep - 0.001]];
  if (b) p.push([ri - 0.0002, 0.0062 + b * 0.4], [ri - b * 0.55, 0.0026], [ri + 0.0012, -b * 0.35], [ri + f, 0.0002]); else p.push([ri, 0.0032], [ri + 0.0010, 0], [ri + f, 0]);
  p.push([ri + f + (lx - e * 0.9) * 0.55, zp * 0.42], [R - e * (1 - uz * 0.55) , zp - e * ux * 0.86], [R - e * 0.12, zp - e * 0.38], [R, zp + e * 0.12], [R - e * 0.5, zp + e * 0.82], [R - w * 0.62, zp + (h - zp) * 0.72], [ri - 0.004, h - D.dome / 100 * 0.9], [ri * 0.5, h - D.dome / 100 * 0.25], [0, h]);
  return p;
}
export function makeDisc(name, o = {}) {
  const D = { ...DISCS[name], ...(o.edit || {}) }, P = PLASTICS[o.plastic || 'Premium'], wear = clamp(o.wear || 0, 0, 1);
  const g = o.grams || D.grams, m = g / 1000, R = D.dia / 200, pr = profile(D, wear), cg = D.height / 100 * 0.47;
  const kz = PHYS.gyration * (R / 0.1055) * (R / 0.1055) * (0.91 + 0.04 * Math.min(D.rim, 2.5));
  const ri = R - D.rim / 100, inner = pr.findIndex((q) => q[1] < 0.0008 && q[0] > ri);
  return { name, D, P, wear, m, R, ri, inner, dep: pr[0][1], Iz: m * kz, It: m * (kz / 2 + 0.00003), prof: pr, nodes: pr.map(([r, z]) => [r, z - cg]), cg, A: PI * R * R,
    grip: P.grip * (1 + WEAR.grip * wear), flex: P.flex * 1e6, e2: P.rebound * P.rebound,
    cd0: D.cd0 + WEAR.cd0 * wear, cl0: D.cl0, cm0: D.cm0 + WEAR.cm0 * wear, cma: D.cma };
}

// ---------- the ground ----------
const TN = 256, tiles = new Map();
const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296 * 2 - 1; };
/** A repeating patch of real height, in metres. The renderer draws the very same patch. */
export function tile(name) {
  const S = SURFACES[name], key = [name, S.bump, S.wave, S.swell, S.roots || 0, S.rootCount || 0].join(); let T = tiles.get(name); if (T && T.key === key) return T;
  const cell = S.wave < 5 ? 0.008 : 0.02, size = cell * TN, h = new Float32Array(TN * TN), seed = name.length * 31 + name.charCodeAt(0);
  const layer = (wave, rms, sd) => { const n = Math.max(1, Math.round(size / wave)); const at = (i, j) => hash(((i % n) + n) % n, ((j % n) + n) % n, sd); let ss = 0; const o = new Float32Array(TN * TN);
    for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { const x = i / TN * n, y = j / TN * n, a = Math.floor(x), b = Math.floor(y), u = smooth(0, 1, x - a), v = smooth(0, 1, y - b); const q = (at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v; o[j * TN + i] = q; ss += q * q; }
    const k = rms / sq(ss / (TN * TN)); for (let i = 0; i < o.length; i++) h[i] += o[i] * k; };
  layer(S.wave / 50, S.bump / 1000, seed); layer(S.wave / 118, S.bump / 2200, seed + 7); layer(Math.min(1, size / 2), S.swell / 1000, seed + 13);
  let root = null;
  if (S.roots) { root = new Float32Array(TN * TN); const H = S.roots / 1000;
    for (let r = 0; r < (S.rootCount || 8); r++) { const x0 = (hash(r, 1, 5) + 1) / 2 * size, ang = hash(r, 2, 5) * 0.5, wob = 0.05 + 0.05 * hash(r, 3, 5), wid = 0.022 + 0.012 * hash(r, 4, 5), tall = H * (0.65 + 0.35 * hash(r, 6, 5));
      for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { const z = j * cell, x = i * cell; const c = x0 + wob * sin(z / size * 2 * PI * (1 + r % 2) + r) + ang * size / (2 * PI) * sin(2 * PI * z / size); let d = x - c; d -= Math.round(d / size) * size; const q = 1 - d * d / (wid * wid); if (q > 0) { const v = tall * sq(q); if (v > root[j * TN + i]) root[j * TN + i] = v; } } }
    for (let i = 0; i < h.length; i++) h[i] += root[i]; }
  T = { key, cell, size, h, root, n: TN }; tiles.set(name, T); return T;
}
const R0 = (name) => SURFACES[name].soil;
/** One surface row at a given firmness (0..1) and grass length (mm). Both are optional and continuous. */
function lawn(name, firm, length) {
  const R = SURFACES[name], S = { ...R, blades: 0 };
  if (/grass/.test(name)) { // between and beyond the two measured lengths, in proportion to the logarithm of the length
    const A = SURFACES['Short grass'], B = SURFACES['Long grass'], len = length ?? R.cover, lg = (v) => { let k = 0; while (v >= 2) { v /= 2; k++; } while (v < 1) { v *= 2; k--; } return k + v - 1; }, t = clamp((lg(len) - lg(LAWN.shortGrass)) / (lg(LAWN.longGrass) - lg(LAWN.shortGrass)), -0.6, 1.3);
    for (const k of ['coverLoad', 'coverDrag', 'coverMu', 'mat', 'stalk', 'bump']) S[k] = Math.max(0, A[k] + (B[k] - A[k]) * t); S.stalk = Math.min(1, S.stalk); S.cover = len; S.blades = clamp(t, 0, 1.3); S.film = 1;
  }
  if (R.soil && firm !== undefined) { const d = firm - LAWN.firmAt, k = exp(2.302585092994046 * LAWN.firmPower * d); S.strength *= k; S.stiff *= k; S.deep *= k; S.rebound *= Math.max(0.1, 1 + LAWN.firmSpring * d); S.softAt = clamp(S.softAt * (1 + LAWN.firmHold * d), 0.12, 1.4); }
  return S;
}
/** What a surface is like at this wetness (0..1) and temperature. Continuous in both. o: { firm, length }. */
export function condition(name, wet, temp = 15, o = {}) {
  const S = lawn(name, o.firm, o.length), lo = S.least || 0, w = lo + (1 - lo) * clamp(wet, 0, 1), P = PHYS;
  const slick = w < S.slickAt ? 1 + (S.slick - 1) * smooth(0, S.slickAt, w) : S.slick + (S.soakedMu - S.slick) * smooth(S.slickAt, 1, w);
  const x = w / S.softAt, x4 = x * x * x * x, soft = 1 - S.soften * (x4 / (1 + x4)) * (1 + 1 / (1 / S.softAt / S.softAt / S.softAt / S.softAt));
  let H = S.strength * Math.max(soft, 1 - S.soften) + S.firmDamp * 4 * w * (1 - w) * (1 - w) * 1.7, k = S.stiff * Math.max(soft, 1 - S.soften) * (1 + (S.firmDamp ? 3 * w * (1 - w) : 0)), damp = R0(name) ? 1 - LAWN.dampSpring * smooth(0, 0.4, w) : 1, e = S.rebound * (0.35 + 0.65 * Math.max(soft, 0)) * damp, mu = S.mu * slick, pond = S.pond * smooth(S.pondAt, 1, w), stick = S.stick * smooth(0.25, 0.8, w), cl = S.coverLoad * (1 - 0.45 * w), cover = S.cover * (1 - S.mat * w), cmu = S.coverMu * (1 + (slick - 1) * 0.8), drag = S.coverDrag * (1 + 0.5 * w + LAWN.wetBlades * S.blades * smooth(0, 0.35, w)), deep = S.deep * Math.max(soft, 1 - S.soften);
  if (name === 'Snow') { cl = S.coverLoad * (1 + 1.6 * w); drag = S.coverDrag * (1 + 1.6 * w); }
  // Frost only hardens ground that holds water.
  const fr = smooth(0, -5, temp) ? smooth(0, 5, -temp) * smooth(0, 0.3, w + 0.08) : 0;
  if (fr && name !== 'Asphalt' && name !== 'Artificial turf') { H += (P.frostStrength - H) * (H < P.frostStrength ? fr : 0); k += (6000 - k) * (k < 6000 ? fr : 0); e += (P.frostRebound - e) * fr; deep += 60 * fr; stick *= 1 - fr; }
  if (fr) { mu *= 1 + (P.frostMu / Math.max(slick, 0.3) - 1) * fr * smooth(0, 0.35, w); pond *= 1 - fr; cmu *= 1 - 0.25 * fr; }
  return { name, wet: w, temp, H: H * 1000, k: k * 1e6, deep: deep * 1e6, e2: e * e, mu, T: cover / 1000, cl: cl * 1000, drag, cmu, pond: pond / 1000, stick: stick * 1000, stalk: S.stalk || 0, rho: S.rho, roll: S.roll * (1 + w), cling: S.cling * smooth(0.1, 0.7, w) * (1 - fr), frost: fr, tile: tile(name), film: smooth(0.12, 0.7, w), cling2: S.film ? LAWN.bladeFilm * 1000 * smooth(0.05, 0.35, w) * (1 - fr) : 0 };
}
/** zones: [{ name, wet, from }] along x, in metres from the first touch. slope: rise per metre along x and z. */
export function makeGround(zones, o = {}) {
  const z = zones.map((q) => ({ from: q.from ?? -1e9, ...condition(q.name, q.wet, o.temp ?? 15, q) })).sort((a, b) => a.from - b.from); z[0].from = -1e9;
  const spot = o.spot || 0;
  return { z, sx: o.slopeX || 0, sz: o.slopeZ || 0, ox: spot * 0.3719 + 0.11, oz: spot * 0.2371 + 0.07, flat: !!o.flat };
}
const zoneAt = (g, x) => { let i = g.z.length - 1; while (i > 0 && x < g.z[i].from) i--; return g.z[i]; };
const hg = [0, 0, 0];
/** Height and slope of the firm ground. */
function heightAt(g, zn, x, z, out) {
  out[0] = g.sx * x + g.sz * z; out[1] = g.sx; out[2] = g.sz; if (g.flat) return;
  const T = zn.tile, u = (x + g.ox) / T.cell, v = (z + g.oz) / T.cell, a = Math.floor(u), b = Math.floor(v), f = u - a, k = v - b, i0 = a & 255, i1 = (a + 1) & 255, j0 = (b & 255) * TN, j1 = ((b + 1) & 255) * TN, h = T.h, p = h[j0 + i0], q = h[j0 + i1], r = h[j1 + i0], s = h[j1 + i1];
  out[0] += (p * (1 - f) + q * f) * (1 - k) + (r * (1 - f) + s * f) * k;
  out[1] += ((q - p) * (1 - k) + (s - r) * k) / T.cell; out[2] += ((r - p) * (1 - f) + (s - q) * f) / T.cell;
}
export const groundHeight = (g, x, z) => { heightAt(g, zoneAt(g, x), x, z, hg); return hg[0]; };
export const zoneOf = zoneAt;

// ---------- flight, same formulas as physics.js ----------
const F = [0, 0, 0], M = [0, 0, 0];
function air(s, d, m, wind) {
  const ux = s.vx - wind[0], uy = s.vy, uz = s.vz - wind[1], U = sq(ux * ux + uy * uy + uz * uz) || 1e-6, nx = s.nx, ny = s.ny, nz = s.nz;
  const un = clamp((ux * nx + uy * ny + uz * nz) / U, -1, 1), a = -asin(un), a6 = (a / 0.6) * (a / 0.6), w = 1 / (1 + a6 * a6 * a6), sa = -un, s2 = 2 * sa * sq(1 - un * un), b = a + 0.045;
  const cl = w * (d.cl0 + 2.95 * a) + (1 - w) * 1.32 * s2, cd = w * (d.cd0 + 2.25 * b * b) + (1 - w) * (d.cd0 + 1.05 * sa * sa);
  const cm = w * (d.cm0 + d.cma * a + (a > 0 ? 0.42 * a * a : -0.05 * a * a)) + (1 - w) * 0.13 * s2;
  const q = 0.5 * PHYS.airDensity * U * U * d.A;
  let ex = uy * nz - uz * ny, ey = uz * nx - ux * nz, ez = ux * ny - uy * nx; const e = sq(ex * ex + ey * ey + ez * ez) || 1e-6; ex /= e; ey /= e; ez /= e;
  const L = q * cl / U, Dr = q * cd / U;
  F[0] = L * (ey * uz - ez * uy) - Dr * ux; F[1] = L * (ez * ux - ex * uz) - Dr * uy - m * G; F[2] = L * (ex * uy - ey * ux) - Dr * uz;
  const t = q * 2 * d.R * cm, w3 = (s.Lx * nx + s.Ly * ny + s.Lz * nz) / d.Iz, r = -0.0062 * q * 2 * d.R * (w3 * d.R / U);
  M[0] = t * ex + r * nx; M[1] = t * ey + r * ny; M[2] = t * ez + r * nz;
}

// ---------- contact ----------
const NB = 24, dep = new Float64Array(NB), wat = new Float64Array(NB), ew = new Float64Array(NB * 8);
const info = { load: 0, base: 0, gouge: 0, bend: 0, sumw: 0, slip: 0, x: 0, y: 0, z: 0, area: 0, water: 0, cover: 0, soil: 0, zone: null, heat: 0, arc: 0, inner: 0, outer: 0 };
const CA = new Float64Array(NA), SA = new Float64Array(NA); for (let i = 0; i < NA; i++) { CA[i] = cos(2 * PI * i / NA); SA[i] = sin(2 * PI * i / NA); }
function touch(s, d, g, dt) {
  // How much one step can change the speed of the rim at this load. The switches below are never sharper than that, or they would flicker and eat energy.
  const jolt = info.load * dt / 0.04, soft1 = 0.006 + 0.5 * jolt, soft2 = 0.05 + 0.7 * jolt;
  const N = d.nodes, nn = N.length, nx = s.nx, ny = s.ny, nz = s.nz;
  // a: the way down in the plane of the disc; b completes the frame.
  let ax = nx * ny, ay = ny * ny - 1, az = nz * ny, l = sq(ax * ax + ay * ay + az * az); if (l < 1e-7) { ax = 1; ay = 0; az = 0; const k = nx; ax -= k * nx; ay -= k * ny; az -= k * nz; l = sq(ax * ax + ay * ay + az * az); } ax /= l; ay /= l; az /= l;
  const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
  const It = d.It * s.mk, Iz = d.Iz * s.mk, Ln = s.Lx * nx + s.Ly * ny + s.Lz * nz, w3 = Ln / Iz, wx = (s.Lx - Ln * nx) / It, wy = (s.Ly - Ln * ny) / It, wz = (s.Lz - Ln * nz) / It;
  const wetK = 1 - (1 - PHYS.discWetMu) * s.film, U = sq(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz);
  // The front rim opens the way: the far inside wall only meets what gets in behind it.
  const through = Math.abs(s.vx * nx + s.vy * ny + s.vz * nz) / (U + 1e-6), shade = clamp(0.1 + through * 2 * d.ri / d.dep, 0, 1);
  let fx = 0, fy = 0, fz = 0, tx = 0, ty = 0, tz = 0, hit = false; info.load = info.sumw = info.base = info.bend = info.gouge = info.slip = info.area = info.water = info.cover = info.heat = info.arc = info.inner = info.outer = 0; let cx = 0, cy = 0, cz = 0; info.zone = null; let zbest = 0;
  for (let i = 0; i < NA; i++) {
    const ca = CA[i], sa = SA[i], rx = ca * ax + sa * bx, ry = ca * ay + sa * by, rz = ca * az + sa * bz;
    const X = s.x + d.R * rx, Y = s.y + d.R * ry, Z = s.z + d.R * rz, zn = zoneAt(g, X); heightAt(g, zn, X, Z, hg);
    const h0 = hg[0], gx = hg[1], gz = hg[2], T = zn.T, top = T > zn.pond ? T : zn.pond;
    if (Y - 0.032 > h0 + top + 0.03) continue;
    let dmax = -1, any = false;
    for (let j = 0; j < nn; j++) { const r = N[j][0], z = N[j][1], ox = r * rx + z * nx, oy = r * ry + z * ny, oz = r * rz + z * nz, far = d.R - r > 0.045; const h = far ? g.sx * (s.x + ox) + g.sz * (s.z + oz) : h0 + gx * (s.x + ox - X) + gz * (s.z + oz - Z); dep[j] = h - (s.y + oy); if (dep[j] > dmax) dmax = dep[j]; if (dep[j] + top > 0) any = true; }
    if (!any) continue;
    let sum = 0, ne = 0, sx = 0, sy = 0, sz = 0;
    for (let j = 0; j < nn - 1; j++) {
      const A = N[j], B = N[j + 1]; let d1 = dep[j] + top, d2 = dep[j + 1] + top; if (d1 <= 0 && d2 <= 0) continue;
      const dr = B[0] - A[0], dz = B[1] - A[1], len = sq(dr * dr + dz * dz), er = dz / len, en = -dr / len, Nx = er * rx + en * nx, Ny = er * ry + en * ny, Nz = er * rz + en * nz;
      const tb = d1 - top, te = d2 - top;
      // Two passes over the strip: what is in the cover or water, and what is in the soil.
      for (let q = 0; q < 2; q++) {
        let e1 = q ? tb : d1, e2 = q ? te : d2, u0 = 0, u1 = 1; if (e1 <= 0 && e2 <= 0) continue; if (!q && top <= 0) continue;
        if (e1 < 0) u0 = e1 / (e1 - e2); if (e2 < 0) u1 = e1 / (e1 - e2);
        const D1 = e1 > 0 ? e1 : 0, D2 = e2 > 0 ? e2 : 0, mean = (D1 + D2) / 2, um = D1 + D2 > 0 ? (u0 * (2 * D1 + D2) + u1 * (D1 + 2 * D2)) / (3 * (D1 + D2)) : (u0 + u1) / 2, r = A[0] + dr * um, z = A[1] + dz * um, da = (u1 - u0) * len * r * 2 * PI / NA;
        const ox = r * rx + z * nx, oy = r * ry + z * ny, oz = r * rz + z * nz;
        // Velocity of this place on the disc without spin (what ploughs) and with it (what rubs).
        const vx = s.vx + wy * oz - wz * oy, vy = s.vy + wz * ox - wx * oz, vz = s.vz + wx * oy - wy * ox, vn = vx * Nx + vy * Ny + vz * Nz;
        const px = vx + w3 * (ny * oz - nz * oy), py = vy + w3 * (nz * ox - nx * oz), pz = vz + w3 * (nx * oy - ny * ox), pn = px * Nx + py * Ny + pz * Nz;
        let qx = px - pn * Nx, qy = py - pn * Ny, qz = pz - pn * Nz; const qs = sq(qx * qx + qy * qy + qz * qz); const iq = 1 / (qs + soft2); qx *= iq; qy *= iq; qz *= iq;
        const vq = vn - 0.006, lo = (vq / (Math.abs(vq) + soft1) + 1) / 2, cover = j >= 1 && j < d.inner ? shade : 1;
        if (!q) {
          let p = 0, mu = 0, up = 0;
          if (T > 0) { const c = clamp(mean / T, 0, 1), pc = zn.cl * c * c * (0.12 + 0.88 * lo) + (vn > 0 ? 0.5 * zn.drag * vn * sq(vx * vx + vy * vy + vz * vz) * cover * (1 - zn.stalk) : 0); p += pc; const vh = vx * Nx + vz * Nz; up = vh > 0 ? 0.5 * zn.drag * vh * sq(vx * vx + vy * vy + vz * vz) * cover * zn.stalk : 0; /* upright stalks only feel sideways motion, and only push sideways */ mu = zn.cmu * d.grip * wetK; info.cover += pc * da; }
          let fr = mu * p;
          if (zn.pond > 0) { const dw = mean - (top - zn.pond); if (dw > 0) { const uu = sq(vx * vx + vy * vy + vz * vz), pw = PHYS.waterDensity * (G * dw + (vn > 0 ? PHYS.waterLift * uu * vn * cover : 0)); p += pw; fr += 0.5 * PHYS.waterDensity * PHYS.waterSkin * qs * qs; info.water += pw * da; } }
          if (zn.cling2 > 0 && vn < 0) p -= zn.cling2 * clamp(mean / 0.004, 0, 1) * vn / (vn - 0.25); /* a wet film pulls harder the faster it is peeled */
          info.cover += up * da; const a = p * da, b = fr * da, Fx = -(a + up * da) * Nx - b * qx, Fy = -a * Ny - b * qy, Fz = -(a + up * da) * Nz - b * qz; hit = true;
          fx += Fx; fy += Fy; fz += Fz; tx += oy * Fz - oz * Fy; ty += oz * Fx - ox * Fz; tz += ox * Fy - oy * Fx; if (a > 0) { info.load += a; cx += a * ox; cy += a * oy; cz += a * oz; info.sumw += a; } info.heat += b * qs;
        } else {
          const el = zn.k * mean, cap = zn.H + zn.deep * mean, p0 = el * cap / (el + cap), give = el / (el + cap), p = (p0 + (vn > 0 ? 0.5 * zn.rho * vn * vn * give : 0)) * (1 - (1 - cover) * give);
          const o = ne * 8; ew[o] = p * da; ew[o + 1] = ox; ew[o + 2] = oy; ew[o + 3] = oz; ew[o + 4] = lo; ew[o + 5] = j; ew[o + 6] = da; ew[o + 7] = give; const pa = p * da; sum += pa; sx += pa * Nx; sy += pa * Ny; sz += pa * Nz; ne++;
          // Friction direction and normal are needed again below.
          SX[ne - 1] = qx; SY[ne - 1] = qy; SZ[ne - 1] = qz; NX[ne - 1] = Nx; NY[ne - 1] = Ny; NZ[ne - 1] = Nz; QS[ne - 1] = qs;
        }
      }
    }
    if (!ne) continue; hit = true;
    const bot = dmax / PHYS.flexRoom, ff = d.flex * dmax * (1 + bot * bot * (1 + bot * bot / 9)) * d.R * 2 * PI / NA, net = sq(sx * sx + sy * sy + sz * sz), share = ff / (net + ff), k = share, squeeze = net / (sum + 1e-9), e2g = zn.e2; // share: part of the give that is in the ground. Only the net push bends the rim: on hard ground the two sides of the edge hold each other up
    const slack = dmax * share; if (dmax - slack > info.bend) info.bend = dmax - slack; if (slack > info.gouge) info.gouge = slack; info.arc += d.R * 2 * PI / NA;
    for (let q = 0; q < ne; q++) {
      const o = q * 8, lo = ew[o + 4], eg = share * e2g * (1 - ew[o + 7]) + (1 - share) * d.e2, a = ew[o] * k * (lo + (1 - lo) * eg) - (zn.stick > 0 ? zn.stick * ew[o + 6] * (1 - lo) * clamp(slack / 0.003, 0, 1) : 0), b = Math.max(a, 0) * (ew[o + 7] + (1 - ew[o + 7]) * squeeze) * zn.mu * d.grip * wetK / (1 + PHYS.plasticMuFall * QS[q]) + (a > 0 ? zn.stick * ew[o + 6] * ew[o + 7] : 0); // yielded wet soil also shears against the plastic
      const Fx = -a * NX[q] - b * SX[q], Fy = -a * NY[q] - b * SY[q], Fz = -a * NZ[q] - b * SZ[q], ox = ew[o + 1], oy = ew[o + 2], oz = ew[o + 3];
      fx += Fx; fy += Fy; fz += Fz; tx += oy * Fz - oz * Fy; ty += oz * Fx - ox * Fz; tz += ox * Fy - oy * Fx;
      if (a > 0) { const a0 = a, q0 = ew[o + 7] + (1 - ew[o + 7]) * squeeze; info.load += a0 * q0; info.base += a0 * q0; info.soil += a; cx += a * ox; cy += a * oy; cz += a * oz; info.sumw += a; info.heat += b * QS[q]; info.slip += a * q0 * QS[q]; info.area += ew[o + 6]; if (ew[o + 5] < 7) info.inner += a; else info.outer += a; if (a > zbest) { zbest = a; info.zone = zn; } }
    }
    if (!info.zone) info.zone = zn;
  }
  if (hit) { if (!info.zone) info.zone = zoneAt(g, s.x); if (info.load > 0) { info.x = s.x + cx / info.sumw; info.y = s.y + cy / info.sumw; info.z = s.z + cz / info.sumw; info.slip = info.base > 0 ? info.slip / info.base : U; } else { info.x = s.x; info.y = s.y; info.z = s.z; } // Rolling loss: the patch that carries the disc is always a little ahead of the middle of the contact.
    const Wx = wx + w3 * nx, Wy = wy + w3 * ny, Wz = wz + w3 * nz, W = sq(Wx * Wx + Wy * Wy + Wz * Wz), rr = info.load * d.R * info.zone.roll / (W + 0.5); tx -= rr * Wx; ty -= rr * Wy; tz -= rr * Wz;
    F[0] += fx; F[1] += fy; F[2] += fz; M[0] += tx; M[1] += ty; M[2] += tz; }
  return hit;
}
const SX = new Float64Array(NB), SY = new Float64Array(NB), SZ = new Float64Array(NB), NX = new Float64Array(NB), NY = new Float64Array(NB), NZ = new Float64Array(NB), QS = new Float64Array(NB);

/** Advance one step. The axis turns around L by a rotation that keeps its length exactly. */
function move(s, d, dt, held, down) {
  const m = d.m * s.mk; s.vx += F[0] / m * dt; s.vy += F[1] / m * dt; s.vz += F[2] / m * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  s.Lx += M[0] * dt; s.Ly += M[1] * dt; s.Lz += M[2] * dt;
  const h = dt / (2 * d.It * s.mk), a = s.Lx * h, b = s.Ly * h, c = s.Lz * h, k = 2 / (1 + a * a + b * b + c * c), nx = s.nx, ny = s.ny, nz = s.nz;
  const px = nx + b * nz - c * ny, py = ny + c * nx - a * nz, pz = nz + a * ny - b * nx; let qx = nx + k * (b * pz - c * py), qy = ny + k * (c * px - a * pz), qz = nz + k * (a * py - b * px);
  if (held) { const L = sq(s.Lx * s.Lx + s.Ly * s.Ly + s.Lz * s.Lz), k = s.Lx * nx + s.Ly * ny + s.Lz * nz < 0 ? -L : L; s.nx = s.Lx / k; s.ny = s.Ly / k; s.nz = s.Lz / k; s.t += dt; return; }
  if (down) { const l = sq(qx * qx + qy * qy + qz * qz); s.nx = qx / l; s.ny = qy / l; s.nz = qz / l; s.t += dt; return; }
  // In the air, drag and flexing plastic damp the wobble: the axis settles towards L.
  const L = sq(s.Lx * s.Lx + s.Ly * s.Ly + s.Lz * s.Lz) || 1e-9, sg = s.Lx * qx + s.Ly * qy + s.Lz * qz < 0 ? -1 : 1, r = dt * 0.693 / PHYS.wobbleHalf * (L / (d.Iz * 20) < 1 ? L / (d.Iz * 20) : 1); qx += (sg * s.Lx / L - qx) * r; qy += (sg * s.Ly / L - qy) * r; qz += (sg * s.Lz / L - qz) * r;
  const l = sq(qx * qx + qy * qy + qz * qz); s.nx = qx / l; s.ny = qy / l; s.nz = qz / l; s.t += dt;
}
export const spinOf = (s, d) => (s.Lx * s.nx + s.Ly * s.ny + s.Lz * s.nz) / (d.Iz * s.mk);
export const speedOf = (s) => sq(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz);
/** Attitude relative to the way it is moving: hyzer (+ left edge down), nose (+ up), path angle (+ down), heading (+ right), degrees. */
export function attitude(s) { const h = sq(s.vx * s.vx + s.vz * s.vz) || 1e-9, fx = s.vx / h, fz = s.vz / h, up = s.ny < 0 ? -1 : 1; return { hyzer: -asin(clamp((s.nz * fx - s.nx * fz) * up, -1, 1)) / RAD, nose: asin(clamp(-(s.nx * fx + s.nz * fz) * up, -1, 1)) / RAD, down: atan2(-s.vy, h) / RAD, head: atan2(s.vz, s.vx) / RAD, flipped: s.ny < 0 }; }
export const energy = (s, d) => { const Ln = s.Lx * s.nx + s.Ly * s.ny + s.Lz * s.nz, L2 = s.Lx * s.Lx + s.Ly * s.Ly + s.Lz * s.Lz, m = d.m * s.mk; return m * (speedOf(s) ** 2 / 2 + G * s.y) + Ln * Ln / (2 * d.Iz * s.mk) + (L2 - Ln * Ln) / (2 * d.It * s.mk); };
const start = (d, o) => { const h = o.hyzer * RAD, p = o.nose * RAD, a = o.down * RAD, q = (o.head || 0) * RAD, ch = cos(q), sh = sin(q); // axis: up, leaned back by the nose, tipped left by the hyzer
  let nx = -sin(p) * cos(h), ny = cos(p) * cos(h), nz = -sin(h); const rx = nx * ch - nz * sh, rz = nx * sh + nz * ch; nx = rx; nz = rz; const w = -(o.hand || 1) * o.rpm * 2 * PI / 60 * d.Iz * (1 + (o.mud || 0) / 1000 / d.m);
  return { t: 0, x: 0, y: o.height, z: 0, vx: o.speed * cos(a) * ch, vy: -o.speed * sin(a), vz: o.speed * cos(a) * sh, nx, ny, nz, Lx: w * nx, Ly: w * ny, Lz: w * nz, mk: 1 + (o.mud || 0) / 1000 / d.m, film: o.film || 0, mud: o.mud || 0 }; };
/** A disc leaving the hand. launch and nose in degrees above the horizon; hyzer as usual. Spin follows the speed unless given. */
export const release = (d, o) => start(d, { rpm: o.speed * 5.2 * 30 / PI, nose: o.launch, height: 1.3, head: 0, hand: 1, hyzer: 0, ...o, down: -o.launch });
/** Free flight until the rim is `above` metres off flat ground. Returns the state there. */
export function carry(d, s0, above = 0, wind = [0, 0]) { const s = { ...s0 }; let n = 0; while (lowest(s, d) > above && n++ < 40000) { air(s, d, d.m * s.mk, wind); move(s, d, 0.0005); } return s; }
/** Lowest point of the disc above y = 0. */
const lowest = (s, d) => { const f = sq(Math.max(0, 1 - s.ny * s.ny)); let m = 1e9; for (const [r, z] of d.nodes) { const y = s.y - r * f + z * s.ny; if (y < m) m = y; } return m; };
export { lowest };

/**
 * Finds the release, `height` metres up, that arrives at the first touch with exactly the asked speed, spin,
 * descent, hyzer and nose. The path to the ground is the ordinary flight model.
 */
export function aim(d, shot) {
  const wind = shot.wind || [0, 0], want = { ...shot, head: 0 }, o = { ...want }; let best = null;
  const fly = (s) => { let n = 0; while (lowest(s, d) > 0 && n++ < 24000) { air(s, d, d.m * s.mk, wind); move(s, d, 0.0005); } return s; };
  for (let k = 0; k < 9; k++) {
    // Backwards from the touch, with the axis held along L (no wobble), until the asked height or the top of the flight.
    const s = start(d, { ...o, height: 1 }); s.y = 1 - lowest(s, d); let n = 0;
    while (n++ < 24000 && s.y < shot.height + 0.02 && (s.vy < 0 || n < 40)) { air(s, d, d.m * s.mk, wind); move(s, d, -0.0005, true); }
    const f = { ...s, t: 0 }, e0 = fly({ ...f }), a = attitude(e0), e = { speed: want.speed - speedOf(e0), rpm: want.rpm - Math.abs(spinOf(e0, d)) * 30 / PI, hyzer: want.hyzer - a.hyzer, nose: want.nose - a.nose, down: want.down - a.down, head: -a.head };
    const err = Math.abs(e.speed) + Math.abs(e.hyzer) + Math.abs(e.nose) + Math.abs(e.down); f.x -= e0.x; f.z -= e0.z; f.err = err; f.top = f.y; if (!best || err < best.err) best = f; if (err < 0.002) break; for (const q in e) o[q] += e[q] * 0.9;
  }
  return best;
}

/** Throw it. Returns the path, every touch with before and after, and where it stopped. */
export function simulate(disc, ground, s0, o = {}) {
  const d = disc, g = ground, s = { ...s0 }, wind = o.wind || [0, 0], DC = o.dt || 1 / 20000, DA = 1 / 2000, path = [], marks = [], hits = []; info.bend = info.load = 0; let cur = null, gap = 0, rest = 0, nextP = 0, nextM = 0, still = false, peak = 0;
  const topMax = Math.max(...g.z.map((z) => Math.max(z.T, z.pond))), bump = 0.05;
  const snap = () => { const a = attitude(s); return { x: s.x, y: s.y, z: s.z, speed: speedOf(s), rpm: Math.abs(spinOf(s, d)) * 30 / PI, ...a, vy: s.vy }; };
  const push = () => path.push(s.t, s.x, s.y, s.z, s.nx, s.ny, s.nz, spinOf(s, d), cur ? 1 : 0, speedOf(s));
  while (s.t < (o.max || 16)) {
    if (s.y > 0.2) info.bend = info.load = 0; const base = g.flat && !g.sx && !g.sz ? 0 : groundLow(g, s.x, s.z), near = lowest(s, d) - base < topMax + bump, bend = info.bend / PHYS.flexRoom, dt = near ? DC / Math.min(40, Math.ceil((s.vy < 0 ? -s.vy : s.vy) / 5 + bend * bend * 0.6 + info.load / 120 + 0.0001)) : DA; // never more than a quarter of a millimetre closer per step, and finer still while the rim is bent hard
    if (s.t >= nextP) { push(); nextP = s.t + (cur ? 0.001 : 1 / 240); }
    air(s, d, d.m * s.mk, wind);
    const before = near && !cur ? snap0(s) : null, hit = near && touch(s, d, g, dt);
    if (hit) {
      gap = 0; const solid = info.base > 0.4 || info.water > 0.4 || info.cover > 0.4;
      if (!cur && solid) { cur = { t0: s.t, in: snapOf(before, d), zone: info.zone.name, wet: info.zone.wet, peak: 0, gouge: 0, water: 0, heat: 0, inner: 0, outer: 0, arc: 0, x: info.x, z: info.z, zones: [info.zone.name] }; hits.push(cur); push(); }
      if (cur) { cur.peak = Math.max(cur.peak, info.load); cur.gouge = Math.max(cur.gouge, info.gouge); cur.water = Math.max(cur.water, info.water); cur.heat += info.heat * dt; cur.inner += info.inner * dt; cur.outer += info.outer * dt; cur.arc = Math.max(cur.arc, info.arc); if (cur.zones[cur.zones.length - 1] !== info.zone.name) cur.zones.push(info.zone.name);
        if (s.t >= nextM) { marks.push(s.t, info.x, info.y, info.z, info.gouge, info.base, info.water, info.cover, info.slip, g.z.indexOf(info.zone), s.vx, s.vz); nextM = s.t + 0.002; } }
      // Water and dirt come along with the disc.
      const z = info.zone, r = Math.min(1, (info.load / 6) * dt / 0.01); s.film += (Math.max(z.film, z.pond > 0 && info.water > 0 ? 1 : 0) - s.film) * r * (z.film > s.film ? 1 : 0.25);
      const cl = z.cling * clamp(info.gouge / 0.006, 0, 1); if (cl > s.mud) { const add = (cl - s.mud) * r * 0.3, k0 = s.mk; s.mud += add; s.mk = 1 + s.mud / 1000 / d.m; const k = k0 / s.mk; s.vx *= k; s.vy *= k; s.vz *= k; }
    } else if (cur) { gap += dt; if (gap > 0.012) { cur.t1 = s.t - gap; cur.out = snap(); hits[hits.length - 1] = cur; cur = null; push(); } }
    if (!hit) s.film -= s.film * dt * 0.693 / PHYS.shedHalf * (s.film > 0.25 ? 1 : 0);
    move(s, d, dt, false, hit);
    if (o.watch) o.watch(s, dt, hit, info);
    if (near) { const w = sq(s.Lx * s.Lx + s.Ly * s.Ly + s.Lz * s.Lz) / (d.Iz * s.mk) * d.R; if (hit && speedOf(s) < 0.06 && w < 0.16) { rest += dt; if (rest > 0.3) { still = true; break; } } else rest = 0; }
    if (!(s.y > -3)) break;
  }
  if (cur) { cur.t1 = s.t; cur.out = snap(); } push();
  return summary({ path: Float32Array.from(path), marks: Float32Array.from(marks), hits, end: { ...s }, still, d, g });
}
const snap0 = (s) => ({ ...s }), snapOf = (s, d) => ({ x: s.x, y: s.y, z: s.z, speed: speedOf(s), rpm: Math.abs(spinOf(s, d)) * 30 / PI, vy: s.vy, ...attitude(s) });
const groundLow = (g, x, z) => g.sx * x + g.sz * z;

function summary(r) {
  const P = r.path, H = r.hits, n = P.length / 10; r.touches = H.length; if (!H.length) return r;
  const a = H[0], fx = Math.cos(a.in.head * RAD), fz = Math.sin(a.in.head * RAD), e = r.end; r.first = a;
  r.total = Math.hypot(e.x - a.in.x, e.z - a.in.z); r.side = (e.z - a.in.z) * fx - (e.x - a.in.x) * fz; r.forward = (e.x - a.in.x) * fx + (e.z - a.in.z) * fz;
  // First hop: from leaving the ground to the next touch. Height of the lowest point of the rim above the ground.
  const lows = (i) => { const o = i * 10, f = Math.sqrt(Math.max(0, 1 - P[o + 5] ** 2)); let m = 1e9; for (const [rr, z] of r.d.nodes) m = Math.min(m, P[o + 2] - rr * f + z * P[o + 5]); return m - groundLow(r.g, P[o + 1], P[o + 3]); };
  let best = 0, hop = 0; r.hops = [];
  for (let k = 0; k < H.length; k++) { const t0 = H[k].t1, t1 = H[k + 1]?.t0 ?? e.t; let hi = 0; for (let i = 0; i < n; i++) if (P[i * 10] >= t0 && P[i * 10] <= t1) hi = Math.max(hi, lows(i)); const q = H[k + 1]; const len = q ? Math.hypot(q.in.x - H[k].out.x, q.in.z - H[k].out.z) : 0; if (q) r.hops.push({ len, hi, air: t1 - t0 }); }
  for (const h of r.hops) { if (h.hi > best) best = h.hi; if (h.len > hop) hop = h.len; }
  r.hop = r.hops.length ? r.hops.reduce((m, h) => h.len > m.len ? h : m) : { len: 0, hi: 0, air: 0 }; r.height = best; r.turn = (H[1] && H[1].in.speed > 1 ? H[1].in.head : a.out.head) - a.in.head; /* to the end of the first hop */ r.time = e.t - a.t0;
  // How it ended, read from what it was doing, not decided beforehand.
  const up = Math.abs(e.ny); let roll = 0, slide = 0; for (let i = 1; i < n; i++) if (P[i * 10] > a.t0) { const dl = Math.hypot(P[i * 10 + 1] - P[i * 10 - 9], P[i * 10 + 3] - P[i * 10 - 7]); if (P[i * 10 + 8] && Math.abs(P[i * 10 + 5]) < 0.6) roll += dl; else if (P[i * 10 + 8]) slide += dl; } r.roll = roll; r.slide = slide;
  r.how = up < 0.5 && r.still ? 'stuck upright' : roll > Math.max(1.5, r.total * 0.35) ? 'rolled' : r.hop.len > 1 ? 'skipped' : r.total > 1.5 ? 'slid' : 'sat down';
  if (e.ny < 0 && up > 0.5) r.how += ', upside down';
  return r;
}
/** A short fingerprint of a result, to prove that the same inputs give the same bits. */
export const print = (r) => { let h = 2166136261; const u = new Uint8Array(Float64Array.of(r.end.x, r.end.y, r.end.z, r.end.nx, r.end.t).buffer); for (const b of u) h = Math.imul(h ^ b, 16777619); return (h >>> 0).toString(16).padStart(8, '0'); };
