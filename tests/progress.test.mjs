// Growing, stars, the daily challenge and the pull throw, played without a page.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as C from '../site/course/js/course.js'; import * as P from '../site/course/js/progress.js'; import { params, makeWind, Throw, ruling, THROW } from '../site/course/js/sim.js'; import { loadDiscs, byId } from '../site/course/js/discs.js'; import { Aim, Pull } from '../site/course/js/clicks.js';
globalThis.fetch = async () => ({ text: async () => readFileSync(new URL('../site/course/data/discs.csv', import.meta.url), 'utf8') }); await loadDiscs();
const RAD = Math.PI / 180, shot = (o) => ({ from: 60, far: 55, left: 5, touched: false, penalty: 0, grade: 'Great', ...o });

test('experience turns into levels, levels into points, and points into skills up to their limit', () => {
  const p = P.grown({}); assert.equal(P.points(p), 0); assert.equal(P.train(p, 'power'), false); p.xp = 1e6; assert.equal(P.points(p), 40); let n = 0; while (P.train(p, 'power')) n++; assert.equal(n, 10); assert.equal(p.arm, P.armOf(10)); assert.equal(P.points(p), 30);
  const q = P.grown({ xp: 100 }); assert.equal(P.levelOf(99).level, 1); assert.equal(P.levelOf(100).level, 2); assert.equal(P.points(q), 1);
});
test('every step in a skill helps, and a wet disc is harder until you train for it', () => { for (let n = 1; n <= 10; n++) { assert.ok(P.armOf(n) > P.armOf(n - 1)); assert.ok(P.bands(n, 0).good > P.bands(n - 1, 0).good); assert.ok(P.slippery(n, 1) < P.slippery(n - 1, 1)); } assert.ok(P.bands(3, 1).good < P.bands(3, 0).good); });
test('each hole has a third goal, and stars once won are kept', () => {
  assert.deepEqual(Object.keys(P.GOALS).map(Number), C.holes.map((h) => h.n)); for (const h of C.holes) assert.ok(P.goalsOf(h.n)[2].length > 4);
  const p = P.grown({}), a = P.reward(p, 1, 3, { n: 2, shots: [shot({ left: 9 }), shot({ from: 9, left: 0 })] }); assert.deepEqual(a.fresh, [true, true, true]); assert.equal(P.starCount(p), 3);
  const xp = p.xp, b = P.reward(p, 1, 3, { n: 5, shots: Array(5).fill(shot()) }); assert.deepEqual(b.fresh, [false, false, false]); assert.equal(P.starCount(p), 3); assert.ok(p.xp - xp < 40);
});
test('the goals read the throws, not only the score', () => {
  assert.equal(P.starsFor(6, 4, { n: 4, shots: [shot({ touched: true }), shot(), shot(), shot({ left: 0 })] })[2], false); assert.equal(P.starsFor(7, 3, { n: 3, shots: [shot(), shot({ grade: 'Late' }), shot({ left: 0 })] })[2], false);
  assert.equal(P.starsFor(2, 5, { n: 5, shots: [shot({ far: 120, penalty: 1 })] })[2], false); assert.equal(P.starsFor(2, 5, { n: 5, shots: [shot({ far: 100 })] })[2], true); assert.equal(P.starsFor(4, 3, { n: 1, shots: [shot({ from: 68, left: 0 })] })[2], true); assert.equal(P.starsFor(18, 4, { n: 2, shots: [shot(), shot({ left: 0 })] })[2], true);
});
test('a day is the same for everybody, days differ, and every day can be played', () => { const seen = new Set(); for (let i = 0; i < 400; i++) { const day = new Date(Date.UTC(2026, 11, 30) + i * 864e5).toISOString().slice(0, 10), a = P.dailyOf(day); assert.deepEqual(a, P.dailyOf(day)); assert.equal(a.n, i + 1); assert.equal(new Set(a.holes).size, 3); assert.ok(a.holes.every((n) => n >= 1 && n <= 18) && a.wind >= 0 && a.wind <= 10 && Number.isFinite(a.ms)); seen.add(JSON.stringify([a.holes, a.kind, a.wind])); } assert.ok(seen.size > 300, `${seen.size}`); });
test('the challenge changes at midnight in Copenhagen', () => { assert.equal(P.dayOf(Date.UTC(2026, 11, 30, 22, 59)), '2026-12-30'); assert.equal(P.dayOf(Date.UTC(2026, 11, 30, 23, 1)), '2026-12-31'); });
test('a streak grows day by day, breaks after a missed day and remembers the best', () => { let s = P.streakOn(null, '2026-12-30'); s = P.streakOn(s, '2026-12-31'); s = P.streakOn(s, '2027-01-01'); assert.equal(s.run, 3); assert.equal(P.streakOn(s, '2027-01-01'), s); assert.equal(P.running(s, '2027-01-02'), 3); assert.equal(P.running(s, '2027-01-03'), 0); assert.deepEqual(P.streakOn(s, '2027-01-04'), { last: '2027-01-04', run: 1, best: 3 }); });
test('the shared text shows the score and gives no advice away', () => { const d = P.dailyOf('2026-12-31'), par = d.holes.map((n) => C.holes[n - 1].par[d.tee]), t = P.shareText(d, par.map((v, i) => v - (i === 0)), [['Perfect', 'Great'], ['', 'Late'], ['Perfect']], 4, 'https://example.org/'); assert.match(t, /#2: −1\n/); assert.match(t, /🟩🟨 −1\n/); assert.match(t, /⬜⬜ even\n/); assert.match(t, /4 days in a row\nhttps/); });

/** A pull on hole n, aimed down the fairway. */
function pull(n, o = {}) {
  C.setHole(n); const h = C.hole, type = o.type || 'back', from = o.from || h.tee.yellow, yaw = o.from ? Math.atan2(h.basket[1] - from[1], h.basket[0] - from[0]) : C.ahead(h, 'yellow', from), lift = type === 'putt' ? 7 : 8;
  const make = (v, e) => ({ ...params({ arm: 27, left: o.left }, { type, disc: { disc: byId.get(o.id || 'MVP|Reactor'), g: 174 }, yaw: yaw + e.late * RAD, hyzer: v.hyzer, launch: v.lift, nose: e.nose, power: v.power }, from), hole: h, wind: makeWind(3, 1, 0), wobble: e.wobble });
  const aim = new Aim(type, 'yellow'); for (let i = 0; i < 40; i++) aim.move(make, { lift, hyzer: 0 }, 'still'); return new Pull({ make, type, left: o.left, tee: 'yellow', reach: 60, lift, power: aim.power, skill: o.skill, slip: o.slip });
}
const until = (p, ok) => { for (let i = 0; i < 2000; i++) { p.move(1 / 120); if (ok(p.e)) return p.release(); } throw new Error('the marker never got there'); };
test('a short pull is no throw, and sliding back calls it off', () => { const p = pull(5); p.drag(0, 0.05); p.move(0.1); assert.equal(p.release(), null); p.drag(0, 0.6); p.move(0.1); assert.ok(p.line); p.drag(0, 0.02); p.move(0.1); assert.equal(p.line, null); assert.equal(p.release(), null); });
test('letting go in the middle is Perfect and adds nothing; the edges cost, on the side of the marker', () => {
  const p = pull(5); p.drag(0, Pull.depth(0.8)); assert.ok(Math.abs(p.v.power - 0.8) < 1e-9); const a = until(p, (e) => Math.abs(e) < 0.03); assert.equal(a.grade, 'Perfect'); assert.deepEqual(a.slip, { nose: 0, wobble: 0, late: 0 });
  const l = until(p, (e) => e < -0.9), r = until(p, (e) => e > 0.9); assert.ok(l.slip.late < -5 && r.slip.late > 5 && r.slip.wobble > 0); assert.equal(l.grade, 'Early'); assert.equal(r.grade, 'Late'); const g = until(p, (e) => Math.abs(e) > p.bands.good + 0.02 && Math.abs(e) < p.bands.great - 0.02); assert.equal(g.grade, 'Great'); assert.ok(Math.abs(g.slip.late) < 1.5);
  p.drag(0, 1); assert.equal(until(p, (e) => Math.abs(e) < 0.03).grade, 'Too hard');
});
test('pulling to a side curves the throw to that side, for every grip and hand', () => { for (const [type, left] of [['back', false], ['back', true], ['fore', false], ['fore', true]]) { const at = (x) => { const p = pull(14, { type, left }); p.drag(x, 0.7); p.move(0.01); const [q, r] = [p.line.path[0], p.line.path.at(-1)], a = C.ahead(C.hole, 'yellow', C.hole.tee.yellow); return -(r[0] - q[0]) * Math.sin(a) + (r[2] - q[2]) * Math.cos(a); }; assert.ok(at(-0.8) < at(0) && at(0) < at(0.8), `${type} ${left}: ${at(-0.8)} ${at(0)} ${at(0.8)}`); } });
test('a first-time player has at least 60 ms for a Perfect at full power', () => { const p = pull(5); p.drag(0, Pull.depth(1)); let n = 0; for (let i = 0; i < 10000; i++) { p.move(1e-3); if (Math.abs(p.e) <= p.bands.good) n++; } const passes = 10 * 2 / (3 - 0.9); assert.ok(n / passes > 60 && n / passes < 200, `${(n / passes).toFixed(0)} ms`); });
