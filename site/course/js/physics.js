// Flight physics for golf discs. Pure functions, no rendering: also run by the Node tests.
//
// Model: a fast-spinning axisymmetric rigid body ("gyroscopic" limit).
//   m dv/dt = lift + drag + gravity               (air speed = disc velocity - local wind)
//   dn/dt   = tau / (Iz * w)                      (pitching moment precesses the spin axis n)
//   Iz dw/dt = -spin friction
// Lift, drag and pitching moment are q*A*C(alpha); C(alpha) follows the shape of the published
// CFD / wind-tunnel curves (Giljarhus et al. 2022, Sports Engineering 25:26; Kamaruddin 2011;
// Potts & Crowther 2002). Each mold's own numbers (cd0, cl0, cm0, cma) are fitted so that a
// flat throw at the mold's rated speed reproduces its published flight numbers.
//
// World axes: x and z are the ground, y is up. Units are SI, angles radians.

export const G = 9.81, DT = 1 / 125, SPIN_PER_SPEED = 5.2; // rad/s of spin per m/s of throw
const RAD = Math.PI / 180;

/** Density of dry air at sea level, from temperature in Celsius. */
export const airDensity = (c) => 101325 / (287.05 * (c + 273.15));

/** Release speed (m/s) at which a mold flies like its printed numbers. */
export const ratedSpeed = (s) => 18.4 + 1.08 * Math.min(s, 15);

/** Lift, drag and pitching-moment coefficients at angle of attack a (radians). */
export function coeffs(d, a, out) {
  if (d.table) return d.table(a, out); // measured curves, used by the validation test
  const w = 1 / (1 + Math.pow(Math.abs(a) / 0.6, 6)), s = Math.sin(a), b = a + 0.045;
  out.cl = w * (d.cl0 + 2.95 * a) + (1 - w) * 1.32 * Math.sin(2 * a);
  out.cd = w * (d.cd0 + 2.25 * b * b) + (1 - w) * (d.cd0 + 1.05 * s * s);
  // Moment: a trim offset (sets high-speed turn) and a slope that steepens (sets low-speed fade).
  const lin = d.cm0 + d.cma * a + (a > 0 ? 0.42 * a * a : -0.05 * a * a);
  out.cm = w * lin + (1 - w) * 0.13 * Math.sin(2 * a);
  return out;
}

/** Physical constants of one disc at a given weight. */
export function body(d, grams = 175) {
  const m = grams / 1000, r = d.dia / 200;
  // Radius of gyration from CAD of real molds (Iz/m = 0.0075 m2 for a 21.1 cm driver); putters
  // keep less of their mass in the rim.
  const kz2 = 0.0075 * (r / 0.1055) ** 2 * (0.91 + 0.04 * Math.min(d.rim || 1.2, 2.5));
  return { m, r, A: Math.PI * r * r, D: 2 * r, Iz: m * kz2, d };
}

const c = { cl: 0, cd: 0, cm: 0 };
/** Derivatives. s = [x y z, vx vy vz, nx ny nz, spin]; wind(x,y,z,t,out) fills a velocity. */
const wv = [0, 0, 0];
function deriv(s, t, b, env, k) {
  if (env.wind) env.wind(s[0], s[1], s[2], t, wv); else wv[0] = wv[1] = wv[2] = 0;
  const ux = s[3] - wv[0], uy = s[4] - wv[1], uz = s[5] - wv[2];
  const U = Math.hypot(ux, uy, uz) || 1e-6, nx = s[6], ny = s[7], nz = s[8];
  const un = (ux * nx + uy * ny + uz * nz) / U;            // sine of flow through the disc
  const a = -Math.asin(Math.max(-1, Math.min(1, un)));     // angle of attack
  coeffs(b.d, a, c);
  const qA = 0.5 * env.rho * U * U * b.A;
  // Side axis f x n, with f the flow direction in the disc plane.
  let ex = uy * nz - uz * ny, ey = uz * nx - ux * nz, ez = ux * ny - uy * nx;
  const e = Math.hypot(ex, ey, ez) || 1e-6; ex /= e; ey /= e; ez /= e;
  // Lift is perpendicular to the flow, in the plane of flow and n: e x u.
  const lx = (ey * uz - ez * uy) / U, ly = (ez * ux - ex * uz) / U, lz = (ex * uy - ey * ux) / U;
  const L = qA * c.cl / b.m, Dr = qA * c.cd * (1 + (env.wobble ? env.wobble * Math.exp(-t * 1.6) : 0)) / b.m / U;
  k[0] = s[3]; k[1] = s[4]; k[2] = s[5];
  k[3] = L * lx - Dr * ux; k[4] = L * ly - Dr * uy - G; k[5] = L * lz - Dr * uz;
  const w = Math.sign(s[9]) * Math.max(Math.abs(s[9]), 12);
  const p = qA * b.D * c.cm / (b.Iz * w);
  k[6] = p * ex; k[7] = p * ey; k[8] = p * ez;
  k[9] = -0.0062 * qA * b.D * (s[9] * b.r / U) / b.Iz;
  k.alpha = a;
}

