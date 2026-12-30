// How fast a collection grows: players with human timing start with one disc, follow the caddie, win packs and throw what was in them.
// node tools/course/pace.mjs [players 2] [rounds 8] [seed 1] [timing in ms 50]   Simulated thumbs are an assumption: do not tune the pace to them alone.
import { readFileSync } from 'node:fs'; const at = (p) => new URL(`../../site/course/${p}`, import.meta.url); globalThis.fetch = async () => ({ text: async () => readFileSync(at('data/discs.csv'), 'utf8') });
const [C, S, P, L, K, A] = await Promise.all(['course', 'sim', 'progress', 'discs', 'packs', 'caddie'].map((f) => import(at(`js/${f}.js`)))), { inHand } = await import(at('js/plastics.js')), { TASKS } = await import(at('js/weekly.js')); await L.loadDiscs();
const [players = 2, rounds = 8, seed = 1, ms = 50] = process.argv.slice(2).map(Number), T = 'yellow', RAD = Math.PI / 180, table = Array.from({ length: rounds }, () => []), done = Object.fromEntries(Object.keys(TASKS).map((k) => [k, 0]));
for (let one = 0; one < players; one++) {
  const rnd = C.rng((seed * 97 + one) * 7919 + 3), gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / 0.707; }, p = P.grown({ name: 'x', bag: [K.copy(K.STARTERS[one % 3], 0, rnd)], packs: [] }); p.gifts = [];
  const open = () => { while (p.won) K.choosePack(p, K.CHOICE[Math.floor(rnd() * 4)], rnd); for (const k of [...p.packs]) { K.tear(p, k); K.finished(p, k); } };
  for (let round = 0; round < rounds; round++) {
    const speed = 1 + rnd() * 8, dir = rnd() * 6.283, q = { p, score: [], paid: Array(18).fill(0) }; let packs = 0, links = 0, sum = 0;
    for (const h of C.holes) {
      C.setHole(h.n); let lie = h.tee[T]; q.n = 0; q.shots = []; q.help = 2; const calm = S.makeWind(speed, dir, 0), left = (l) => Math.hypot(l[0] - h.basket[0], l[1] - h.basket[1]), skill = P.levelOf(p.xp).level > 4 ? 2 : 0, who = { arm: P.armOf(skill), left: false, wet: 0 }, bag = p.bag.map(inHand);
      while (q.n < 12) {
        const from = left(lie); if (from < 2) { q.n++; q.shots.push({ from, far: from, left: 0, touched: false, grade: 'Tap' }); break; }
        const it = A.caddie({ who, bag, lie, hole: h, tee: T, wind: calm, rho: 1.225 }); let r; while (!(r = it.next()).done); const c = r.value, bands = P.bands(skill, 0), e = Math.cos(Math.PI / 2 + gauss() * ms / 1000 * 2 * Math.PI / (3 - 0.9 * c.power)), a = Math.abs(e), grade = a <= bands.good ? 'Perfect' : a <= bands.great ? 'Great' : 'Wide', x = Math.max(0, a - bands.great) / (1 - bands.great), late = a <= bands.good ? 0 : Math.sign(e) * (a <= bands.great ? 1.5 * (a - bands.good) / (bands.great - bands.good) : 1.5 + 8 * x), g = () => (rnd() + rnd() - 1) * ({ Perfect: 0.25, Great: 0.6 }[grade] ?? 1);
        const o = S.params(who, { type: c.type, disc: bag[c.i], yaw: c.yaw + late * RAD + g() * 0.006 + gauss() * 0.4 * RAD, hyzer: c.hyzer + g() * 0.8 + gauss() * (c.type === 'putt' ? 1 : 2), launch: c.lift, nose: 2 * x + g() * 0.3, power: Math.min(1, Math.max(0.15, c.power + gauss() * 0.02)) }, lie), th = new S.Throw({ ...o, hole: h, rho: 1.225, wind: S.makeWind(speed, dir, 1, 1 + (rnd() * 1e4 | 0)), wobble: 0.25 * x, seed: rnd() * 1e6 | 0, time: rnd() * 500 }).run(), ru = S.ruling(th, h, T);
        q.n += 1 + ru.penalty; q.shots.push({ from, far: Math.hypot(th.s[0] - lie[0], th.s[2] - lie[1]), left: ru.kind === 'holed' ? 0 : left(ru.lie), touched: th.events.some((v) => v.type === 'trunk' || v.type === 'leaves'), penalty: ru.penalty, grade }); { const own = q.shots, s = own.at(-1), dx = th.s[0] - lie[0], dz = th.s[2] - lie[1], tap = ru.kind === 'ok' && left(ru.lie) < 2, id = p.bag[c.i].id; s.id = id; const t = { end: ru.kind === 'holed' ? 'holed' : tap ? 'tapped' : q.n >= 12 ? 'limit' : '', ok: ru.kind === 'ok' || ru.kind === 'holed', holed: ru.kind === 'holed', from, left: s.left, far: s.far, n: q.n + tap, par: h.par[T], shots: own, id, type: c.type, tail: speed * Math.cos(dir - c.yaw), side: dz * Math.cos(c.yaw) - dx * Math.sin(c.yaw), wet: false, night: false }; for (const k of Object.keys(TASKS)) if (TASKS[k].hit(t)) done[k]++; }
        if (ru.kind === 'holed') break; lie = ru.lie;
      }
      P.finish(q, h, T); packs += q.won.packs + q.won.gifts.length; links += q.won.links; sum += q.n - h.par[T]; open();
    }
    const all = K.owned(p); table[round].push([sum, links, packs, all.length, new Set(all.map((x) => x.id)).size, P.starCount(p), P.levelOf(p.xp).level]);
  }
}
const mean = (l, i) => l.reduce((a, v) => a + v[i], 0) / l.length; console.log('round  to par  links  packs  discs  molds  stars  level'); table.forEach((l, i) => console.log([i + 1, ...l[0].map((_, k) => mean(l, k).toFixed(1))].map((v) => String(v).padStart(6)).join(' ')));
console.log(`\nPieces of the weekly set that fell into place by themselves, a round:\n${Object.entries(done).map(([k, n]) => `${k} ${(n / players / rounds).toFixed(1)}`).join(', ')}`);
