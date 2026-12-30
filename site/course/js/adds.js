// What a new disc brings to a bag, in one sentence. Measured against the disc in it that flies most like it, thrown flat with the player's own arm.
import { byId, chart } from './discs.js'; import { inHand } from './plastics.js';

const flat = (x, arm) => { const r = chart(inHand(x).disc, arm, x.g); return [r.dist, r.side]; };
/** x: the new disc. bag: what it is compared with, without x itself. Empty when there is nothing to compare it with. */
export function adds(x, bag, arm, left) {
  const [far, side] = flat(x, arm); let near = null; for (const b of bag) { const [f, s] = flat(b, arm), d = Math.hypot(f - far, s - side); if (!near || d < near.d) near = { d, dist: far - f, side: (side - s) * (left ? -1 : 1), name: byId.get(b.id).name }; }
  if (!near) return ''; const m = (v) => `${Math.round(Math.abs(v))} m`; if (near.d < 2.5) return `Flies like your ${near.name}`;
  return Math.abs(near.side) >= Math.abs(near.dist) ? `Finishes ${m(near.side)} further ${near.side > 0 ? 'right' : 'left'} than your ${near.name}` : `Flies ${m(near.dist)} ${near.dist > 0 ? 'further' : 'shorter'} than your ${near.name}`;
}
