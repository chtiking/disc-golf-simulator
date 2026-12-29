// Where the sun and moon really are over Copenhagen. Low-precision orbital elements (Schlyter / Meeus),
// good to a few hundredths of a degree for the sun and about a quarter of a degree for the moon.
import { ORIGIN } from './osm.js';
const D = Math.PI / 180, s = (x) => Math.sin(x * D), c = (x) => Math.cos(x * D), rev = (x) => ((x % 360) + 360) % 360, at2 = (y, x) => Math.atan2(y, x) / D;
/** Unit vector in game axes: x east, y up, z south. */
const toGame = (alt, az) => [c(alt) * s(az), s(alt), -c(alt) * c(az)];
function horizon(ra, dec, gmst) { const h = gmst + ORIGIN.lon - ra, la = ORIGIN.lat, alt = Math.asin(s(la) * s(dec) + c(la) * c(dec) * c(h)) / D, az = rev(at2(s(h), c(h) * s(la) - Math.tan(dec * D) * c(la)) + 180); return { alt, az }; }
export function sky(ms) {
  const d = ms / 86400000 - 10956 + 0.0 , T = d - 0.5, ecl = 23.4393 - 3.563e-7 * d;          // d counts from 1999-12-31 0h UT
  const w = 282.9404 + 4.70935e-5 * d, e = 0.016709 - 1.151e-9 * d, M = rev(356.047 + 0.9856002585 * d), E = M + e / D * s(M) * (1 + e * c(M)), xv = c(E) - e, yv = Math.sqrt(1 - e * e) * s(E), lon = rev(at2(yv, xv) + w), Ls = rev(w + M);
  const xe = c(lon), ye = s(lon) * c(ecl), ze = s(lon) * s(ecl), gmst = rev(280.46061837 + 360.98564736629 * (ms / 86400000 - 10957.5)), sun = horizon(at2(ye, xe), Math.asin(ze) / D, gmst);
  const N = rev(125.1228 - 0.0529538083 * d), i = 5.1454, wm = rev(318.0634 + 0.1643573223 * d), em = 0.0549, Mm = rev(115.3654 + 13.0649929509 * d); let Em = Mm + em / D * s(Mm) * (1 + em * c(Mm)); for (let k = 0; k < 4; k++) Em -= (Em - em / D * s(Em) - Mm) / (1 - em * c(Em));
  const x = c(Em) - em, y = Math.sqrt(1 - em * em) * s(Em), v = at2(y, x) + wm, xh = c(N) * c(v) - s(N) * s(v) * c(i), yh = s(N) * c(v) + c(N) * s(v) * c(i), zh = s(v) * s(i); let lm = at2(yh, xh), bm = at2(zh, Math.hypot(xh, yh)); const Lm = rev(N + wm + Mm), Dm = Lm - Ls, F = Lm - N;
  lm += -1.274 * s(Mm - 2 * Dm) + 0.658 * s(2 * Dm) - 0.186 * s(M) - 0.059 * s(2 * Mm - 2 * Dm) - 0.057 * s(Mm - 2 * Dm + M) + 0.053 * s(Mm + 2 * Dm) + 0.046 * s(2 * Dm - M) + 0.041 * s(Mm - M); bm += -0.173 * s(F - 2 * Dm) - 0.055 * s(Mm - F - 2 * Dm) - 0.046 * s(Mm + F - 2 * Dm);
  const X = c(lm) * c(bm), Y = s(lm) * c(bm), Z = s(bm), moon = horizon(at2(Y * c(ecl) - Z * s(ecl), X), Math.asin(Y * s(ecl) + Z * c(ecl)) / D, gmst); moon.alt -= 0.95 * c(moon.alt);
  const el = Math.acos(Math.max(-1, Math.min(1, c(lon - lm) * c(bm)))) / D, lit = (1 - c(el)) / 2;                 // illuminated fraction
  const refr = (a) => a + (a > -1.5 ? 0.0167 / Math.tan((a + 7.31 / (a + 4.4)) * D) : 0); sun.alt = refr(sun.alt);
  return { sun: { ...sun, dir: toGame(sun.alt, sun.az) }, moon: { ...moon, dir: toGame(moon.alt, moon.az), lit }, gmst };
}
/** Copenhagen wall-clock time to UTC milliseconds, honouring summer time. */
export function localToUTC(y, mo, d, h, mi) { let t = Date.UTC(y, mo - 1, d, h, mi); for (let k = 0; k < 2; k++) t = Date.UTC(y, mo - 1, d, h, mi) - offset(t); return t; }
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Copenhagen', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
export function local(ms) { const o = {}; for (const p of fmt.formatToParts(ms)) o[p.type] = +p.value; return o; }
export function offset(ms) { const o = local(ms), t = Math.floor(ms / 60000) * 60000; return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute) - t; }