const K = [0, 1, 2, 3].map(() => new Float64Array(10)), tmp = new Float64Array(10);
/** One fourth-order Runge-Kutta step, in place. */
export function step(s, t, b, env, dt = DT) {
  deriv(s, t, b, env, K[0]);
  for (let i = 0; i < 10; i++) tmp[i] = s[i] + K[0][i] * dt / 2;
  deriv(tmp, t + dt / 2, b, env, K[1]);
  for (let i = 0; i < 10; i++) tmp[i] = s[i] + K[1][i] * dt / 2;
  deriv(tmp, t + dt / 2, b, env, K[2]);
  for (let i = 0; i < 10; i++) tmp[i] = s[i] + K[2][i] * dt;
  deriv(tmp, t + dt, b, env, K[3]);
  for (let i = 0; i < 10; i++) s[i] += dt / 6 * (K[0][i] + 2 * K[1][i] + 2 * K[2][i] + K[3][i]);
  const l = Math.hypot(s[6], s[7], s[8]); s[6] /= l; s[7] /= l; s[8] /= l;
  return K[0].alpha;
}

/**
 * State at release.
 * yaw: heading, 0 = +x, turning towards +z (to the thrower's right).
 * launch: climb angle. nose: disc attitude relative to the flight path. bank: positive tips the
 * right edge down. spin: +1 for right-hand backhand (clockwise from above), -1 for forehand.
 */
export function release({ x, y, z, speed, yaw, launch, nose, bank, spin, spinRate = 1 }) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(launch), sl = Math.sin(launch);
  const p = launch + nose;
  // Unbanked normal: up, leaned back by the pitch. Right-hand vector is (-sy, 0, cy).
  const n = [-Math.sin(p) * cy, Math.cos(p), -Math.sin(p) * sy], cb = Math.cos(bank), sb = Math.sin(bank);
  return Float64Array.of(x, y, z, speed * cl * cy, speed * sl, speed * cl * sy,
    n[0] * cb - sy * sb, n[1] * cb, n[2] * cb + cy * sb,
    -spin * SPIN_PER_SPEED * speed * spinRate);
}

/** Free flight over flat ground, for calibration, previews in the bag and tests. */
export function fly(d, o = {}) {
  const b = body(d, o.grams), env = { rho: o.rho ?? 1.225, wind: o.wind };
  const s = release({ x: 0, y: 1.3, z: 0, yaw: 0, launch: 9 * RAD, nose: 0, bank: 0, spin: 1, speed: ratedSpeed(d.speed), ...o });
  const path = [[0, 1.3, 0]]; let t = 0, apex = 0;
  const dt = o.dt || DT;
  while (s[1] > 0 && t < 14) { step(s, t, b, env, dt); t += dt; apex = Math.max(apex, s[1]); path.push([s[0], s[1], s[2]]); }
  return { path, dist: s[0], side: s[2], t, apex, s };
}
/** Sideways position (right positive) where the flight passes fraction f of its length. */
export const sideAt = (r, f) => r.path[Math.min(r.path.length - 1, r.path.findIndex((p) => p[0] >= f * r.dist) + 0 || r.path.length - 1)][2];
