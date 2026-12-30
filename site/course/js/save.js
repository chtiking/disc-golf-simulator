// What you earned lives in this browser and nowhere else, so it is looked after: everything read is checked, the state at the start of
// a visit is kept beside it, and a tab never writes over what another tab has saved since.
import { LEGENDS } from './looks.js';
const PREVIEW = /\/preview\//.test(globalThis.location?.pathname || ''); // the preview is next door on the same site, with the same storage
export const KEY = PREVIEW ? 'valby18-preview' : 'valby18';
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), num = (v, a, b, or) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or), parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
const spot = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite), hole = (n) => Number.isInteger(n) && n >= 1 && n <= 18, scores = (l) => Array.from({ length: 18 }, (_, i) => num(l?.[i], 1, 99, null));

/** A disc of somebody's own: mold, grams, plastic, wear, and how it looks: rarity r, the pour seed, n which legend, st an official stamp. */
function copied(x) {
  if (!obj(x) || typeof x.id !== 'string' || !Number.isFinite(x.g)) return null; const { id, g, r, seed, n, st } = x, word = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v), rank = Math.round(num(r, 0, 4, 0));
  return { id, g, color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#ff5a36', p: ['base', 'tough', 'clear'].includes(x.p) ? x.p : 'tough', w: num(x.w, 0, 1, 0), ...((r !== undefined || seed !== undefined) && { r: rank, seed: Math.round(num(seed, 0, 1e9, 0)) }), ...(rank === 4 && { n: Object.hasOwn(LEGENDS, n) ? n : 'chainsong' }), ...(word(st) && { st }), ...(x.twin === true && { twin: true }) };
}
const copies = (l) => (Array.isArray(l) ? l : []).map(copied).filter(Boolean);
function sealed(k) { if (!obj(k) || !/^[a-z]{1,20}$/.test(k.kind)) return null; const discs = copies(k.discs); return discs.length ? { kind: k.kind, open: !!k.open, at: Math.round(num(k.at, 0, discs.length, 0)), discs } : null; }

/** What a player's collection stands at: packs won, links, luck owed, plastic, gifts had, best scores, and the discs put aside when they started afresh. */
function gathered(p) {
  const o = {}, whole = (k, most) => { if (p[k] !== undefined) o[k] = Math.round(num(p[k], 0, most, 0)); }; whole('won', 999); whole('chain', 1e5); whole('plastic', 1e6); if (obj(p.luck)) o.luck = { epic: Math.round(num(p.luck.epic, 0, 99, 0)), legend: Math.round(num(p.luck.legend, 0, 99, 0)) };
  if (p.gifts !== undefined) o.gifts = (Array.isArray(p.gifts) ? p.gifts : []).filter((g) => typeof g === 'string' && /^[a-z]{1,20}$/.test(g)).slice(0, 20); if (p.best !== undefined) o.best = Object.fromEntries(Object.entries(obj(p.best) ? p.best : {}).filter(([k, v]) => /^[wyr]([1-9]|1[0-8])$/.test(k) && Number.isInteger(v) && v > 0 && v < 100)); if (p.before !== undefined) o.before = copies(p.before); if (typeof p.kept === 'boolean') o.kept = p.kept; if (p.far !== undefined) o.far = num(p.far, 0, 1000, 0); return o;
}

