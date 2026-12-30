// What makes you come back: experience and skills, three stars a hole, and the daily challenge. No page in here, so the tests can play it.
import { rng, holes } from './course.js';
import { local, localToUTC } from './astro.js';
import { LIMIT } from './turns.js'; import { firstTry } from './best.js'; import { earn, gifts, LINKS, linksOf } from './packs.js';

// --- Skills -------------------------------------------------------------------------------------------
export const STEPS_MAX = 10;
export const SKILLS = {
  power: { name: 'Power', what: 'A faster arm, longer throws', text: (n) => `${Math.round(armOf(n) * 3.6)} km/h` },
  accuracy: { name: 'Accuracy', what: 'More time for a Perfect release', text: (n) => `${Math.round(bands(n, 0).good * 668)} ms` }, // at full power the marker needs 2.1 s there and back
  putting: { name: 'Putting', what: 'More time for a Perfect putt', text: (n) => `${Math.round(bands(n, 0).good * 800)} ms` },
  grip: { name: 'Wet grip', what: 'A steadier hand in rain, fog and snow', text: (n) => `${Math.round((1 - slippery(n, 1)) * 100)}% dry` },
};
// The sizes below are estimates, tuned for play. 24 m/s is about what a new amateur throws, 33 m/s a strong professional.
/** Arm speed in m/s. */
export const armOf = (n) => 24 + 0.9 * n;
/** How much of a wet disc's trouble is left at grip step n. wet: 0 dry, 1 soaked. */
export const slippery = (n, wet) => wet * (0.9 - 0.07 * n);
/** Half widths of the Perfect and the Great stretch, as shares of the marker's swing. */
export const bands = (n, slip) => { const good = (0.12 + 0.012 * n) * (1 - 0.45 * slip); return { good, great: Math.min(0.8, good * 2.6) }; };
/** Everybody throws the daily challenge with this arm, so results compare. */
export const HOUSE = { power: 4, accuracy: 4, putting: 4, grip: 4 };

/** Gives a player from an older save what growing needs. */
export function grown(p) { p.xp ||= 0; p.skill = { power: 0, accuracy: 0, putting: 0, grip: 0, ...p.skill }; p.stars ||= {}; p.arm = armOf(p.skill.power); return p; }
const need = (level) => 80 + 20 * level;
export function levelOf(xp) { let level = 1; while (xp >= need(level)) xp -= need(level++); return { level, into: xp, need: need(level) }; }
/** Skill points not spent yet: one for each level after the first. */
export const points = (p) => Math.min(levelOf(p.xp).level - 1, STEPS_MAX * 4) - Object.values(p.skill).reduce((a, b) => a + b, 0);
export function train(p, key) { if (points(p) < 1 || p.skill[key] >= STEPS_MAX) return false; p.skill[key]++; p.arm = armOf(p.skill.power); return true; }

// --- Stars --------------------------------------------------------------------------------------------
// The third star of each hole: [goal, metres]. Every one was within reach of a simulated player.
export const GOALS = { 1: ['park', 10], 2: ['drive', 100], 3: ['park', 8], 4: ['long', 10], 5: ['park', 10], 6: ['clean'], 7: ['sharp'], 8: ['park', 15], 9: ['drive', 110], 10: ['clean'], 11: ['long', 12], 12: ['park', 6], 13: ['clean'], 14: ['sharp'], 15: ['park', 5], 16: ['drive', 105], 17: ['park', 8], 18: ['eagle'] };
const GOAL = {
  park: [(m) => `First throw within ${m} m`, (r, m) => r.shots[0]?.left <= m],
  drive: [(m) => `First throw ${m} m or longer`, (r, m) => r.shots[0]?.far >= m && !r.shots[0].penalty],
  long: [(m) => `Hole out from ${m} m`, (r, m) => r.shots.at(-1)?.from >= m && r.shots.at(-1).left === 0],
  clean: [() => 'Par, no tree touched', (r, _, par) => r.n <= par && r.shots.every((s) => !s.touched)],
  sharp: [() => 'Par, every release Great', (r, _, par) => r.n <= par && r.shots.every((s) => ['Perfect', 'Great', 'Tap'].includes(s.grade))],
  eagle: [() => 'Eagle', (r, _, par) => r.n <= par - 2],
};
/** The three goals of a hole in words. */
export const goalsOf = (n) => { const [k, m] = GOALS[n]; return ['Par', 'Birdie', GOAL[k][0](m)]; };
/** Which of the three a finished hole met. r: { n throws with penalties, shots: [{ from, far, left, touched, penalty, grade }] } */
export function starsFor(n, par, r) { const [k, m] = GOALS[n]; return [r.n <= par, r.n <= par - 1, !!GOAL[k][1](r, m, par)]; }
export const starCount = (p) => Object.values(p.stars).reduce((a, s) => a + s.filter(Boolean).length, 0);

