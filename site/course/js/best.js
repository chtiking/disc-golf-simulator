// What a player has done best: a few records, and the best round, whose throws fly again beside those of today. No page in here.
const EACH = 12; // steps of flight between two pictures of a film, about a tenth of a second
/** Lets a throw fly to its end and films it: x, y, z and the lean of the disc in hundredths, each picture as the change since the one before. That is about a kilobyte a throw. */
export function film(th) {
  const l = []; let was = [0, 0, 0, 0, 0], k = 0; const snap = () => { const s = th.s, now = [s[0], s[1], s[2], s[6], s[8]].map((v) => Math.round(v * 100)); l.push(...now.map((v, i) => v - was[i])); was = now; };
  snap(); while (th.step()) if (++k % EACH === 0) snap(); snap(); return l;
}
/** The pictures of a film. */
export function unroll(l) { const out = []; let was = [0, 0, 0, 0, 0]; for (let i = 0; i + 4 < l.length; i += 5) out.push(was = was.map((v, k) => v + l[i + k])); return out.map((p) => p.map((v) => v / 100)); }
/** Where the disc of an unrolled film is after t seconds, on a smooth curve through its pictures. step: seconds of one step of flight. */
export function at(P, t, step) {
  const n = P.length - 1, u = Math.min(n, Math.max(0, t / (EACH * step))), i = Math.min(n - 1, Math.floor(u)), f = u - i; if (n < 1) return P[0]; const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(n, i + 2)]];
  return b.map((v, k) => v + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k]))));
}

/**
 * Keeps the first try of a finished hole. Playing it again counts for the score of the round, but not here, or anybody could polish a best round hole by hole.
 * q.film: the films of its throws, none for a friend. After 18 first tries the round is measured: { n: throws, was: the best before }, with was undefined the first time, or { mixed } when it was not played from one tee.
 */
export function firstTry(q, n, tee, day) {
  const T = (q.tries ||= {}), b = T[n]; if (!q.film?.length || (b && !b.open) || q.score[n - 1]) return null; const own = q.shots.filter((s) => s.grade !== 'Tap').length; // a hole begun before there were films has too few of them: better none than the wrong ones
  T[n] = { n: Math.min(99, q.n + (b?.n || 0)), tee, t: q.film.length === own ? [...(b?.t || []), ...q.film] : [] }; const l = Object.values(T).filter((x) => !x.open); if (l.length < 18) return null; if (l.some((x) => x.tee !== tee)) return { mixed: true };
  const all = l.reduce((a, x) => a + x.n, 0), was = q.p.top?.[tee]?.n; if (!(all >= was)) (q.p.top ||= {})[tee] = { n: all, day, holes: { ...T } }; return { n: all, was };
}
/** A hole left before its end. The throws made there belong to its first try, or walking away and coming back would wipe out bad ones. */
export function leftOpen(q, n, tee) { const T = (q.tries ||= {}), b = T[n]; if (!q.n || q.done || !q.film?.length || (b && !b.open) || q.score[n - 1]) return; T[n] = { n: Math.min(99, q.n + (b?.n || 0)), tee, t: [...(b?.t || []), ...q.film], open: true }; }
/** Throws by which this round leads the best one, over the holes played so far. Null before there is anything to compare, and once all 18 are played. */
export function lead(q, tee) { const top = q.p.top?.[tee], l = top ? Object.entries(q.tries || {}).filter(([, x]) => x.tee === tee && !x.open) : []; return l.length && l.length < 18 ? l.reduce((a, [n, x]) => a + top.holes[n].n - x.n, 0) : null; }

/** Records, all of them bigger is better. The first throw of a player sets the mark without a word. Returns the old mark when it is beaten, else null. */
export function mark(p, key, v, more) { const r = (p.rec ||= {}), was = r[key]?.v; if (v <= (was ?? -Infinity)) return null; r[key] = { v, ...more }; return was ?? null; }