function player(p, i) {
  if (!obj(p)) return null; const skill = {}, stars = {}; for (const k of ['power', 'accuracy', 'putting', 'grip']) skill[k] = Math.round(num(p.skill?.[k], 0, 10, 0));
  for (const [n, s] of Object.entries(obj(p.stars) ? p.stars : {})) if (hole(+n) && Array.isArray(s)) stars[n] = [0, 1, 2].map((k) => !!s[k]);
  const { won, chain, plastic, luck, gifts, best, before, kept, far, ...rest } = p;
  return { ...rest, ...gathered(p), name: typeof p.name === 'string' && p.name ? p.name.slice(0, 16) : `Player ${i + 1}`, left: !!p.left, xp: num(p.xp, 0, 1e9, 0), skill, stars, ...(p.pick === true && { pick: true }), bag: copies(p.bag), ...(p.shelf !== undefined && { shelf: copies(p.shelf) }), ...(p.packs !== undefined && { packs: (Array.isArray(p.packs) ? p.packs : []).map(sealed).filter(Boolean).slice(0, 60) }) };
}
/** Where a player stands on a hole. fly: a throw that was in the air. won: what the hole brought, until it has been shown. */
const standing = (q) => (obj(q) && Number.isInteger(q.n) && q.n >= 0 && spot(q.lie) ? { ...q, combo: num(q.combo, 0, 999, 0), help: num(q.help, 0, 2, 2), shots: Array.isArray(q.shots) ? q.shots.filter(obj) : [], score: scores(q.score), paid: Array.from({ length: 18 }, (_, i) => num(q.paid?.[i], 0, 999, 0)), fly: obj(q.fly) && Array.isArray(q.fly.s) && q.fly.s.length === 3 && q.fly.s.every(Number.isFinite) && spot(q.fly.start) && spot(q.fly.lastIn) ? q.fly : null, won: obj(q.won) && typeof q.won.name === 'string' && ['got', 'had', 'fresh', 'lines'].every((k) => Array.isArray(q.won[k])) && q.won.lines.every((l) => Array.isArray(l) && typeof l[0] === 'string' && Number.isFinite(l[1])) ? q.won : null } : null);
/** A save the game can start with, or null when the text is none. What is damaged is left out, the rest stays. */
export function mend(d) {
  if (!obj(d) || !obj(d.S)) return null; const S = { ...d.S }, r = d.round; S.players = (Array.isArray(S.players) ? S.players : []).map(player).filter(Boolean).slice(0, 6);
  const day = S.day; S.day = obj(day) && Array.isArray(day.holes) && day.holes.length === 3 && day.holes.every(hole) && Array.isArray(day.score) && day.score.every(Number.isFinite) && Array.isArray(day.marks) && day.marks.every(Array.isArray) && day.marks.length === day.score.length ? { ...day, q: standing(day.q) } : null; S.practice = obj(S.practice) ? { bag: copies(S.practice.bag).slice(0, 15) } : null; const k = S.streak; S.streak = obj(k) && typeof k.last === 'string' ? { last: k.last, days: num(k.days ?? Math.max(k.run || 0, k.best || 0), 0, 1e6, 0) } : null;
  const P = Array.isArray(r?.P) ? r.P.map(standing) : []; return { ...d, S, round: obj(r) && hole(r.n) && ['red', 'yellow', 'white'].includes(r.tee) && P.some(Boolean) ? { n: r.n, tee: r.tee, cur: Math.round(num(r.cur, 0, 5, 0)), P } : null };
}
/** Settings of the kind the game expects, for each one it knows. */
export const fit = (given, plain) => Object.fromEntries(Object.entries(plain).map(([k, v]) => [k, given && k in given && (v === null || typeof given[k] === typeof v) ? given[k] : v]));

export class Store {
  constructor(box, key = KEY) { this.box = box; this.key = key; this.seen = null; }
  text(k = this.key) { try { return this.box.getItem(k); } catch { return null; } }
  /** Reads the save. When it is damaged, the one from the start of the last visit takes its place. */
  read() { this.seen = this.text(); let d = mend(parse(this.seen)); if (d) this.set(`${this.key}-before`, this.seen); else d = mend(parse(this.text(`${this.key}-before`))); return d; }
  set(k, t) { try { this.box.setItem(k, t); return true; } catch { return false; } }
  /** 'ok', 'full' when the browser does not keep it, 'other' when another tab has saved since: then nothing is written. */
  write(d) { const now = this.text(); if (now !== null && now !== this.seen) return 'other'; const t = JSON.stringify(d); if (!this.set(this.key, t)) return 'full'; this.seen = t; return 'ok'; }
  /** Puts a save from a file in place of whatever is there. */
  replace(d) { this.seen = this.text(); return this.write(d); }
}
/** The save as a file for the player to keep, and back. */
export const pack = (d, now = new Date()) => JSON.stringify({ game: 'Valbyparken disc golf', saved: now.toISOString(), ...d });
export const unpackSave = (t) => { const d = mend(parse(t)); return d?.S.players.length ? d : null; };
