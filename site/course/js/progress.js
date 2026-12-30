// What makes you come back: experience and skills, three stars a hole, and the daily challenge. No page in here, so the tests can play it.
import { rng, holes } from './course.js';
import { local, localToUTC } from './astro.js';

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

/** Books a finished hole: new stars and experience. Returns what to show, as [reason, points] lines. */
export function reward(p, n, par, r) {
  const got = starsFor(n, par, r), had = p.stars[n] || [false, false, false], fresh = got.map((g, i) => g && !had[i]), under = par - r.n, lines = [['Hole finished', 20]];
  if (r.n === 1) lines.push(['Ace', 150]); else if (under > 0) lines.push([under > 1 ? 'Eagle' : 'Birdie', under > 1 ? 60 : 30]); else if (under === 0) lines.push(['Par', 10]);
  const perfect = r.shots.filter((s) => s.grade === 'Perfect').length, great = r.shots.filter((s) => s.grade === 'Great').length; if (perfect) lines.push([`Perfect × ${perfect}`, perfect * 6]); if (great) lines.push([`Great × ${great}`, great * 2]);
  const stars = fresh.filter(Boolean).length; if (stars) lines.push([stars > 1 ? `${stars} new stars` : 'New star', stars * 30]);
  const before = levelOf(p.xp).level; p.stars[n] = got.map((g, i) => g || had[i]); p.xp += lines.reduce((a, l) => a + l[1], 0); return { got, had, fresh, lines, up: levelOf(p.xp).level - before };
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
/** The run of days after finishing on this one. */
export function streakOn(s, day) { if (s?.last === day) return s; const run = s && count(day) - count(s.last) === 1 ? s.run + 1 : 1; return { last: day, run, best: Math.max(run, s?.best || 0) }; }
/** Still counts today: finished today or yesterday. */
export const running = (s, day) => (s && count(day) - count(s.last) <= 1 ? s.run : 0);
export const sum = (l) => l.reduce((a, b) => a + b, 0);
export const under = (d) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : 'even');
const BOX = { Perfect: '🟩', Tap: '🟩', Great: '🟨', penalty: '🟥' };
/** marks: for each hole, the grade of every throw; score: throws with penalties. */
export function shareText(d, score, marks, streak, url) {
  const par = d.holes.map((n) => holes[n - 1].par[d.tee]);
  return [`Valbyparken daily #${d.n}: ${under(sum(score) - sum(par))}`, ...d.holes.map((n, i) => `🥏 Hole ${n}: ${marks[i].map((g) => BOX[g] || '⬜').join('')} ${under(score[i] - par[i])}`), ...(streak > 1 ? [`${streak} days in a row`] : []), url].join('\n');
}
