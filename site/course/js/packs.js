// Packs: what is in them, decided when a pack is won and saved at once. Opening one only shows what is there. No page in here.
import { byId, COLORS } from './discs.js'; import { colorOf, LEGENDS, RARITY } from './looks.js';

/** Kinds of pack. pool: the molds it draws from. fixed: rarities, for the pack that shows one of each. */
export const KINDS = {
  first: { name: 'First pack', tint: ['#ff6a3c', '#d9361f'], discs: 5, fixed: [0, 1, 2, 3, 4], pool: ['Innova|Roc', 'Innova|Leopard', 'Innova|TeeBird', 'Axiom|Envy', 'Latitude 64|River'] },
  woods: { name: 'Woods pack', tint: ['#3fae74', '#12603f'], discs: 3, pool: ['Innova|Roc', 'Innova|Leopard', 'Innova|TeeBird', 'Axiom|Envy', 'Latitude 64|River', 'Innova|Aviar', 'Discraft|Zone', 'Discraft|Buzzz', 'Axiom|Hex', 'Innova|Mako3', 'Discraft|Undertaker', 'Kastaplast|Berg'] },
};
export const STARTERS = ['Discraft|Buzzz', 'Axiom|Hex', 'Innova|Mako3'], FULL = 15;
const one = (l, R) => l[Math.floor(R() * l.length)];
/** Rolls a rarity. least: what this disc is at least; what falls below it becomes that. */
export function roll(R, least = 0) { let u = R(); for (let r = 4; r > 0; r--) { if (u < RARITY[r].odds) return Math.max(r, least); u -= RARITY[r].odds; } return least; }
/** A disc of somebody's own. Weight and plastic are drawn apart from the rarity, so a common one can be the better thrower. */
export function copy(id, r, R) {
  const d = byId.get(id), seed = Math.floor(R() * 1e9), n = r === 4 ? one(Object.keys(LEGENDS), R) : undefined, top = Math.min(d.maxg, 180), u = R();
  return { id, g: Math.round(top - R() * 14), p: u < 0.35 ? 'base' : u < 0.8 ? 'tough' : 'clear', w: 0, r, seed, ...(n && { n }), color: colorOf(r, seed, n, one(COLORS, R)) };
}
/** A sealed pack: { kind, discs, at: how many have been turned over, open }. The best one comes last. */
export function makePack(kind, R = Math.random) {
  const k = KINDS[kind], ranks = (k.fixed || Array.from({ length: k.discs }, (_, i) => roll(R, i === k.discs - 1 ? 1 : 0))).slice().sort((a, b) => a - b), pool = [...k.pool];
  return { kind, open: false, at: 0, discs: ranks.map((r, i) => { const id = k.fixed ? k.pool[i] : pool.splice(Math.floor(R() * pool.length), 1)[0]; return copy(id, r, R); }) };
}
/** Puts a disc into the bag, or on the shelf when the bag is full. */
export function give(p, x) { (p.bag.length < FULL ? p.bag : (p.shelf ||= [])).push(x); return x; }
/** The pack tears: from here on its discs belong to the player, whatever happens to the page. */
export function tear(p, k) { if (!k.open) { k.open = true; for (const x of k.discs) give(p, { ...x }); } return k; }
/** Everything has been seen, the wrapper goes. */
export const finished = (p, k) => { p.packs = p.packs.filter((q) => q !== k); };
