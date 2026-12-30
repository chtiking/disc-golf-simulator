// The weekly set: five things to try. Everybody draws from the same list each week. No page in here.
import { rng } from './course.js';
import { byId } from './discs.js';
import { owned } from './packs.js';

const has = (f) => (p) => owned(p).some((x) => { const d = byId.get(x.id); return d && f(d); }), par = (s) => s.end && s.end !== 'limit' && s.n <= s.par, kind = (s) => byId.get(s.id);
/**
 * s: a throw that has ended, as feat() in main.js tells it: { end, ok, holed, from, left, far, n, par, shots, id, type, tail, side }. shots: the throws of the player's own on this hole, each with { id, touched, wet, night }.
 * side: metres to the right of the line it was thrown on, to the left for a left-hander. need: a disc somebody has to own, or the task is not offered. times: how often, and every hole counts once.
 */
export const TASKS = {
  long: { what: 'Hole out from 12 m or more', times: 1, hit: (s) => s.holed && s.from >= 12 },
  park: { what: 'First throw within 6 m of the basket', times: 4, hit: (s) => s.shots.length === 1 && s.ok && s.left <= 6 },
  clean: { what: 'Par without touching a tree', times: 9, hit: (s) => par(s) && s.shots.every((x) => !x.touched) },
  birdie: { what: 'Birdie or better', times: 5, hit: (s) => par(s) && s.n < s.par },
  night: { what: 'Par in the dark', times: 2, hit: (s) => par(s) && s.shots.every((x) => x.night) },
  rain: { what: 'Par in rain or snow', times: 2, hit: (s) => par(s) && s.shots.every((x) => x.wet) },
  fore: { what: 'A forehand from 30 m or more that lands within 8 m of the basket', times: 3, hit: (s) => s.type === 'fore' && s.ok && s.from >= 30 && s.left <= 8 },
  one: { what: 'Par with the same disc for every throw', times: 3, hit: (s) => par(s) && new Set(s.shots.map((x) => x.id).filter(Boolean)).size === 1 },
  tree: { what: 'Par although a throw hit a tree', times: 2, hit: (s) => par(s) && s.shots.some((x) => x.touched) },
  small: { what: 'Par with putters and midranges only', times: 3, need: has((d) => d.speed <= 5), hit: (s) => par(s) && s.shots.every((x) => !x.id || byId.get(x.id)?.speed <= 5) },
  drive: { what: 'Throw a distance driver 90 m or more', times: 3, need: has((d) => d.speed >= 11), hit: (s) => s.ok && s.far >= 90 && kind(s)?.speed >= 11 },
  wind: { what: 'Land within 15 m of the basket, from 40 m or more, against 4 m/s of wind', times: 1, need: has((d) => d.speed >= 7 && d.turn + d.fade >= 2), hit: (s) => s.ok && s.from >= 40 && s.left <= 15 && s.tail <= -4 },
  hook: { what: 'A backhand of 50 m or more that ends 15 m left of your line', times: 3, need: has((d) => d.fade >= 3), hit: (s) => s.type === 'back' && s.ok && s.far >= 50 && s.side <= -15 },
  turn: { what: 'A backhand of 50 m or more that ends 12 m right of your line', times: 3, need: has((d) => d.turn <= -2), hit: (s) => s.type === 'back' && s.ok && s.far >= 50 && s.side >= 12 },
};
const SIZE = 5;
/** The Monday of a day, both as 2026-12-31. */
export const weekOf = (day) => { const t = Date.parse(day), d = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - d * 864e5).toISOString().slice(0, 10); };
/** The list of a week in its order, without what this player has no disc for. */
export function drawn(week, p, size = SIZE) { const R = rng(Math.round(Date.parse(week) / 864e5) * 6151 + 3), l = Object.keys(TASKS).map((k) => [R(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); return l.filter((k) => !TASKS[k].need || TASKS[k].need(p)).slice(0, size); }
const swap = { left: 'right', right: 'left' }, count = (set, k) => Math.min(TASKS[k].times, set.got[k]?.length || 0);
/** left: for a left-hander, whose discs curve the other way. */
export const tally = (set, left) => set.keys.map((k) => ({ key: k, what: left ? TASKS[k].what.replace(/\b(left|right)\b/g, (w) => swap[w]) : TASKS[k].what, n: count(set, k), of: TASKS[k].times })), ready = (set) => set.keys.every((k) => count(set, k) >= TASKS[k].times);
/** The set to play. A set somebody has begun waits until it is done, however long that takes: a new week only replaces one that is finished or untouched. A task whose disc is gone makes room for the next one of that week, or the set could never be finished. */
export function current(set, p, day) {
  const week = weekOf(day); if (!set || (set.week !== week && (ready(set) || !Object.keys(set.got).length))) return { week, keys: drawn(week, p), got: {} };
  const lost = (k) => TASKS[k].need && !TASKS[k].need(p) && count(set, k) < TASKS[k].times; if (set.keys.some(lost)) { const more = drawn(set.week, p, 99).filter((k) => !set.keys.includes(k)); set.keys = set.keys.map((k) => { if (!lost(k) || !more.length) return k; delete set.got[k]; return more.shift(); }); } return set;
}
/** Counts a throw. Returns what got on by it, and whether that was the last piece, which brings a pack. */
export function score(set, p, hole, s) {
  if (ready(set)) return { on: [], done: false }; const on = []; for (const k of set.keys) if (count(set, k) < TASKS[k].times && !set.got[k]?.includes(hole) && TASKS[k].hit(s)) { (set.got[k] ||= []).push(hole); on.push(k); }
  const done = on.length > 0 && ready(set); if (done) p.won = (p.won || 0) + 1; return { on, done };
}