/** How much the game helps, and what playing with less of it adds to a hole's experience. 2: disc, direction and shape. 1: a disc, and the line in still air. 0: nothing but the wind arrow and your eyes. The shares are estimates. */
export const HELP = ['No', 'Some', 'Full'], MORE = [0.5, 0.25, 0];

/**
 * Books a finished hole: new stars and experience. Returns what to show, as [reason, points] lines, and what the hole is worth without its stars.
 * Clean releases pay up to par, so many small throws never beat few good ones. paid: what this hole has brought in this round already, so playing it again only pays for doing better. daily: points for ending the daily challenge with it. best: points for a personal best. r.help: the most help used on the hole.
 */
export function reward(p, n, par, r, paid = 0, daily = 0, best = 0) { const more = MORE[r.help] || 0;
  const got = starsFor(n, par, r), had = p.stars[n] || [false, false, false], fresh = got.map((g, i) => g && !had[i]), under = par - r.n, lines = [r.n < LIMIT ? ['Hole finished', 20] : ['Picked up', 5]];
  if (r.n === 1) lines.push(['Ace', 150]); else if (under > 0) lines.push([under > 1 ? 'Eagle' : 'Birdie', under > 1 ? 60 : 30]); else if (under === 0) lines.push(['Par', 10]);
  const clean = (g) => r.shots.filter((s) => s.grade === g).length, perfect = Math.min(par, clean('Perfect')), great = Math.min(par - perfect, clean('Great')); if (perfect) lines.push([`Perfect × ${perfect}`, perfect * 6]); if (great) lines.push([`Great × ${great}`, great * 2]);
  if (more) lines.push([`Played with ${HELP[r.help].toLowerCase()} help`, Math.round(sum(lines.map((l) => l[1])) * more)]); const worth = sum(lines.map((l) => l[1])); if (paid) lines.push(['Paid before', -Math.min(paid, worth)]);
  const stars = fresh.filter(Boolean).length; if (stars) lines.push([stars > 1 ? `${stars} new stars` : 'New star', stars * 30]); if (best) lines.push(['Your best here', best]); if (daily) lines.push(['Daily challenge', daily]);
  const before = levelOf(p.xp).level; p.stars[n] = got.map((g, i) => g || had[i]); p.xp += sum(lines.map((l) => l[1])); return { got, had, fresh, lines, worth: Math.max(paid, worth), up: levelOf(p.xp).level - before };
}

const NAMES = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' };
/** Fewer throws than ever on this hole and tee? The first time sets the mark and pays nothing. */
function record(p, tee, n, throws) { const best = (p.best ||= {}), k = tee[0] + n, was = best[k]; if (!was || throws < was) best[k] = throws; return throws < was ? 40 : 0; }
/** A player is through with a hole: score, stars, experience and links, all at once, so closing the page loses nothing. day: the daily challenge it belongs to. True when that is now complete. free: practice, which brings nothing. */
export function finish(q, hole, tee, day, free) {
  if (free) { q.done = true; q.score[hole.n - 1] = q.n; q.won = { name: q.n === 1 ? 'Ace' : NAMES[q.n - hole.par[tee]] || `${q.n} throws`, got: [], had: [], fresh: [], lines: [] }; return false; }
  const par = hole.par[tee], i = hole.n - 1, whole = day ? null : firstTry(q, hole.n, tee, dayOf()), last = !!day && day.score.length === day.holes.length - 1; q.done = true; q.score[i] = q.n; q.won = { name: q.n === 1 ? 'Ace' : NAMES[q.n - par] || `${q.n} throws`, ...reward(q.p, hole.n, par, q, q.paid[i], last ? 170 : 0, record(q.p, tee, hole.n, q.n)), ...(whole && { whole }) }; q.paid[i] = q.won.worth;
  if (q.p.packs) { const was = linksOf(q.p); q.won.packs = earn(q.p, Math.max(0, sum(q.won.lines.map((l) => l[1])))); q.won.links = linksOf(q.p) - was + q.won.packs * LINKS; q.won.gifts = gifts(q.p, Object.keys(q.p.stars).length); } // only who collects has packs; friends throw borrowed discs
  if (day) { day.score.push(q.n); day.marks.push(q.shots.map((s) => (s.penalty ? 'penalty' : s.grade))); day.done = last; } return last;
}

