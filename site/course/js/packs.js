// Packs: how they are won, and what is in them. The contents are decided when a kind is chosen and saved at once; opening one only shows what is there. No page in here.
import { byId, COLORS } from './discs.js'; import { colorOf, LEGENDS, PARK, RARITY } from './looks.js'; import { SET } from './set.js';

/** Kinds of pack. pool: the molds it draws from. choice: one of the four a player picks from. fixed: rarities, for the pack that shows one of each to brands. */
export const KINDS = {
  woods: { name: 'Woods', says: 'Midranges and gentle drivers that hold a line between trees', tint: ['#3fae74', '#12603f'], discs: 3, choice: true, pool: SET.woods },
  distance: { name: 'Distance', says: 'Drivers for the long holes', tint: ['#ffb63d', '#d9651f'], discs: 3, choice: true, pool: SET.distance },
  wind: { name: 'Wind', says: 'Discs that fight back when it blows', tint: ['#4aa3e8', '#174f9c'], discs: 3, choice: true, pool: SET.wind },
  short: { name: 'Short game', says: 'Putters and discs for the last 60 metres', tint: ['#b483e8', '#5a2f9c'], discs: 3, choice: true, pool: SET.short },
  putter: { name: 'Your first putter', tint: ['#b483e8', '#5a2f9c'], discs: 1, pool: ['Innova|Aviar', 'Dynamic Discs|Judge', 'Latitude 64|Pure', 'Streamline|Pilot', 'Latitude 64|Dagger'] },
  driver: { name: 'Your first driver', tint: ['#ffb63d', '#d9651f'], discs: 1, pool: ['Latitude 64|River', 'Latitude 64|Diamond', 'Innova|Sidewinder', 'Kastaplast|Falk', 'Dynamic Discs|Contender'] },
  legend: { name: 'A legend of the sport', tint: ['#2b3f6b', '#0b0d12'], discs: 1, pool: [] },
  first: { name: 'First pack', tint: ['#ff6a3c', '#d9361f'], discs: 5, fixed: [0, 1, 2, 3, 4], pool: ['Innova|Roc', 'Innova|Leopard', 'Innova|TeeBird', 'Axiom|Envy', 'Latitude 64|River'] },
};
export const CHOICE = Object.keys(KINDS).filter((k) => KINDS[k].choice), STARTERS = ['Discraft|Buzzz', 'Axiom|Hex', 'Innova|Mako3'], FULL = 15;
const one = (l, R) => l[Math.floor(R() * l.length)];

// --- What is inside -----------------------------------------------------------------------------------
/** The pack in which an Epic or better, and a Legendary, comes at the latest. */
export const EPIC_BY = 10, LEGEND_BY = 40;
/** Rolls a rarity. least: what this disc is at least; what falls below it becomes that. */
export function roll(R, least = 0) { let u = R(); for (let r = 4; r > 0; r--) { if (u < RARITY[r].odds) return Math.max(r, least); u -= RARITY[r].odds; } return least; }
/** A disc of somebody's own. Weight and plastic are drawn apart from the rarity, so a common one can be the better thrower. n: which legend, which brings its own mold, and what is known of its plastic and weight. */
export function copy(id, r, R, n) {
  const l = r === 4 ? LEGENDS[n] : null; id = l ? l.id : id; const d = byId.get(id), seed = Math.floor(R() * 1e9), top = Math.min(d.maxg, 180), u = R();
  return { id, g: l?.g || Math.round(top - R() * 14), p: l?.p || (u < 0.35 ? 'base' : u < 0.8 ? 'tough' : 'clear'), w: 0, r, seed, ...(n && { n }), color: colorOf(r, seed, n, one(COLORS, R)) };
}
/** Every disc somebody owns. */
export const owned = (p) => [...p.bag, ...(p.shelf || [])];
/** A park legend from this kind of pack, one the player does not have yet as long as there is one anywhere. out: the legends already in this pack. */
function legend(kind, p, R, out) { const fresh = PARK.filter((n) => !out.includes(n) && (!p || !owned(p).some((x) => x.n === n))), here = (l) => l.filter((n) => KINDS[kind].pool.includes(LEGENDS[n].id)); return one([here(fresh), fresh, PARK].find((l) => l.length), R); }
/** A sealed pack: { kind, discs, at: how many have been turned over, open }. The best one comes last. p: whose it is, for what luck owes them. */
export function makePack(kind, R = Math.random, p = null) {
  const k = KINDS[kind], luck = k.choice && p ? (p.luck ||= { epic: 0, legend: 0 }) : null, least = !luck ? 1 : luck.legend + 1 >= LEGEND_BY ? 4 : luck.epic + 1 >= EPIC_BY ? 3 : 1;
  const ranks = (k.fixed || Array.from({ length: k.discs }, (_, i) => roll(R, i === k.discs - 1 ? least : 0))).slice().sort((a, b) => a - b), best = ranks.at(-1), pool = [...k.pool]; if (luck) { luck.epic = best >= 3 ? 0 : luck.epic + 1; luck.legend = best === 4 ? 0 : luck.legend + 1; }
  const out = []; return { kind, open: false, at: 0, discs: ranks.map((r, i) => { if (r === 4) { const n = k.fixed ? 'chainsong' : legend(kind, p, R, out); out.push(n); return copy(null, 4, R, n); } return copy(k.fixed ? k.pool[i] : pool.splice(Math.floor(R() * pool.length), 1)[0], r, R); }) };
}

