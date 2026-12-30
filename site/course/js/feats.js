// Legends of the sport are never in a pack. Whoever makes a throw like the one a disc is famous for finds that disc. No page in here.
import { copy, owned } from './packs.js';

/** s: the throw that just ended: { holed, from: metres to the basket before it, far: how long it was, n: throws on this hole, par, last: the round ends with this hole, best: the player's longest before, tail: wind from behind in m/s }. */
export const FEATS = {
  throwin: { what: 'Hole out from 60 m or more on the last hole of a round', done: (s) => s.holed && s.last && s.from >= 60 },
  albatross: { what: 'Hole out with your second throw, from 60 m or more, on a par 4 or higher', done: (s) => s.holed && s.n === 2 && s.par >= 4 && s.from >= 60 },
  record: { what: 'Beat your own longest throw, and 100 m, with 8 m/s of wind behind you', done: (s) => s.best > 0 && s.far > s.best && s.far >= 100 && s.tail >= 8 },
};
/** Which legends this throw brings. Each comes once, and waits like a pack until the player looks at it. */
export function honour(p, s, R = Math.random) {
  const has = (n) => owned(p).some((x) => x.n === n) || (p.packs || []).some((k) => k.discs.some((x) => x.n === n)), got = Object.keys(FEATS).filter((n) => FEATS[n].done(s) && !has(n)); for (const n of got) (p.packs ||= []).unshift({ kind: 'legend', open: false, at: 0, discs: [copy(null, 4, R, n)] });
  if (s.ok) p.far = Math.max(p.far || 0, s.far); return got;
}