// --- The daily challenge --------------------------------------------------------------------------------
// Moments that look good and play differently: month, hour, minute, weather, wind from and to in m/s.
const MOMENTS = [[6, 21, 20, 'clear', 1, 4], [5, 9, 30, 'broken', 3, 7], [10, 8, 30, 'fog', 0, 2], [10, 15, 40, 'broken', 4, 9], [12, 12, 0, 'snow', 1, 5], [7, 14, 0, 'clear', 2, 6], [9, 18, 30, 'broken', 2, 7], [4, 12, 0, 'rain', 3, 7], [11, 13, 0, 'overcast', 5, 10], [8, 20, 0, 'broken', 1, 5], [2, 11, 0, 'clear', 3, 8]];
/** The day in Copenhagen, as 2026-12-31. */
export const dayOf = (ms = Date.now()) => { const d = local(ms); return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`; };
const count = (day) => Math.round(Date.parse(day) / 86400000);
/** Three holes, one from each third of the course, and one moment: the same for everybody on that day. */
export function dailyOf(day) {
  const n = count(day) - count('2026-12-29'), R = rng(count(day) * 7919 + 11), three = [0, 6, 12].map((a) => holes[a + Math.floor(R() * 6)].n), [mo, h, mi, kind, lo, hi] = MOMENTS[Math.floor(R() * MOMENTS.length)];
  return { day, n, holes: three, tee: R() < 0.6 ? 'yellow' : 'white', kind, wind: Math.round((lo + R() * (hi - lo)) * 2) / 2, dir: Math.floor(R() * 24) / 24 * 2 * Math.PI, ms: localToUTC(2026, mo, 15, h, mi) };
}
/** How many days somebody has played. It only goes up: a missed day costs nothing. */
export const daysPlayed = (s) => s?.days || 0;
export const dayDone = (s, day) => (s?.last === day ? s : { last: day, days: daysPlayed(s) + 1 });
export const sum = (l) => l.reduce((a, b) => a + b, 0);
export const under = (d) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : 'even');
const BOX = { Perfect: '🟩', Tap: '🟩', Great: '🟨', penalty: '🟥' };
/** marks: for each hole, the grade of every throw; score: throws with penalties; days: how many days played, 0 to leave it out. */
export function shareText(d, score, marks, days, url) {
  const par = d.holes.map((n) => holes[n - 1].par[d.tee]);
  return [`Chainsong daily #${d.n}: ${under(sum(score) - sum(par))}`, ...d.holes.map((n, i) => `🥏 Hole ${n}: ${marks[i].map((g) => BOX[g] || '⬜').join('')} ${under(score[i] - par[i])}`), ...(days > 1 ? [`${days} days played`] : []), url].join('\n');
}
/** A round as text: a circle for each hole, gold under par and dark above it. */
export function roundText(score, tee, url) {
  const l = holes.filter((h) => score[h.n - 1]), d = l.map((h) => score[h.n - 1] - h.par[tee]), dots = d.map((v) => (v < 0 ? '🟡' : v ? '⚫' : '⚪')).join('');
  return [`Chainsong, Valbyparken: ${under(sum(d))}`, `${sum(l.map((h) => score[h.n - 1]))} throws from the ${tee} tees`, ...dots.match(/.{1,9}/gu), url].join('\n');
}