// --- Whose they are --------------------------------------------------------------------------------------
/** What a disc is worth as plastic, by rarity, and what a mold of your choice costs. Estimates. */
export const PLASTIC = [1, 2, 4, 8, 16], MAKE = 8;
const twins = (a, b) => ['id', 'g', 'p', 'n'].every((k) => a[k] === b[k]) && (a.r || 0) === (b.r || 0);
/** Puts a disc into the bag, or on the shelf when the bag is full. */
export function give(p, x) { (p.bag.length < FULL ? p.bag : (p.shelf ||= [])).push(x); return x; }
/** The pack tears: from here on its discs belong to the player, whatever happens to the page. One they have exactly like it turns into plastic. */
export function tear(p, k) { if (!k.open) { k.open = true; for (const x of k.discs) if (owned(p).some((y) => twins(x, y))) { x.twin = true; p.plastic = (p.plastic || 0) + PLASTIC[x.r || 0]; } else give(p, { ...x }); } return k; }
/** Everything has been seen, the wrapper goes. */
export const finished = (p, k) => { p.packs = p.packs.filter((q) => q !== k); };
/** Melts a disc the player chose to melt. Never a Legendary, and never the last one. */
export function melt(p, x) { if (x.r === 4 || owned(p).length < 2) return false; p.bag = p.bag.filter((y) => y !== x); p.shelf = (p.shelf || []).filter((y) => y !== x); if (!p.bag.length) p.bag.push(p.shelf.shift()); p.plastic = (p.plastic || 0) + PLASTIC[x.r || 0]; return true; }
/** Pours a mold of the player's choice, in the plastic and weight they want. */
export function make(p, id, plastic, g, R = Math.random) { if ((p.plastic || 0) < MAKE || !byId.has(id)) return null; p.plastic -= MAKE; return give(p, { ...copy(id, 0, R), p: plastic, g }); }

// --- How they are won --------------------------------------------------------------------------------------
/** Links on the chain that ends in a pack, and the experience in each. Experience pays for new stars, records, levels and the daily, comes in evenly round after round, and a hole played again in a round brings none: so easy holes cannot be milked. Estimates, tuned with tools/course/pace.mjs to about a pack a round. */
export const LINKS = 12, LINK = 85;
export const linksOf = (p) => Math.floor((p.chain || 0) / LINK);
/** Adds experience to the chain. Returns how many packs that made. */
export function earn(p, xp) { const all = (p.chain || 0) + xp, won = Math.floor(all / (LINKS * LINK)); p.chain = all % (LINKS * LINK); p.won = (p.won || 0) + won; return won; }
/** What comes for certain: a putter after the first hole, a driver after the third, a full pack after all eighteen. holes: how many different ones the player has finished. */
export function gifts(p, holes, R = Math.random) {
  const had = (p.gifts ||= []), got = []; for (const [k, n] of [['putter', 1], ['driver', 3], ['round', 18]]) if (holes >= n && !had.includes(k)) { had.push(k); got.push(k); if (k === 'round') p.won = (p.won || 0) + 1; else (p.packs ||= []).push(makePack(k, R)); }
  return got;
}
/** The player picks what kind the pack is. From here on its contents stand. */
export function choosePack(p, kind, R = Math.random) { if (!(p.won > 0) || !KINDS[kind]?.choice) return null; p.won--; const k = makePack(kind, R, p); (p.packs ||= []).push(k); return k; }
