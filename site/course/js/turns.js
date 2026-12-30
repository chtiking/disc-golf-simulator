// The rules of a hole that need no page: what a throw counts for, and whose turn it is.
import { Throw, ruling } from './sim.js';
import { knocks } from './plastics.js'; import { film } from './best.js';
/** Twelve throws, then you pick up. Inside TAP metres the disc is tapped in: it counts as a throw, but nobody has to make it. */
export const LIMIT = 12, TAP = 2;
/** Books a throw that has come to rest. th: the throw, q: the player's hole, which changes. end says how the hole ended, if it did. */
export function book(q, th, hole, tee, grade, touched) {
  const B = hole.basket, left = (p) => Math.hypot(p[0] - B[0], p[1] - B[1]), r = ruling(th, hole, tee), holed = r.kind === 'holed', far = Math.hypot(th.s[0] - th.start[0], th.s[2] - th.start[1]), rest = holed ? 0 : left(r.lie);
  q.n += 1 + r.penalty; q.shots.push({ from: left(th.start), far, left: rest, touched, penalty: r.penalty, grade }); let end = holed ? 'holed' : q.n >= LIMIT ? 'limit' : '';
  if (!end && r.kind === 'ok' && rest < TAP) { q.n++; q.shots.push({ from: rest, far: rest, left: 0, touched: false, penalty: 0, grade: 'Tap' }); end = 'tapped'; }
  q.n = Math.min(q.n, LIMIT); if (!holed) { q.lie = r.lie; q.at = 'lie'; } return { ...r, far, left: rest, end };
}
/** Leaves count as touching a tree. */
export const brushed = (e) => e.type === 'trunk' || e.type === 'leaves';
/** Where a throw ends, worked out as it leaves the hand. From then on it counts, whatever happens to the page: this goes into the save, and book() takes it like the throw itself. o: the options of the real throw. */
export function outcome(o, grade) { const th = new Throw(o), reel = film(th); return { film: reel, s: [...th.s.slice(0, 3)], start: th.start, lastIn: th.lastIn, holed: th.holed, missedMando: !!th.missedMando, touched: th.events.some(brushed), knocks: knocks(th.events), grade }; }
/** Whose turn it is: whoever has not thrown yet, then whoever is farthest out. -1 when everybody is through. left(q): metres to the basket. */
export function nextUp(P, left) { const open = P.map((q, i) => [q, i]).filter(([q]) => !q.done); if (!open.length) return -1; return (open.find(([q]) => !q.n) || open.reduce((a, b) => (left(b[0]) > left(a[0]) ? b : a)))[1]; }
