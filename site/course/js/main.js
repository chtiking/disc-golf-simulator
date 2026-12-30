// The game: walking, the body you look down at, the throw, the round, and the loop that ties it together.
import { makeRenderer, light } from './render.js';
import { Weather, KINDS } from './weather.js';
import { localToUTC, local } from './astro.js';
import * as M from './mathx.js';
import * as C from './course.js';
import { Mesh } from './geo.js';
import { Throw, params, makeWind, ruling, THROW } from './sim.js';
import { Aim, Shot, Pull, preview, strain } from './clicks.js';
import { Chase, foresee, pace } from './follow.js';
import * as P from './progress.js';
import { book, brushed, nextUp, outcome, TAP } from './turns.js';
import { KEY, Store, fit, mend, pack, unpackSave } from './save.js';
import { Sharp } from './sharp.js';
import { drawHud, drawMapOnly, puck, confetti } from './hud.js';
import { blend, loadBlank, paintDisc } from './prints.js';
import { hang, links, metal, swing } from './chains.js';
import { where } from './files.js';
import { airDensity, DT } from './physics.js';
import { loadDiscs, byId, presetBag, BAGS, chart, typeOf } from './discs.js';
import { initBag, openBag } from './bag.js';
import { caddie } from './caddie.js';
import { inHand, madeOf, worn } from './plastics.js';
import * as A from './audio.js';

const $ = (s) => document.querySelector(s), RAD = Math.PI / 180, PC = ['#ff5a3c', '#1f8fe0', '#ffc23d', '#ff8fb1', '#35b48d', '#8f7bff'], cv = $('#view');
let box; try { box = localStorage; } catch { /* a browser that keeps nothing: the first save says so */ }
// 'valby13' is what the game saved when hole 13 was all there was: its players and settings carry over, its scores do not.
const store = new Store(box), kept18 = store.read(), old = window.claude?.hot?.data || kept18 || { ...mend({ S: KEY === 'valby18' ? new Store(box, 'valby13').read()?.S || {} : {} }), first: true };
const touch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', touch); for (const [k, f] of [['steel', 'steel'], ['goldc', 'gold'], ['coralc', 'coral'], ['inkc', 'ink']]) document.documentElement.style.setProperty(`--${k}`, `url(${where(`tex/chain-${f}.png`)})`);
// follow: the camera flies with the disc. walk: you walk to it yourself. pulls: throws made with a pull, so the hint knows when to stop. day: the daily challenge being played. streak: the days played.
const PLAIN = { v: 0, players: [], tee: 'yellow', quality: touch ? 'low' : 'high', sens: 1, wx: 'broken', live: false, speed: 1, ms: localToUTC(2026, 6, 12, 19, 30), mute: false, how: touch ? 'pull' : 'click', pace: 1, map: true, follow: true, walk: false, help: 2, pulls: 0, day: null, streak: null }, S = fit(old.S, PLAIN); for (const [k, l] of [['tee', Object.keys(C.TEES)], ['quality', ['low', 'medium', 'high']], ['wx', Object.keys(KINDS)], ['how', ['pull', 'click', 'flick']], ['help', [0, 1, 2]]]) if (!l.includes(S[k])) S[k] = PLAIN[k];
if (touch && !S.v) S.how = 'pull'; S.v = 2; const buzz = (p) => { if (!S.mute) navigator.vibrate?.(p); };
let hole = C.hole, B = hole.basket, R, W, G = null, mode = 'menu', clock = 0, last = 0, wind, env, lightOn = null, msgT = 0, dead = false, due = false, pick = 0, sharp; // due: the hole waits a moment before it goes on. pick: a hole chosen in the menu while another is being played
const me = { x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, step: 0, eye: 1.68, land: 0 }, arm = { on: false, pull: 0, dx: 0, peak: 0, t0: 0, fwd: false, hist: [], follow: 0, reach: 0 }, plan = { hyzer: 0, nose: 0, type: 'back', i: 0 };
let fl = null, spots = [], keys = new Set(), hit = [0, 0, 0, -99], look = null, setT = 0, fade = 1, aim = null, shot = null; // aim: the line before the first click. shot: the gauges after it
let pull = null, grip = null, stay = null, held = null, shake = 0, advice = false, tip = null, glance = null, told = null, nudged = 0; const blown = [0, 0]; // blown: how far the wind has carried a loose leaf since the page opened. told: the throw the caddie last suggested. advice: the caddie's word has not been taken yet, 'disc' when you turn your head yourself. nudged: how far a finger has gone meanwhile. tip: what the caddie has worked out so far. glance: where the head is turning. pull: the disc drawn back, grip: the finger or mouse that does it. stay: the camera of a throw that has ended. held: the round set aside for the daily challenge

const kept = ({ lie, n, done, at, score, shots, combo, paid, fly, won, help }) => ({ lie, n, done, at, score, shots, combo, paid, fly, won, help });
const state = () => { const g = held?.G || G; if (G.daily) S.day.q = G.P[0].done ? null : kept(G.P[0]); return { S, round: { n: held?.n || hole.n, tee: g.tee, cur: g.cur, P: g.P.map(kept) } }; };
function save() { if (!G || away.on) return; const d = state(), r = store.write(d); if (r === 'other') away(); else if (r === 'full' && !save.told) { save.told = true; note('Your progress is not being saved', 'This browser does not let the game keep anything. You can play on, but save your progress to a file in Settings before you leave.', 'Play on'); } return d; }
/** Something the player has to know before going on. */
function note(h, p, b, then) { const e = $('#note'); e.querySelector('h2').textContent = h; e.querySelector('p').textContent = p; const x = e.querySelector('button'); x.textContent = b; x.onclick = () => { e.close(); then?.(); }; e.oncancel = (q) => { if (then) q.preventDefault(); }; pause(); if (!e.open) e.showModal(); }
/** The save as a file, the one copy that clearing the browser cannot take. */
async function keep() {
  save(); const f = new File([pack(state())], `chainsong-${P.dayOf()}.txt`, { type: 'text/plain' }); if (touch && navigator.canShare?.({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
/** Takes a saved file in place of the progress in this browser. How you throw and how it is drawn belong to this device and stay. */
async function bring(f) {
  const d = unpackSave(await f.text()), who = (s) => `level ${P.levelOf(s.players[0].xp).level}, ${P.starCount(s.players[0])} stars`; if (!d) return note('This is not a save of this game', 'Choose the file you saved here. Its name starts with chainsong, or valbyparken if it is older.', 'Go back');
  if (!confirm(`Replace the progress in this browser (${who(S)}) with the file (${who(d.S)})?`)) return; for (const k of ['quality', 'how', 'sens', 'pace', 'mute']) d.S[k] = S[k]; if (store.replace({ S: d.S, round: d.round }) === 'ok') { away.on = true; location.reload(); } else note('The file did not fit', 'This browser does not let the game keep anything.', 'Go back');
}
/** Two open tabs would take turns wiping out what the other has saved. The one left behind stops. */
function away() { if (away.on) return; away.on = true; note('The game is open in another tab', 'That tab has your latest progress, so this one has stopped.', 'Play here instead', () => location.reload()); }
addEventListener('storage', (e) => { if (e.key === KEY && e.newValue !== store.seen && e.newValue !== null) away(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.claude?.hot?.snapshot?.(save);

/** Never a silent black screen: say what went wrong and stop. trouble() is in index.html, where it works even when this file does not. */
function broke(e) { console.error(e); dead = true; window.trouble(e.missing ? `A part of the game did not arrive (${e.message}). Check the connection and try again.` : e.old ? e.message : 'The game cannot draw on this graphics card. ' + String(e.message || e).split('\n').slice(0, 2).join(' ')); }
// Phones take the graphics card away from a page in the background. Load again, but not over and over.
cv.addEventListener('webglcontextlost', () => { if (dead) return; dead = true; if (performance.now() > 15000) { save(); location.reload(); } else broke(new Error('It stopped the picture.')); });
// --- Boot -------------------------------------------------------------------------------------------
(async () => {
  try {
    const step = (p, t) => { if (dead) return; $('#bar').style.height = `${Math.min(1, p) * 34}%`; $('#step').textContent = t; };
    await Promise.all([loadDiscs('data/discs.csv'), document.fonts?.load?.('condensed 800 40px "Bricolage Grotesque"').catch(() => {}), loadBlank()]); if (!S.players.length) S.players = [{ name: 'Player 1', left: false, bag: presetBag() }]; for (const p of S.players) { P.grown(p); p.bag = p.bag.filter((x) => byId.has(x.id)); if (!p.bag.length) p.bag = presetBag(); if (old.first && p.bag.map((x) => x.id).join() === BAGS['All-round'].join()) p.bag = presetBag(); } play(C.holes[old.round?.n - 1]?.n || 1);
    W = new Weather(S.ms, S.wx); W.live = S.live; W.speed = S.speed; W.set(S.wx, true); W.settle(); wind = W.wind(); R = await makeRenderer(cv, S.quality, step); sharp = new Sharp(R.scale, R.least, R.most); step(0.98, 'Building the shaders'); await new Promise((r) => setTimeout(r, 30)); R.warm(); body(); initBag(); menu(); if (old.round) resume(old.round); else fresh(); sync(); light(C.next(hole).n).catch(() => {});
    step(1, 'Ready'); requestAnimationFrame(loop); setTimeout(() => { if (dead) return; $('#load').hidden = true; $('#menu').hidden = false; }, 60);
  } catch (e) { broke(e); }
})();

// --- Round ---------------------------------------------------------------------------------------------
const play = (n) => { C.setHole(n); hole = C.hole; B = hole.basket; }, start = () => ({ lie: hole.tee[G?.tee || S.tee], n: 0, done: false, at: 'tee', shots: [], combo: 0, won: null, fly: null, help: 0 }), blank = () => ({ score: Array(18).fill(null), paid: Array(18).fill(0) }); // paid: experience each hole has brought in this round
function fresh() { G = { tee: S.tee, cur: 0, P: [] }; G.P = S.players.map((p) => ({ p, ...start(), ...blank() })); spots = []; toLie(true); }
function resume(r) { S.tee = r.tee; G = { tee: r.tee, cur: Math.min(r.cur, S.players.length - 1), P: [] }; G.P = S.players.map((p, i) => ({ p, ...start(), ...blank(), ...(r.P[i] || {}) })); owed(); toLie(true); }
/** Books throws that were in the air when the page closed. */
function owed() { for (const q of G.P) if (q.fly) { const f = q.fly; q.fly = null; if (!q.done && book(q, f, hole, G.tee, f.grade, f.touched).end) through(q); const i = nextUp(G.P, left); if (i >= 0) G.cur = i; } }
/** One journey at a time: while a hole loads the menu waits, and more taps do nothing. */
const nav = (f) => async (e) => { if (nav.on) return; nav.on = true; $('#menu').setAttribute('aria-busy', true); try { return await f(e); } finally { nav.on = false; $('#menu').removeAttribute('aria-busy'); } };
/** Everyone to the tee of hole n. Whoever did best on the hole before throws first. at: where a hole begun earlier stood. */
async function goTo(n, at) {
  const my = goTo.last = (goTo.last || 0) + 1; let baked; try { baked = await light(n); } catch { say(`Hole ${n} did not load`, 'Check the connection and try again', 6); return false; } if (my !== goTo.last) return false; settle(); due = false; if (pick === n) pick = 0;
  const was = hole.n; if (n !== was) { play(n); R.hole(baked); fade = 0; } G.tee = G.daily?.tee || S.tee; for (const q of G.P) Object.assign(q, start(), at); const o = G.P.map((q, i) => [q.score[was - 1] ?? 99, i]).sort((a, b) => a[0] - b[0]); G.cur = o[0][1]; owed();
  spots = []; look = null; toLie(true); if (mode === 'play') announce(); sync(); save(); light(C.next(hole).n).catch(() => {}); return true;
}
const played = (n) => G.P.some((q) => q.score[n - 1]);
/** The next hole nobody has played yet, or a new round after the eighteenth. False when it did not load. */
function onwards() { if (G.daily) return S.day.done ? leaveDaily() : goTo(G.daily.holes[S.day.score.length]); for (let h = C.next(hole); h !== hole; h = C.next(h)) if (!played(h.n)) return goTo(h.n); return goTo(C.next(hole).n).then((ok) => { if (ok) { for (const q of G.P) Object.assign(q, blank()); save(); sync(); } return ok; }); }
const cur = () => G.P[G.cur], dist = (p) => Math.hypot(p[0] - B[0], p[1] - B[1]), left = (q) => dist(q.lie);
/** Somebody is in the middle of this hole. */
const busy = () => !!fl || (G.P.some((q) => q.n) && !G.P.every((q) => q.done));
function toLie(face) { shot = aim = pull = grip = stay = null; const q = cur(), a = C.ahead(hole, G.tee, q.lie); let x = q.lie[0] - Math.cos(a) * 0.35, z = q.lie[1] - Math.sin(a) * 0.35; for (const t of C.treesNear(x, z)) { const d = Math.hypot(x - t.x, z - t.z), n = t.tr + 0.35; if (d < n) { x = t.x + (x - t.x) / (d || 1) * n; z = t.z + (z - t.z) / (d || 1) * n; } } me.x = x; me.z = z; me.vx = me.vz = 0; if (face) { me.yaw = a; me.pitch = dist(q.lie) < 11 ? -0.03 : 0.03; } pickDisc(); glance = null; ask(!!face); }
const newBag = () => { plan.i = 0; pickDisc(); ask(atLie()); sync(); save(); }; // the bag has changed: what the caddie said was about the old one
function pickDisc() { // start with a disc that suits the distance; any other is one key away
  const q = cur(), d = dist(q.lie), bag = q.p.bag; if (!help()) { plan.i = Math.min(plan.i, bag.length - 1); plan.type = d < 11 ? 'putt' : 'back'; plan.hyzer = plan.nose = 0; return tell(); } const want = d < 14 ? 2.5 : d < 32 ? 3.5 : d < 55 ? 5 : d < 72 ? 6.5 : d < 80 ? 8 : d < 88 ? 9 : 13; plan.i = bag.reduce((b, x, i) => (Math.abs(byId.get(x.id).speed - want) + Math.abs(byId.get(x.id).turn + byId.get(x.id).fade - 1) * 0.3 < Math.abs(byId.get(bag[b].id).speed - want) + Math.abs(byId.get(bag[b].id).turn + byId.get(bag[b].id).fade - 1) * 0.3 ? i : b), 0); plan.type = d < 11 ? 'putt' : plan.type === 'putt' ? 'back' : plan.type; plan.hyzer = 0; plan.nose = 0; tell(); }
const atLie = () => Math.hypot(me.x - cur().lie[0], me.z - cur().lie[1]) < 1.15 && !cur().done && !fl;
function say(h, p = '', t = 3) { $('#msg h2').textContent = h; $('#msg p').textContent = p; $('#msg').style.opacity = 1; msgT = t; }
const put = (e, tag, t) => { const x = document.createElement(tag); x.textContent = t; e.append(x); return x; }, much = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function tell() { const x = cur().p.bag[plan.i]; if (!x) return; $('#set').textContent = tilts(); setT = 3.5; }
/** How the disc is tilted, in words. Nothing when it is flat. */
const tilts = () => { const h = Math.round(plan.hyzer); return [h && `${Math.abs(h)}° ${h > 0 ? 'hyzer' : 'anhyzer'}`, plan.nose && `nose ${Math.abs(plan.nose)}° ${plan.nose > 0 ? 'up' : 'down'}`].filter(Boolean).join(', '); };

/** Everybody plays the daily challenge with the same skills, and with discs as good as new. */
const inGame = (x) => inHand(G.daily ? { ...x, w: 0 } : x), gale = () => [Math.cos(W.dir) * W.now.wind, Math.sin(W.dir) * W.now.wind];
const skill = () => (G.daily ? P.HOUSE : cur().p.skill), help = () => (G.daily ? 2 : S.help), weather = () => ({ wet: Math.min(1, W.wet * 0.8 + W.puddle * 0.4), snow: W.snowD }), gripLoss = () => P.slippery(skill().grip, W.wet * (W.now.rain > 0.05 ? 1 : 0.4));
/** What the flight model needs for a throw from where you stand. */
function setup(pl) { const q = cur(), o = params({ arm: P.armOf(skill().power), left: q.p.left, wet: gripLoss() }, pl, [me.x + Math.cos(me.yaw) * 0.45, me.z + Math.sin(me.yaw) * 0.45]); o.y = me.y + THROW[pl.type].y; return { ...o, hole, rho: airDensity(W.temp), time: G.daily ? hole.n * 20 + q.n : clock, wx: weather() }; }
/** up: the height a click throw was aimed at, in degrees. A flick leaves it out and takes it at release. grade: how clean the release was, and the cleaner, the less luck. */
function launch(power, off, tiltErr, noseErr, wob, up, grade = '') {
  const q = cur(), x = q.p.bag[plan.i], d = byId.get(x.id), night = env?.night > 0.4, seed = G.daily ? G.daily.n * 1000 + hole.n * 20 + q.n : (Math.random() * 1e6) | 0, R = G.daily ? C.rng(seed) : Math.random;
  const disc = inGame(x), slick = gripLoss() * disc.slick, sure = { Perfect: 0.25, Great: 0.6 }[grade] ?? 1, g = () => (R() + R() - 1) * sure; const pl = { type: plan.type, disc, yaw: me.yaw + off + g() * (0.006 + 0.022 * slick), hyzer: plan.hyzer + tiltErr + g() * (0.8 + 3.2 * slick), launch: up ?? lift(), nose: plan.nose + noseErr + g() * (0.3 + 0.9 * slick), power };
  const o = { ...setup(pl), wind, seed, wobble: wob }; q.fly = outcome(o, grade); q.help = Math.max(q.help || 0, help()); if (!G.daily) x.w = worn(x, q.fly.knocks);
  if (G.P.length === 1 && !G.daily) { const r = ruling(q.fly, hole, G.tee), through = q.fly.holed || (r.kind === 'ok' && dist(r.lie) < TAP), h = through ? C.next(hole) : hole; think(h, through ? h.tee[G.tee] : r.lie); }
  fl = { th: new Throw(o), acc: 0, d, x, who: G.cur, t: 0, rest: 0, glow: night || lightOn, tilt: up === undefined ? off : null, trail: [], v0: o.speed, grade, touched: false, ts: 1, fate: S.follow ? foresee(o) : null }; arm.follow = 1; look = { on: true }; A.sound('throw', o.speed); $('#set').textContent = ''; msgT = 0; $('#msg').style.opacity = 0;
  q.combo = grade === 'Perfect' ? q.combo + 1 : 0; if (grade) pop(grade === 'Perfect' && q.combo > 1 ? `Perfect × ${q.combo}` : grade, grade.replace(' ', '')); if (grade === 'Perfect') { A.sound('perfect', q.combo); buzz(22); } else if (grade === 'Great') A.sound('great'); save();
}
/** One big word for a moment. */
function pop(t, cls = '') { const e = $('#pop'); e.className = ''; e.textContent = t; void e.offsetWidth; e.className = `go ${cls}`; }
/** Height comes from where you look: level eyes send the disc a little up, as an arm does. */
const lift = () => me.pitch / RAD + (plan.type === 'putt' ? 7 : 6.5);
/** What a click throw from here needs, whoever asks: the line before it or the gauges. */
function clickThrow() { const q = cur(), x = q.p.bag[plan.i], disc = inGame(x), calm = help() === 2 ? makeWind(W.now.wind, W.dir, 0) : makeWind(0, 0, 0); return { type: plan.type, left: q.p.left, tee: G.tee, reach: Math.min(90, dist(q.lie)), lift: lift(), hyzer: plan.hyzer, make: (v, e) => ({ ...setup({ type: plan.type, disc, yaw: me.yaw + e.late * RAD, hyzer: v.hyzer, launch: v.lift, nose: plan.nose + e.nose, power: v.power }), wind: calm, wobble: e.wobble }) }; }
/** Looking is aiming: until the first click the line follows your eyes. */
function lookAhead() {
  if (mode !== 'play' || S.how === 'flick' || shot || pull?.on || !atLie() || !cur().p.bag[plan.i]) { aim = null; return; } if (advice) { if (!tip?.run || (tip.best && clock > tip.by)) heed(false); else if (advice === true) return; } const o = clickThrow(), key = [me.x.toFixed(2), me.z.toFixed(2), me.yaw, me.pitch, plan.i, plan.type, plan.hyzer, plan.nose, G.cur, W.now.wind.toFixed(1), W.dir.toFixed(1)].join();
  if (aim?.type !== plan.type) { aim = new Aim(plan.type, G.tee); aim.type = plan.type; }
  const asTold = told && told.i === plan.i && told.type === plan.type && (glance || Math.hypot(Math.sin((me.yaw - told.yaw) / 2) * 2, me.pitch - told.pitch) < 0.005) && Math.hypot(gale()[0] - told.wind[0], gale()[1] - told.wind[1]) < 1; aim.move(o.make, o, key, asTold && told.power); if (help()) cur().help = Math.max(cur().help || 0, help()); aim.note = [tilts(), `${Math.abs(Math.round(o.lift))}° ${o.lift < -0.5 ? 'down' : 'up'}`].filter(Boolean).join(', ');
}
/** With full help the caddie works out the throw from here: disc, grip, shape and direction. It starts while the last disc is still flying, so the answer is mostly there when you are. */
function think(h, lie) {
  const p = cur().p, arm = P.armOf(skill().power), wet = gripLoss(), key = [h.n, G.cur, G.tee, !!G.daily, !!p.left, arm.toFixed(1), wet.toFixed(1), ...lie.map((v) => v.toFixed(1)), W.now.wind.toFixed(0), W.dir.toFixed(1), p.bag.map((x) => [x.id, x.p, x.g, G.daily ? 0 : x.w.toFixed(1)]).join()].join(); if (help() < 2 || S.how === 'flick' || !p.bag.length) { tip = null; return false; }
  if (tip?.key !== key) tip = { key, best: null, by: clock + 4, run: caddie({ who: { arm, left: p.left, wet }, bag: p.bag.map(inGame), lie: [...lie], hole: h, tee: G.tee, wind: makeWind(W.now.wind, W.dir, 0), rho: airDensity(W.temp), wx: weather() }) }; return true;
}
/** A few milliseconds of thinking in every picture. */
function ponder(ms) { const t = performance.now(); while (tip?.run && performance.now() - t < ms) { const r = tip.run.next(); tip.best = r.value || tip.best; if (r.done) tip.run = null; } }
/** Waits for the caddie's word on the throw from here. */
function ask(on = true) { nudged = 0; advice = on && think(hole, cur().lie); }
/** What you choose yourself stays. */
const mine = () => { advice = false; glance = null; };
/** Takes the caddie's word, as far as it has got: the disc comes to hand, tilted for the shape, and the head turns there. now: without the turn. */
function heed(now = true) {
  if (!advice) { if (now && glance) { me.yaw = glance.yaw; me.pitch = glance.pitch; glance = null; } return; } const all = advice === true, b = tip?.best; advice = false; if (b) tip.run = null; if (!b || !cur().p.bag[b.i]) return; plan.i = b.i; plan.type = b.type; plan.hyzer = Math.abs(b.hyzer) < 1 ? 0 : b.hyzer; tell(); if (!all) return; glance = { yaw: b.yaw, pitch: (b.lift - (b.type === 'putt' ? 7 : 6.5)) * RAD }; told = { ...glance, i: b.i, type: b.type, power: b.power, wind: gale() }; if (now) heed();
}
/** Takes the disc in hand. The first bit of a pull is not a throw yet. */
function grab(id, x = 0, y = 0) {
  if (!atLie() || !cur().p.bag[plan.i]) return false; heed(); if (!aim) lookAhead(); msgT = 0; $('#msg').style.opacity = 0; const o = clickThrow();
  pull = new Pull({ ...o, power: aim?.power ?? 0.7, skill: skill()[plan.type === 'putt' ? 'putting' : 'accuracy'], slip: Math.min(1, gripLoss() * inGame(cur().p.bag[plan.i]).slick), pace: G.daily ? 1 : S.pace }); grip = { id, x, y, r: puck(innerWidth, innerHeight).r, dx: 0, dy: 0 }; return true;
}
function haul(dx, dy) { const was = pull.v.power; pull.drag(dx / grip.r, dy / grip.r); if ((was > 1) !== (pull.v.power > 1)) buzz(10); }
function letLoose() { const r = pull.release(); pull = grip = null; if (!r) return; S.pulls++; plan.hyzer = r.v.hyzer; launch(r.v.power, r.slip.late * RAD, 0, r.slip.nose, r.slip.wobble, r.v.lift, r.grade); }
/** One click of a click throw: takes direction and height from where you look, stops the gauge that runs, and throws after the last. */
function press() {
  if (!shot) { if (!atLie() || !cur().p.bag[plan.i]) return; msgT = 0; $('#msg').style.opacity = 0; heed(); if (!aim) lookAhead(); shot = new Shot({ ...clickThrow(), power: aim.power, pace: G.daily ? 1 : S.pace }); aim = null; A.sound('tick'); return; }
  const done = shot.click(); A.sound('tick'); if (!done) return; const { v, slip: e, good } = shot, n = good.hyzer + good.power; shot = null; plan.hyzer = v.hyzer; launch(v.power, e.late * RAD, 0, e.nose, e.wobble, v.lift, v.power > 1 && !good.power ? 'Too hard' : n === 2 ? 'Perfect' : n ? 'Great' : '');
}
function stepBack() { if (pull) pull = grip = null; if (shot && !shot.back()) { shot = null; tell(); } }
function landed() {
  const th = fl.th, q = cur(), my = G.cur; q.fly = null; const r = book(q, th, hole, G.tee, fl.grade, fl.touched), holed = r.end === 'holed', m = r.left.toFixed(0), close = fl.fate && !holed && r.left < 15;
  const nice = `${r.far.toFixed(0)} m, ${(fl.v0 * 3.6).toFixed(0)} km/h` + (fl.tilt === null ? '' : `, ${Math.abs(fl.tilt / RAD) < 1 ? 'on line' : `${Math.abs(fl.tilt / RAD).toFixed(0)}° ${fl.tilt > 0 ? 'right' : 'left'}`}`);
  if (!holed) spots = spots.filter((s) => s.who !== my); spots.push({ who: my, s: Float64Array.from(th.s), ang: th.spinAngle, d: fl.d, x: fl.x, glow: fl.glow, holed });
  if (r.end) { through(q); if (r.end === 'limit') say('Picked up', 'Twelve throws is the limit', 3); else cheer(q); if (r.end === 'tapped') { A.sound('tap', 3, hole.n); say('Tapped in', `From ${r.left.toFixed(1)} m`, 2); } }
  else say(close ? 'So close' : r.kind === 'ok' ? `${m} m left` : r.kind === 'water' ? 'In the water' : r.kind === 'mando' ? 'Wrong side of the mando' : 'Out of bounds', r.kind === 'ok' ? (close ? `${m} m left` : nice) : `One penalty throw. ${r.dz ? 'Play from the drop zone.' : r.redTee ? 'Play from the red tee.' : 'Play from where it left the course.'}`, 3);
  stay = fl.chase && { chase: fl.chase, th }; fl = null; look = null; const i = nextUp(G.P, left);
  if (i !== my) { if (i >= 0) G.cur = i; due = true; const n = landed.n = (landed.n || 0) + 1; setTimeout(() => { if (due && n === landed.n && mode === 'play') goOn(); }, i >= 0 ? 1600 : r.end === 'limit' ? 1200 : 1700); } else if (S.walk) { stay = null; pickDisc(); ask(); } else { fade = 0; toLie(true); }
  save();
}
/** Ends a flight at once. */
function settle() { if (!fl) return; while (fl.th.step()); events(); landed(); }
/** What comes next on this hole: somebody's throw, or the result when everybody is through. */
function goOn() { due = false; const i = nextUp(G.P, left); if (i < 0) return result(); G.cur = i; fade = 0; toLie(true); if (G.P.length > 1) say(`${cur().p.name}'s throw`, `${dist(cur().lie).toFixed(0)} m to the basket`, 2.6); }
/** A player is through with the hole. */
function through(q) { if (P.finish(q, hole, G.tee, G.daily && S.day)) S.streak = P.dayDone(S.streak, S.day.day); if (!through.asked) { through.asked = true; navigator.storage?.persist?.().catch(() => {}); } }
function cheer(q) { const k = q.n - hole.par[G.tee]; pop(q.won.name, 'end'); if (k < 0) { A.sound('crowd', k < -1 ? 16 : 9); confetti(k < -1 ? 130 : 60); buzz([30, 40, 30, 40, 80]); } }
// --- The daily challenge ------------------------------------------------------------------------------
async function playDaily() {
  if (G.daily) return enter(); settle(); const d = P.dailyOf(P.dayOf()); if (S.day?.day !== d.day) S.day = { day: d.day, holes: d.holes, score: [], marks: [], q: null, done: false }; const { q, done, score } = S.day, n = d.holes[Math.min(score.length, 2)];
  try { await light(n); } catch { return say(`Hole ${n} did not load`, 'Check the connection and try again', 6); }
  held = { G, W, n: hole.n }; W = new Weather(d.ms, d.kind); W.windSet = d.wind; W.dir = d.dir; W.set(d.kind, true); W.settle(); W.still = W.jump = true; G = { tee: d.tee, cur: 0, daily: d, P: [{ p: S.players[0], ...blank() }] };
  await goTo(n, done ? { done: true } : q); enter();
}
/** Back to the round that waited. False when its hole did not load. */
async function leaveDaily() {
  if (!held) return true; settle(); let baked; try { baked = await light(held.n); } catch { say(`Hole ${held.n} did not load`, 'Check the connection and try again', 6); return false; }
  save(); const h = held; held = null; W = h.W; W.jump = true; G = h.G; spots = []; fl = stay = null; due = false; play(h.n); R.hole(baked); fade = 0; toLie(true); if (mode === 'play') pause(); tab('play'); save(); sync(); return true;
}
/** Hands a text to whatever the device shares with, or puts it on the clipboard. */
async function share(t, b) { try { if (touch && navigator.share) return await navigator.share({ text: t }); await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch (e) { if (e.name !== 'AbortError') prompt('Copy your result', t); } }

// --- Input ------------------------------------------------------------------------------------------------
const locked = () => document.pointerLockElement === cv; let drag = null;
const HOW = { pull: ['Hold the left button, pull back, let go in the gold', 'Drag to look around. Hold the disc, pull down, let go in the gold'], click: ['Look where it should go and click. Then stop two gauges', 'Look where it should go and tap Throw. Then stop two gauges'], flick: ['Hold the left button, pull back, flick forward', 'Pull the orange button down, then flick it up'] };
function announce() { say(`Hole ${hole.n}`, G.P.length > 1 ? `${cur().p.name} throws first` : S.pulls < 3 && !starsNow().some(Boolean) ? HOW[S.how][touch ? 1 : 0] : `Third star: ${P.goalsOf(hole.n)[2].toLowerCase()}`, 5); }
const starsNow = () => (G?.daily ? G.P[0].p : S.players[0]).stars[hole.n] || [false, false, false];
function enter() { mode = 'play'; $('#menu').hidden = true; A.initAudio(); A.mute(S.mute); $('#tch').hidden = false; if (!touch) try { const p = cv.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => { const no = () => say('Drag with the right button to look', 'The browser would not hand over the mouse', 5); try { cv.requestPointerLock?.()?.catch?.(no); } catch { no(); } }); } catch { /* dragging still turns the head */ } tell(); pick = 0; if (atLie()) { const was = tip?.key; if (think(hole, cur().lie) && tip.key !== was) ask(); } if (!fl && (due || cur().done)) goOn(); else if (cur().n === 0) announce(); sync(); }
function pause() { if (mode !== 'play') return; mode = 'menu'; msgT = 0; $('#msg').style.opacity = 0; keys.clear(); arm.on = false; shot = pull = grip = null; $('#menu').hidden = false; $('#tch').hidden = true; tab('pause'); document.exitPointerLock?.(); save(); sync(); }
document.addEventListener('pointerlockchange', () => { if (!locked() && mode === 'play' && !touch && !document.querySelector('dialog[open]')) pause(); });
const turn = (dx, dy) => { if (shot || pull) return; if (advice === true || glance) { nudged += Math.abs(dx) + Math.abs(dy); if (nudged < 14) return; glance = null; advice &&= 'disc'; } const k = 0.0021; me.yaw += dx * k; me.pitch = M.clamp(me.pitch - dy * k, -1.45, 1.35); if (look) look.on = false; };
function windup() { if (!atLie() || arm.on) return; heed(); Object.assign(arm, { on: true, pull: 0, back: 0, dx: 0, peak: 0, fwd: false, hist: [], t0: performance.now(), side: [0, 0] }); }
function stroke(dx, dy, t) { // dy > 0 pulls back, dy < 0 is the throw
  const k = S.sens / 260; if (!arm.fwd) { arm.pull = M.clamp(arm.pull + dy * k, 0, 1); arm.back = Math.max(arm.back, arm.pull); if (dy < 0 && arm.back > 0.18 && arm.back - arm.pull > 0.04) { arm.fwd = true; arm.go = arm.back; arm.dx = 0; arm.dist = 0; arm.side = [0, 0]; } }
  if (arm.fwd) { arm.hist.push([t, dy, dx]); arm.pull -= 0; if (arm.dist !== undefined) { arm.dist += -dy; arm.dx += dx; arm.side[arm.dist * k < arm.go * 0.5 ? 0 : 1] += dx; } while (arm.hist.length > 2 && t - arm.hist[0][0] > 45) arm.hist.shift(); const w = Math.max(12, t - arm.hist[0][0]), v = -arm.hist.reduce((s, h) => s + h[1], 0) / w * S.sens; arm.peak = Math.max(arm.peak, v); arm.pull = Math.max(0, arm.go - arm.dist * k); if (arm.dist * k >= arm.go * 0.92) letGo(); }
}
function letGo() { const speed = arm.peak, reach = M.clamp((arm.back - 0.1) / 0.75, 0, 1), putt = plan.type === 'putt'; const p = M.clamp((1 - Math.exp(-Math.pow(speed / (putt ? 2.3 : 2.0), 1.25))) * 1.08, 0.12, 1.02) * (0.62 + 0.38 * reach), a = Math.atan2(arm.dx, Math.max(30, arm.dist)), curve = (arm.side[1] - arm.side[0]) / Math.max(60, arm.dist); arm.on = false; launch(p, M.clamp(a * 0.42, -0.4, 0.4), M.clamp(-a / RAD * 0.35 * (THROW[plan.type].spin) * (cur().p.left ? -1 : 1), -16, 16), M.clamp(Math.abs(curve) * 5 + (p > 0.97 ? 1.2 : 0), 0, 5), Math.min(0.5, Math.abs(curve) * 0.8), undefined, p > 0.99 ? 'Too hard' : Math.abs(a * 0.42) < 0.018 && Math.abs(curve) < 0.12 ? 'Perfect' : Math.abs(a * 0.42) < 0.055 ? 'Great' : ''); }
cv.addEventListener('mousedown', (e) => { if (mode !== 'play' || touch) return; if (e.button === 0) { if (!locked()) { drag = 'arm'; try { cv.requestPointerLock?.()?.catch?.(() => {}); } catch { /* fine */ } } if (fl) fl.quick = true; else if (S.how === 'click') press(); else if (S.how === 'pull') grab('mouse'); else windup(); } else if (e.button === 2) shot || pull ? stepBack() : drag = 'look'; });
addEventListener('mouseup', () => { drag = null; if (grip?.id === 'mouse') return letLoose(); if (arm.on && !arm.fwd) { arm.on = false; } else if (arm.on) letGo(); }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (mode !== 'play' || touch) return; const dx = e.movementX || 0, dy = e.movementY || 0; if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return; if (grip) haul(grip.dx += dx * S.sens, grip.dy += dy * S.sens); else if (arm.on && !arm.key) for (const c of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) { if (arm.on) stroke(c.movementX ?? dx, c.movementY ?? dy, c.timeStamp || e.timeStamp); } else if (locked() || drag) turn(dx, dy); });
const tilt = (h, n) => { if (!cur() || fl || shot || pull) return; mine(); plan.hyzer = M.clamp(plan.hyzer + h, -50, 50); plan.nose = M.clamp(plan.nose + n, -8, 10); tell(); };
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (mode !== 'play') return; const s = Math.sign(e.deltaY || e.deltaX); e.shiftKey ? tilt(0, -s * 0.5) : tilt(s * -2, 0); }, { passive: false });
const nextDisc = (d) => { const n = cur().p.bag.length; if (n && !fl && !shot && !pull) { mine(); plan.i = (plan.i + d + n) % n; tell(); } }, nextGrip = () => { if (fl || shot || pull) return; mine(); plan.type = { back: 'fore', fore: 'putt', putt: 'back' }[plan.type]; tell(); };
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,select,dialog') || mode !== 'play') return; const k = e.key.toLowerCase(); if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); keys.add(e.code); if (e.repeat) return;
  if (k === 'tab') nextDisc(e.shiftKey ? -1 : 1); else if (/^[1-9]$/.test(k) && cur().p.bag[+k - 1] && !fl && !shot && !pull) { mine(); plan.i = +k - 1; tell(); } else if (k === 'r') nextGrip(); else if (k === 'f') skip(); else if (k === 'c') { S.follow = !S.follow; if (fl) fl.chase = null; } else if (k === 't') card(); else if (k === 'l') lightOn = !(lightOn ?? env.night > 0.4); else if (k === 'escape') pause(); else if (k === 'm') S.map = !S.map; else if (k === 'backspace') stepBack(); else if (k === ' ') { if (S.how === 'click') return press(); windup(); if (arm.on) arm.key = true; }
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.key === ' ' && arm.on && arm.key) { const p = arm.keyP; arm.on = arm.key = false; launch(p, (Math.random() + Math.random() - 1) * 0.035, 0, 0.3, 0); } }); addEventListener('blur', () => keys.clear());
function skip() { if (nav.on) return; if (fl) return settle(); if (due || cur().done) return goOn(); fade = 0; toLie(true); }
// Touch: hold the disc to throw, drag anywhere else to look. With walking on, the left side walks.
const pts = new Map(); cv.addEventListener('pointerdown', (e) => {
  if (!touch || mode !== 'play') return; if (fl) { fl.quick = true; return; } const c = puck(innerWidth, innerHeight); if (S.how === 'pull' && !grip && Math.hypot(e.clientX - c.x, e.clientY - c.y) < 84 && grab(e.pointerId, e.clientX, e.clientY)) return cv.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, walk: S.walk && e.clientX < innerWidth * 0.4 });
});
cv.addEventListener('pointermove', (e) => { if (grip?.id === e.pointerId) return haul(e.clientX - grip.x, e.clientY - grip.y); const p = pts.get(e.pointerId); if (!p) return; if (!p.walk) turn((e.clientX - p.x) * 1.5, (e.clientY - p.y) * 1.5); p.x = e.clientX; p.y = e.clientY; });
cv.addEventListener('pointerup', (e) => { if (grip?.id === e.pointerId) letLoose(); pts.delete(e.pointerId); }); cv.addEventListener('pointercancel', (e) => { if (grip?.id === e.pointerId) pull = grip = null; pts.delete(e.pointerId); });
{ const b = $('#tThrow'); let p = null; b.addEventListener('pointerdown', (e) => { if (S.how === 'click') return press(); b.setPointerCapture(e.pointerId); p = [e.clientX, e.clientY]; windup(); }); b.addEventListener('pointermove', (e) => { if (!p || !arm.on) return; stroke((e.clientX - p[0]) * 1.8, (e.clientY - p[1]) * 1.8, e.timeStamp); p = [e.clientX, e.clientY]; }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { p = null; if (arm.on) arm.fwd ? letGo() : (arm.on = false); }); $('#tMenu').onclick = pause; $('#tGo').onclick = skip; $('#tDisc').onclick = () => (shot ? stepBack() : tray()); $('#tGrip').onclick = nextGrip; $('#tTilt').oninput = (e) => { plan.hyzer = -e.target.value; tell(); }; }

// --- Loop ----------------------------------------------------------------------------------------------------
let fps = 16; const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
/** The least time between two pictures in ms. Nothing in a throw needs more than 90 a second, a menu less, and what a menu covers hardly any: that spares the battery. */
const least = (playing) => (playing ? 10 : touch && mode === 'menu' && !['play', 'pause'].includes($('#menu').dataset.tab) ? 120 : 30);
function loop(now) {
  if (dead) return; if (!window.holdFrames) requestAnimationFrame(loop); const playing = mode === 'play' && !document.querySelector('dialog[open]'); if (!window.holdFrames && now - last < least(playing)) return; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); const raw = now - last; last = now; if (document.hidden) return; clock += dt; if (playing && raw < 200) fps += (raw - fps) * 0.05; if (playing && clock > 3) R.scale = sharp.frame(raw);
  W.update(dt); wind = W.wind(); env = W.frame(R.sky.sunlight, clock); if (mode === 'play') walk(dt); else if (!G) return; if (fl) flight(dt); if (shot) shot.move(dt); if (pull) pull.move(dt); ponder(fl ? 3 : 5); lookAhead(); if (glance) { const k = 1 - Math.exp(-dt * 9), d = Math.atan2(Math.sin(glance.yaw - me.yaw), Math.cos(glance.yaw - me.yaw)), e = glance.pitch - me.pitch; me.yaw += d * k; me.pitch += e * k; if (Math.abs(d) + Math.abs(e) < 0.002) glance = null; } fade = Math.min(1, fade + dt * 2.4);
  const w3 = [0, 0, 0]; wind(me.x, me.y + 1.6, me.z, clock, w3); blown[0] += w3[0] * dt; blown[1] += w3[2] * dt; env.blown = blown; A.ambience(Math.hypot(w3[0], w3[2]) * 1.5, fl && fl.th.mode === 'air' ? Math.max(0, fl.th.speed * (S.follow ? 0.8 * fl.ts : 1 - Math.min(1, Math.hypot(fl.th.s[0] - me.x, fl.th.s[2] - me.z) / 40))) : 0); A.rainSound(W.now.rain); A.setBirds(env.night > 0.5 || W.now.rain > 0.3 || env.doy < 60 || env.doy > 300 ? 0.08 : 1);
  if (msgT > 0 && (msgT -= dt) <= 0) $('#msg').style.opacity = 0; if (setT > 0) setT -= dt; const st = mode === 'play' && atLie(); $('#set').style.opacity = shot || pull?.on || (aim?.line && help()) ? 0 : st && setT > 0 ? 1 : st && !arm.on ? 0.55 : 0; $('#dot').style.opacity = st && !arm.on && !shot && !pull?.on ? 1 : 0; panel(st);
  try { draw(dt); } catch (e) { broke(e); }
}
/** The words and buttons around the picture. */
function panel(st) {
  const q = cur(), on = mode === 'play' && !$('#res').open, e = $('#lie'), x = q?.p.bag[plan.i], held = !!pull?.on; e.textContent = ''; $('#air').hidden = $('#tch').hidden = !on; document.body.style.setProperty('--py', `${puck(innerWidth, innerHeight).y}px`); $('#pow').hidden = !held; if (!on || !q) return;
  if (fl) { const s = fl.th.s; put(e, 'b', `${Math.hypot(s[0] - fl.th.start[0], s[2] - fl.th.start[1]).toFixed(0)} m`); put(e, 'span', `${(fl.th.speed * 3.6).toFixed(0)} km/h`); } else if (!q.done) { put(e, 'b', `${dist(q.lie).toFixed(0)} m`); put(e, 'span', st ? [`${G.daily ? 'Daily, hole' : 'Hole'} ${hole.n}, par ${hole.par[G.tee]}`, q.n && `throw ${q.n + 1}`, G.P.length > 1 && q.p.name].filter(Boolean).join(', ') : `Your disc is ${Math.hypot(me.x - q.lie[0], me.z - q.lie[1]).toFixed(0)} m away`); }
  $('#air svg').style.transform = `rotate(${(W.dir - me.yaw) / RAD}deg)`; $('#air b').textContent = W.now.wind.toFixed(0); $('#hint').hidden = !(st && touch && S.how === 'pull' && S.pulls < 2 && !pull);
  if (held) { const p = pull.v.power, h = Math.round(pull.v.hyzer); $('#pow').classList.toggle('hard', p > 1); document.body.classList.toggle('lefty', !!q.p.left); $('#pow b').textContent = `${Math.round(p * 100)}%`; $('#pow span').textContent = p > 1 ? 'Too hard' : h ? `${Math.abs(h)}° ${h > 0 ? 'hyzer' : 'anhyzer'}` : S.pulls < 8 ? 'Let go in the gold' : 'Flat'; }
  const c = S.how === 'click', d = $('#tDisc'); d.hidden = $('#tGrip').hidden = !st || held; $('#tGrip').textContent = THROW[plan.type].name; if (x) { d.lastChild.textContent = shot && touch ? 'Back' : byId.get(x.id).name; paintDisc(d.firstChild, byId.get(x.id), x.color, 'top', 36); }
  $('#tMenu').hidden = held; $('#tThrow').hidden = S.how === 'pull' || !st; $('#tThrow').textContent = !c ? 'Pull, flick' : shot ? 'Stop' : 'Throw'; $('#tTilt').hidden = S.how !== 'flick' || !st; $('#tGo').hidden = !!fl || !!stay || st; $('#tGo').textContent = q.done ? 'Go on' : 'To the disc';
}
function walk(dt) {
  let f = 0, r = 0; if (!arm.on && !shot && !pull) { if (keys.has('KeyW') || keys.has('ArrowUp')) f++; if (keys.has('KeyS') || keys.has('ArrowDown')) f--; if (keys.has('KeyD') || keys.has('ArrowRight')) r++; if (keys.has('KeyA') || keys.has('ArrowLeft')) r--; } if (keys.has('KeyQ')) tilt(40 * dt, 0); if (keys.has('KeyE')) tilt(-40 * dt, 0); if (keys.has('KeyZ')) tilt(0, 5 * dt); if (keys.has('KeyX')) tilt(0, -5 * dt);
  if (!shot && !pull) for (const p of pts.values()) if (p.walk) { r += M.clamp((p.x - p.x0) / 50, -1, 1); f += M.clamp((p.y0 - p.y) / 50, -1, 1); }
  const l = Math.hypot(f, r) || 1, v = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.6 : 1.75) * Math.min(1, l) * (1 - 2.2 * W.snowD), c = Math.cos(me.yaw), s = Math.sin(me.yaw), tx = (c * f - s * r) / l * v, tz = (s * f + c * r) / l * v, k = 1 - Math.exp(-dt * 9); me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k; let x = me.x + me.vx * dt, z = me.z + me.vz * dt;
  for (const t of C.treesNear(x, z)) { if (t.kind === 'bush' && t.k !== 8) { const d = Math.hypot(x - t.x, z - t.z); if (d < 0.45) { x = t.x + (x - t.x) / (d || 1) * 0.45; z = t.z + (z - t.z) / (d || 1) * 0.45; } continue; } const d = Math.hypot(x - t.x, z - t.z), n = t.tr * 1.25 + 0.2; if (d < n) { x = t.x + (x - t.x) / (d || 1) * n; z = t.z + (z - t.z) / (d || 1) * n; } } const bd = Math.hypot(x - B[0], z - B[1]); if (bd < 0.52) { x = B[0] + (x - B[0]) / (bd || 1) * 0.52; z = B[1] + (z - B[1]) / (bd || 1) * 0.52; } if (C.shore(x, z) < 0.3) { x = me.x; z = me.z; }
  me.x = M.clamp(x, C.GRID.x0 + 4, C.GRID.x0 + C.GRID.w - 5); me.z = M.clamp(z, C.GRID.z0 + 4, C.GRID.z0 + C.GRID.h - 5); const sp = Math.hypot(me.vx, me.vz), a = me.step; me.step += sp * dt / 0.72 * Math.PI; if (Math.floor(a / Math.PI) !== Math.floor(me.step / Math.PI) && sp > 0.4) A.footstep(C.surface(me.x, me.z), W.wet, W.snowD); if (sp < 0.25) me.step += (Math.round(me.step / Math.PI) * Math.PI - me.step) * Math.min(1, dt * 6); if (arm.key) { const t = (performance.now() - arm.t0) / 1000, u = (t * 0.75) % 2; arm.keyP = 0.2 + 0.8 * (u < 1 ? u : 2 - u); arm.pull = arm.keyP; }
}
function events() { const th = fl.th; for (const e of th.events.splice(0)) { const far = S.follow ? 3 : Math.hypot(e.x - me.x, e.z - me.z), v = e.v * (1 / (1 + far * 0.02)); A.sound(e.type, v, hole.n); if (brushed(e)) fl.touched = true; if (e.type === 'trunk') { shake = Math.min(1, e.v / 9); buzz(45); if (fl.chase) fl.chase.free = false; } if (e.type === 'chains') buzz([14, 30, 14, 30, 30]); if (e.type === 'chains') hit = [B[0], B[1], Math.min(1, e.v / 12), clock]; else if (e.type === 'tray' || e.type === 'band') hit = [B[0], B[1], 0.35, clock]; } }
/** Time slows down where it counts, and a tap hurries a flight along. */
function flight(dt) { const th = fl.th, slow = pace(fl.fate, th.t); fl.ts += ((slow < 1 ? slow : fl.quick ? 4 : 1) - fl.ts) * (1 - Math.exp(-dt * 14)); fl.t += dt; fl.acc += dt * fl.ts; while (fl.acc >= DT && th.mode !== 'rest') { fl.prev = Float64Array.from(th.s); th.step(); fl.acc -= DT; } const e = fl.trail.at(-1); if (!e || Math.hypot(th.s[0] - e[0], th.s[1] - e[1], th.s[2] - e[2]) > 0.3) fl.trail.push([th.s[0], th.s[1], th.s[2]]); events(); if (th.mode === 'rest') { fl.rest += dt; if (fl.rest > (S.walk ? 0.9 : 0.55)) return landed(); } if (look?.on && !S.follow) { const e = [th.s[0] - me.x, th.s[1] - me.y - me.eye, th.s[2] - me.z], a = Math.atan2(e[2], e[0]), p = Math.atan2(e[1], Math.hypot(e[0], e[2])); let d = a - me.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const k = 1 - Math.exp(-dt * 5); if (Math.hypot(e[0], e[2]) > 2) { me.yaw += d * k; me.pitch += (M.clamp(p - 0.05, -0.9, 0.8) - me.pitch) * k; } } }

// --- What the body camera sees ---------------------------------------------------------------------------------
let man; function body() { const m = new Mesh(), g = [60, 60, 60]; m.tube([0, 0.82, 0], [0, 1.45, 0], 0.17, 0.2, 12, g, 5, true); m.tube([0, 1.5, 0], [0, 1.78, 0], 0.095, 0.1, 10, g, 5, true); m.tube([-0.1, 0.02, 0], [-0.1, 0.86, 0], 0.07, 0.1, 8, g, 5, true); m.tube([0.1, 0.02, 0], [0.1, 0.86, 0], 0.07, 0.1, 8, g, 5, true); m.tube([-0.22, 1.4, 0], [-0.3, 0.8, -0.05], 0.05, 0.04, 8, g, 5, true); m.tube([0.22, 1.4, 0], [0.3, 1.1, -0.35], 0.05, 0.04, 8, g, 5, true); man = m.build(); }
const rot = (v, ax, a) => { const c = Math.cos(a), s = Math.sin(a), k = M.dot(v, ax) * (1 - c), q = M.cross(ax, v); return [v[0] * c + q[0] * s + ax[0] * k, v[1] * c + q[1] * s + ax[1] * k, v[2] * c + q[2] * s + ax[2] * k]; }, hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
function discItem(s, ang, d, x, glow, gy) { const n = [s[6], s[7], s[8]], ref = Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]; let a = M.norm(M.cross(ref, n)); a = rot(a, n, ang); const b = M.cross(n, a), m = R.disc(d), c = hex(x.color); return { mesh: m.mesh, tex: m.tex, m: M.model(a, n, b, [s[0], s[1], s[2]]), color: c, gy, emis: glow ? c.map((v) => (v * 0.9 + 0.1) * 0.0011) : [0, 0, 0] }; }
function draw(dt) {
  me.y += (C.floorAt(hole, me.x, me.z) + W.snowD * 0.35 - me.y) * Math.min(1, dt * 12); const sp = Math.hypot(me.vx, me.vz), w = Math.min(1, sp / 1.7), bob = Math.abs(Math.sin(me.step)) * 0.034 * w, sway = Math.sin(me.step) * 0.018 * w, br = Math.sin(clock * 1.5) * 0.0022; let yaw = me.yaw + Math.sin(clock * 0.61) * 0.0011 + sway * 0.1, pitch = me.pitch + br * 0.6 - bob * 0.12;
  const fwd = [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)]; let right = [-Math.sin(yaw), 0, Math.cos(yaw)], up = M.cross(right, fwd); const roll = sway * 0.22; right = rot(right, fwd, roll); up = rot(up, fwd, roll); const flat = [Math.cos(yaw), 0, Math.sin(yaw)], fr = [-Math.sin(yaw), 0, Math.cos(yaw)]; let cam = M.add(M.add([me.x, me.y + me.eye - bob + br, me.z], fr, sway), flat, 0.08); const eye = cam;
  const items = [], lamps = [], night = env.night > 0.4, lit = lightOn ?? night, q = cur(), left = q.p.left ? -1 : 1, menu_ = mode === 'menu'; let vw = { fwd, right, up }, wide = 0;
  if (menu_) { const t = clock * 0.05, l = hole.route[G.tee], u = (1 - Math.cos(t * 0.8)) / 2 * Math.min(45, C.along(l, l.at(-1)).L * 0.5), o = C.pointAt(l, u), a = C.ahead(hole, G.tee, o) + Math.sin(t * 1.7) * 0.22; cam = [o[0], C.ground(...o) + 1.7, o[1]]; // a slow walk down the fairway
    const f = M.norm([Math.cos(a), 0.05 + Math.sin(t * 1.3) * 0.03, Math.sin(a)]), r = M.norm(M.cross(f, [0, 1, 0])); vw = { fwd: f, right: r, up: M.cross(r, f) }; }
  // Discs that lie on the course, and the one in the air.
  for (const s of spots) if (!(s.who === G.cur && atLie() && !s.holed)) { const gy = Math.min(s.s[1], C.floorAt(hole, s.s[0], s.s[2])); const v = Float64Array.from(s.s); if (!s.holed) v[1] += Math.max(0, W.snowD - 0.03) * (W.snowD > 0.05 ? 0.4 : 1); items.push(discItem(v, s.ang, s.d, s.x, lit && s.glow !== false, gy)); }
  if (fl) { const s = fl.th.s; items.push({ ...discItem(s, fl.th.spinAngle, fl.d, fl.x, lit, C.ground(s[0], s[2])), held: S.follow ? 1 : 0 }); if (lit) lamps.push({ p: [s[0], s[1] - 0.05, s[2]], r: 5, c: hex(fl.x.color).map((v) => (v + 0.08) * 0.00055) }); }
  if (lit) { lamps.push({ p: [B[0], C.foot(hole) + 1.5, B[1]], r: 15, c: [0.0105, 0.0098, 0.0080] }); if (!fl) { const s = spots.find((x) => x.who === G.cur && !x.holed); if (s && !atLie()) lamps.push({ p: [s.s[0], s.s[1] + 0.05, s.s[2]], r: 4, c: hex(s.x.color).map((v) => (v + 0.08) * 0.00055) }); } lamps.push({ p: M.add(eye, up, 0.06), r: 8, c: [0.0011, 0.00105, 0.00095] }); }
  if (!menu_) {
    // Feet: each one stays planted while the body passes over it.
    const gy = C.floorAt(hole, me.x, me.z), dir = sp > 0.2 ? [me.vx / sp, 0, me.vz / sp] : flat; for (const sd of [-1, 1]) { const ph = me.step + (sd > 0 ? Math.PI : 0), str = Math.sin(ph) * 0.24 * w, lift = Math.max(0, Math.cos(ph)) * 0.075 * w, stance = arm.on || arm.follow > 0 ? 0 : 0, p = M.add(M.add([me.x, 0, me.z], fr, sd * 0.105), flat, 0.02 + stance), o = [p[0] + dir[0] * str, 0, p[2] + dir[2] * str]; o[1] = C.floorAt(hole, o[0], o[2]) + lift + W.snowD * 0.3 + 0.004; const a = yaw + sd * 0.12, fx = [Math.cos(a), 0, Math.sin(a)], rx = [-Math.sin(a), 0, Math.cos(a)], tp = -lift * 2.2, z = rot(fx.map((v) => -v), rx, tp); items.push({ ghost: !!(fl?.chase || stay?.chase), mesh: R.shoe, m: M.model(rx, M.cross(z, rx), z, o), gy, shadow: false }); }
    items.push({ mesh: man, m: M.model(fr, [0, 1, 0], flat.map((v) => -v), [me.x - flat[0] * 0.1, gy, me.z - flat[2] * 0.1]), ghost: true });
    // The hand: at rest by the hip, reaching back across the body, then through.
    const goal = shot ? (shot.key === 'power' ? shot.u : 0) : pull?.on ? Pull.depth(pull.v.power) : arm.on ? arm.pull : 0, thumb = S.how === 'pull' && innerHeight > innerWidth; arm.reach += (goal - arm.reach) * (1 - Math.exp(-dt * (arm.fwd ? 60 : 16))); if (arm.follow > 0) arm.follow = Math.max(0, arm.follow - dt * 1.5); const fo = arm.follow > 0 ? Math.sin(Math.min(1, (1 - arm.follow) * 2.6) * Math.PI * 0.5) * Math.min(1, arm.follow * 3) : 0, back = plan.type === 'back' ? 1 : -0.35, re = arm.reach, show = (atLie() || arm.follow > 0) && !(fl?.chase?.t > 0.15) && !stay; const x = thumb ? 0.03 - re * 0.05 * back + fo * 0.2 * back : 0.225 - re * 0.56 * back + fo * 0.42 * back + (plan.type === 'putt' ? -0.10 : 0), y = (thumb ? -0.275 : -0.215) + re * 0.03 + fo * 0.17 + Math.sin(me.step * 2) * 0.006 * w, z = (thumb ? 0.6 : 0.53) - re * 0.17 + fo * 0.10 - (plan.type === 'putt' ? re * 0.16 : 0);
    if (show && pitch > -1.2) { const hy = (shot ? shot.v.hyzer : pull?.on ? pull.v.hyzer : plan.hyzer) * RAD * (plan.type === 'fore' ? -1 : 1), yw = (0.42 + re * 1.05 * back - fo * 0.9 * back) * -1; const f2 = M.norm([fwd[0], fwd[1] * 0.55, fwd[2]]), r2 = M.norm(M.cross(f2, [0, 1, 0])), u2 = M.cross(r2, f2); let ux = rot(u2, f2, -hy * left), rx = rot(r2, f2, -hy * left); ux = rot(ux, rx, plan.nose * RAD * 1.5 + 0.10); let bz = M.norm(M.cross(rx, ux)); bz = rot(bz, ux, yw * left); rx = M.cross(ux, bz); const p = M.add(M.add(M.add(eye, right, x * left), up, y), fwd, z);
      items.push({ held: 1, mesh: R.hand, m: M.model(rx.map((v) => v * left), ux, bz, p), gy, shadow: false }); const bx = q.p.bag[plan.i]; if (bx && arm.follow <= 0 && !fl) { const d = byId.get(bx.id), dm = R.disc(d), c = hex(bx.color); items.push({ held: 1, mesh: dm.mesh, tex: dm.tex, m: M.model(rx, ux, bz, M.add(p, ux, 0.001)), color: c, gy, shadow: false, emis: lit ? c.map((v) => (v * 0.9 + 0.1) * 0.0007) : [0, 0, 0] }); if (lit) lamps.unshift({ p: M.add(p, ux, 0.05), r: 3.5, c: c.map((v) => (v + 0.08) * 0.00030) }); } }
    if (S.follow && fl) fl.chase ||= new Chase(eye, fwd, fl.fate); const c = fl?.chase || stay?.chase; if (c) { vw = c.move(dt, (fl || stay).th, $('#res').open ? 0.8 : 0); cam = vw.cam; wide = vw.wide * 7; }
    if (shake > 0.01) { shake *= Math.exp(-dt * 9); if (!CALM) { const k = shake * 0.02, a = Math.sin(clock * 91) * k, b = Math.sin(clock * 73) * k; vw = { fwd: M.norm(M.add(M.add(vw.fwd, vw.right, a), vw.up, b)), right: vw.right, up: vw.up }; } }
  }
  Object.assign(env, { cam, ...vw, fov: ((innerHeight > innerWidth ? 74 : 63) + wide) * RAD, items, lamps: lamps.slice(0, 3), hit, dt, fast: W.speed > 1, instant: W.jump, fade }); W.jump = false; R.render(env);
  const paused = menu_ && $('#menu').dataset.tab === 'pause'; if (menu_ && !paused) return drawHud(env, null); const own = spots.find((s) => s.who === G.cur), bagged = q.p.bag[plan.i], s = fl?.th.s;
  (paused ? drawMapOnly : drawHud.bind(null, env))({ me, dt, t: clock, pull, bare: !help(), hold: S.how === 'pull' && atLie() && !stay, cine: !!(fl?.chase || stay?.chase), shot, aim: aim?.line && aim, map: S.map, tee: G.tee, discs: spots.map((d) => ({ p: d.s, color: d.x.color })), disc: { p: [q.lie[0], C.ground(...q.lie), q.lie[1]], show: !fl && !q.done && !atLie(), name: q.n ? 'Your disc' : 'Tee', color: (own?.x || bagged)?.color || '#ffffff' }, fly: s && { p: [s[0], s[1], s[2]], trail: fl.trail, clean: fl.grade === 'Perfect', color: fl.x.color, far: Math.hypot(s[0] - fl.th.start[0], s[2] - fl.th.start[1]) } });
}

// --- Menu ----------------------------------------------------------------------------------------------------------
const MOMENTS = { 'June evening': [6, 21, 22, 50, 'clear'], 'December noon': [12, 21, 12, 5, 'clear'], 'October sunrise': [10, 18, 8, 5, 'fog'], 'Night round': [11, 14, 21, 0, 'broken'], 'May morning': [5, 16, 9, 30, 'broken'] };
const tab = (n) => { $('#menu').dataset.tab = n; };
const star = (on) => `<svg class="st${on ? ' on' : ''}" aria-hidden="true"><use href="#star"/></svg>`;
/** The three goals of a hole, the met ones lit. fresh: those won just now, which pop in one after the other. */
function goalList(ul, n, got, fresh = []) { let k = 0; ul.replaceChildren(...P.goalsOf(n).map((t, i) => { const li = document.createElement('li'); li.className = `${got[i] ? 'got' : ''} ${fresh[i] ? 'new' : ''}`; li.innerHTML = star(got[i]); if (fresh[i]) li.firstChild.style.animationDelay = `${0.25 + 0.28 * k++}s`; li.append(t); return li; })); }
/** Skills of a player, with a plus while there are points to spend. */
function skills(e, p, then) {
  e.replaceChildren(...Object.entries(P.SKILLS).map(([k, v]) => { const n = p.skill[k], d = document.createElement('div'), open = P.points(p) > 0 && n < P.STEPS_MAX; d.className = 'skill'; d.innerHTML = `<div><b>${v.name}</b><div class="pips">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(P.STEPS_MAX - n)}</div></div><small>${v.what}</small><span class="v">${v.text(n)}</span><button class="go"${open ? '' : ' hidden'} aria-label="Train ${v.name}">+</button>`; d.querySelector('button').onclick = () => { P.train(p, k); A.sound('great'); buzz(12); save(); then(); }; return d; }));
}
const daysText = () => `${much(P.daysPlayed(S.streak), 'day')} played`, longest = (t) => Math.max(...C.holes.map((h) => h.m[t])), parOf = (l, t) => P.sum(l.map((n) => C.holes[n - 1].par[t]));
/** What a finished hole brought, and where to go next. */
function result() {
  const e = $('#rBody'), solo = G.P.length === 1, q0 = G.P[0], over = G.daily && S.day.done; if (!G.P.some((q) => q.won) && !over) return onwards(); e.replaceChildren();
  const word = over ? P.under(P.sum(S.day.score) - parOf(S.day.holes, G.tee)) : solo ? q0.won.name : `Hole ${hole.n}`, row = G.daily ? S.day.holes.map((n, i) => [C.holes[n - 1], S.day.score[i]]) : C.holes.map((h) => [h, Math.min(...G.P.map((q) => q.score[h.n - 1] || 99)) % 99]), max = longest(G.tee); $('#rWord').textContent = word; $('#rWord').style.setProperty('--len', word.length); $('#rSub').textContent = over ? daysText() : solo ? `Hole ${hole.n}, ${much(q0.n, 'throw')}` : `Par ${hole.par[G.tee]}`;
  $('#rChains').classList.toggle('few', !!G.daily); hang($('#rChains'), row.map(([h, n]) => ({ k: links(h.m[G.tee], max, 1.2), look: metal(n, h.par[G.tee]) }))); swing($('#rChains').children[row.findIndex(([h]) => h === hole)]); $('#rStars').hidden = !solo || over; if (solo && !over) goalList($('#rStars'), hole.n, q0.won.got.map((g, i) => g || q0.won.had[i]), q0.won.fresh);
  if (over) put(e, 'p', P.shareText(G.daily, S.day.score, S.day.marks, 0, '').split('\n').slice(1, -1).join('\n')).id = 'rDay';
  for (const q of G.P) {
    if (!q.won) continue; const w = q.won, d = put(e, 'div', ''), L = P.levelOf(q.p.xp), sum = P.sum(w.lines.map((l) => l[1])); d.className = 'one'; d.innerHTML = '<h3></h3><div class="bar"><i></i></div><div class="xp"></div><div class="up"></div><div class="sk"></div>'; const [h, bar, xp, up, sk] = d.children;
    h.textContent = solo ? `Level ${L.level}` : `${q.p.name}: ${w.name} `; if (!solo) h.insertAdjacentHTML('beforeend', w.got.map((g, i) => star(g || w.had[i])).join('')); bar.firstChild.style.width = `${w.up ? 0 : Math.max(0, L.into - sum) / L.need * 100}%`; setTimeout(() => { bar.firstChild.style.width = `${L.into / L.need * 100}%`; }, 350);
    put(xp, 'b', `+${sum} experience`); for (const [t, n] of w.lines) put(xp, 'span', `${t} ${n < 0 ? '−' : '+'}${Math.abs(n)}`); const draw = () => { const n = P.points(q.p); up.textContent = n ? `${w.up ? 'Level up! ' : ''}${much(n, 'point')} to spend` : ''; if (sk.children.length) skills(sk, q.p, draw); else if (n) put(up, 'button', 'Train').onclick = () => { skills(sk, q.p, draw); draw(); }; }; draw();
    w.fresh.filter(Boolean).forEach((_, i) => setTimeout(() => A.sound('star', i), 300 + i * 280)); if (w.up) setTimeout(() => A.sound('level'), 1100);
  }
  let nx = C.next(hole); while (nx !== hole && played(nx.n)) nx = C.next(nx); const full = !G.daily && nx === hole; $('#rNext').textContent = over ? 'Back to the park' : G.daily ? `Hole ${G.daily.holes[S.day.score.length]}` : full ? 'Your round' : `Hole ${nx.n}`; $('#rNext').dataset.full = full ? 'yes' : ''; $('#rAgain').hidden = !!G.daily; $('#rCard').textContent = over ? 'Share' : 'Scores'; $('#rCard').hidden = !!G.daily && !over; e.scrollTop = 0; const r = $('#res'); $('#pop').className = ''; msgT = 0; $('#msg').style.opacity = 0; if (!r.open) r.showModal(); document.exitPointerLock?.();
}
/** The whole round, one player at a time. */
function roundUp(i = 0) {
  const q = G.P[i], l = C.holes.filter((h) => q.score[h.n - 1]), all = P.sum(l.map((h) => q.score[h.n - 1])), par = parOf(l.map((h) => h.n), G.tee), max = longest(G.tee), many = (f) => l.filter((h) => f(q.score[h.n - 1] - h.par[G.tee])).length, e = $('#round'), sum = $('#oSum');
  $('#oHead h2').textContent = all === par ? 'Even' : P.under(all - par); $('#oHead p').replaceChildren(`${all} throws`, document.createElement('br'), `${C.TEES[G.tee]} tees, par ${par}`); hang($('#oRow .chains'), C.holes.map((h) => ({ k: links(h.m[G.tee], max, 8), look: metal(q.score[h.n - 1], h.par[G.tee]), text: q.score[h.n - 1] || '' })));
  sum.replaceChildren(); for (const [n, t, c] of [[many((d) => d < 0), 'under par', 'var(--gold)'], [many((d) => !d), 'at par', '#fff'], [many((d) => d > 0), 'over par', '#a9bcc6']]) if (n) put(sum, 'span', `${n} ${t}`).style.color = c;
  const play = () => A.tune(C.holes.map((h) => (q.score[h.n - 1] ? q.score[h.n - 1] - h.par[G.tee] : null)), (k) => swing($('#oRow .chains').children[k])); put(sum, 'button', 'Play it again').onclick = play; play();
  $('#oWho').replaceChildren(); if (G.P.length > 1) G.P.forEach((o, k) => { const b = put($('#oWho'), 'button', o.p.name); b.setAttribute('aria-pressed', k === i); b.onclick = () => roundUp(k); }); $('#oSend').onclick = (ev) => share(P.roundText(q.score, G.tee, location.href.split(/[?#]/)[0]), ev.currentTarget); if (!e.open) e.showModal();
}
/** Your discs: one of them large, the rest below it. In a round the button, or a second tap, takes it in hand. */
function tray() {
  const q = cur(), e = $('#tray'), grid = e.querySelector('.grid'), one = $('#tOne'), on = mode === 'play'; let i = Math.min(plan.i, q.p.bag.length - 1); const take = () => { mine(); plan.i = i; tell(); e.close(); };
  const show = (k) => { i = k; const x = q.p.bag[k], d = byId.get(x.id), r = chart(inHand(x).disc, P.armOf(q.p.skill.power), x.g), [by, name, about] = one.firstChild.children; $('#tHero').style.background = blend(x.color, '#ffffff', 0.62); $('#tHero').style.color = blend(x.color, '#14181f', 0.8); by.textContent = typeOf(d); name.textContent = d.name; one.style.setProperty('--len', d.name.length); about.textContent = `${d.brand}, ${madeOf(x)}`; $('#tNums').replaceChildren(...['speed', 'glide', 'turn', 'fade'].map((n) => { const v = document.createElement('div'); put(v, 'b', String(d[n]).replace('-', '−')); v.append(n[0].toUpperCase() + n.slice(1)); return v; })); paintDisc($('#tHero canvas'), d, x.color, 'top', 268); $('#tFly').textContent = `Thrown flat it flies ${r.dist.toFixed(0)} m and ends ${Math.abs(r.side).toFixed(0)} m to the ${(r.side > 0) !== !!q.p.left ? 'right' : 'left'}.`; for (const b of grid.children) b.setAttribute('aria-pressed', +b.dataset.i === k); };
  $('#tCount').textContent = G.P.length > 1 ? `${q.p.name}, ${much(q.p.bag.length, 'disc')}` : much(q.p.bag.length, 'disc'); grid.replaceChildren(...q.p.bag.map((x, k) => [x, k, byId.get(x.id)]).sort((a, b) => b[2].speed - a[2].speed).map(([x, k, d]) => { const b = document.createElement('button'); b.dataset.i = k; paintDisc(b.appendChild(document.createElement('canvas')), d, x.color, 'top', 76); b.append(d.name); b.onclick = () => (on && k === i ? take() : show(k)); return b; }));
  show(i); $('#tX').hidden = !on; $('#tX').onclick = take; $('#tEdit').className = on ? 'dark' : 'go'; if (!e.open) e.showModal(); document.exitPointerLock?.();
}
function seg(el, o, val, fn) { const e = $(el); e.innerHTML = ''; for (const [k, t] of Object.entries(o)) { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', val() === k); b.onclick = () => { fn(k); sync(); }; b.dataset.k = k; e.append(b); } e._v = val; }
function sync() {
  const p0 = S.players[0], L = P.levelOf(p0.xp), day = G.daily || P.dailyOf(P.dayOf()), mine = S.day?.day === day.day ? S.day : null, to = C.holes[(pick || hole.n) - 1], daily = G.daily && !pick, tee = daily ? G.tee : S.tee, done = G.P.every((q) => q.done), st = p0.stars[to.n] || [], q = cur(), x = q.p.bag[plan.i], stars = [0, 1, 2].map((i) => star(st[i])).join(''), next = P.goalsOf(to.n).find((_, i) => !st[i]);
  $('#me span').innerHTML = `Level ${L.level} &nbsp;${star(true)} ${P.starCount(p0)}`; $('#me').setAttribute('aria-label', `Level ${L.level}, ${P.starCount(p0)} of 54 stars. Your skills`); $('#me i').hidden = P.points(p0) < 1; if (x) { paintDisc($('#me canvas'), byId.get(x.id), x.color, 'top', 36); paintDisc($('#go canvas'), byId.get(x.id), x.color, 'hero', 150); }
  const [what, more] = daily ? ['Go on', 'with the daily'] : G.daily ? [`Play hole ${to.n}`, 'The daily waits for you'] : busy() ? (to !== hole ? [`Play hole ${to.n}`, `You leave hole ${hole.n}`] : tee !== G.tee ? ['Start again', `from the ${C.TEES[tee].toLowerCase()} tee`] : ['Go on', `Hole ${hole.n}, throw ${q.n + 1}`]) : done && to === hole && tee === G.tee ? [G.P.some((q) => q.won) ? 'See the result' : 'Go on', ''] : ['Play', '']; $('#go span').textContent = what; $('#go small').textContent = more;
  const max = longest(S.tee); hang($('#holes'), C.holes.map((h) => ({ k: links(h.m[S.tee], max, 7), look: h === to ? 'coral' : (p0.stars[h.n] || []).filter(Boolean).length === 3 ? 'gold' : '', text: h.n }))); $('#hole').value = to.n; $('#hole').setAttribute('aria-valuetext', `Hole ${to.n}, ${to.m[tee]} metres, par ${to.par[tee]}, ${st.filter(Boolean).length} of 3 stars`);
  $('#hName').textContent = `Hole ${to.n}`; $('#par').textContent = `${to.m[tee]} m, par ${to.par[tee]}`; $('#hStars').innerHTML = stars; $('#hStars').setAttribute('aria-label', `${st.filter(Boolean).length} of 3 stars`); $('#goal').textContent = next ? `Next star: ${next.toLowerCase()}` : 'All three stars'; for (const b of $('#tee').children) { const k = b.dataset.k; b.textContent = ''; b.style.setProperty('--c', { red: '#e5383b', yellow: '#ffd21f', white: '#fff' }[k]); b.setAttribute('aria-label', `${C.TEES[k]} tee, ${to.m[k]} m`); b.title = `${C.TEES[k]} tee, ${to.m[k]} m`; b.disabled = daily; }
  $('#pName').textContent = `Hole ${hole.n}`; $('#pPar').textContent = `${hole.m[G.tee]} m, par ${hole.par[G.tee]}, ${C.TEES[G.tee].toLowerCase()} tee`; goalList($('#goals'), hole.n, G.P[0].p.stars[hole.n] || []);
  hang($('#dChains'), day.holes.map((n, i) => { const h = C.holes[n - 1], v = mine?.score[i]; return { k: links(h.m[day.tee], longest(day.tee), 5), look: v ? metal(v, h.par[day.tee]) : '', text: n }; })); $('#dWhat').textContent = `${KINDS[day.kind].label}, wind ${day.wind} m/s`; $('#dSay').textContent = `Three holes from the ${C.TEES[day.tee].toLowerCase()} tees, one try. The wind is the same for everybody.`; $('#dState').textContent = S.streak ? daysText() : ''; $('#daily').textContent = mine?.done ? `${P.under(P.sum(mine.score) - parOf(day.holes, day.tee))}, see how` : mine && (mine.score.length || mine.q?.n) ? 'Go on' : 'Play';
  for (const i of ['#tee', '#moment', '#wx', '#quality', '#how', '#help', '#cam', '#walk']) for (const b of $(i).children) b.setAttribute('aria-pressed', $(i)._v() === b.dataset.k); const o = local(W.ms), p2 = (v) => String(v).padStart(2, '0'); $('#date').value = `${o.year}-${p2(o.month)}-${p2(o.day)}`; $('#tod').value = o.hour * 60 + o.minute; $('#todo').textContent = `${p2(o.hour)}:${p2(o.minute)}`; $('#wind').value = W.windSet ?? W.now.wind; $('#wo').textContent = `${(W.windSet ?? KINDS[W.kind].wind).toFixed(1)} m/s`; $('#live').setAttribute('aria-pressed', W.live); $('#speed').value = String(W.speed); $('#sens').value = S.sens; $('#so').textContent = `${Math.round(S.sens * 100)}%`; $('#pace').value = S.pace; $('#po').textContent = `${Math.round(S.pace * 100)}%`; for (const e of document.querySelectorAll('[data-how]')) e.hidden = !e.dataset.how.split(' ').includes(S.how); $('#mute').setAttribute('aria-pressed', S.mute);
  $('#helpT').textContent = ['You choose everything: read the wind from the arrow, the leaves and the grass. Each hole pays half as much again. The most help you have seen on a hole counts.', 'The game picks a disc and shows the line as it would fly without wind. Each hole pays a quarter more.', 'The game suggests the disc, the direction and the shape of the throw, and its line knows the wind.'][S.help] + (G.daily ? ' The daily is played with full help by everybody.' : '');
  $('#fps').textContent = `While you play: ${Math.round(1000 / fps)} pictures a second at ${Math.round(R.scale * 100)}% sharpness. It adjusts itself.`; for (const e of document.querySelectorAll('.tab[data-tab=set] :is(#moment,#wx,#live,#wind,#date,#tod,#speed),.tab[data-tab=set] :is(#moment,#wx) button')) e.disabled = !!G.daily; players();
}
/** A finger along a row of 18 chains. f(n) for every chain it comes to. */
function strum(row, f) {
  let last = 0; const at = (e) => { const r = row.getBoundingClientRect(), n = M.clamp(1 + Math.floor((e.clientX - r.left) / r.width * 18), 1, 18); if (n !== last) f(last = n); }, wake = () => { A.initAudio(); A.mute(S.mute); };
  row.onpointerdown = (e) => { wake(); choose.down = true; last = 0; row.setPointerCapture(e.pointerId); at(e); }; row.onpointermove = (e) => { if (last) at(e); }; row.onpointercancel = row.onpointerup = () => { wake(); choose.down = false; last = 0; }; // phones let sound start only when the finger lifts
}
/** Looks at another hole. Nothing is lost by it: a hole that has been begun is only left when you press the button. */
function choose(n) { const now = pick || hole.n; if (n === now && !(G.daily && !pick)) return; pick = n === hole.n && !G.daily ? 0 : n; buzz(5); sync(); swing($('#holes').children[n - 1]); A.ring(n); clearTimeout(choose.t); choose.t = setTimeout(() => { if (pick && mode === 'menu' && !choose.down && !busy() && !G.daily && !nav.on) goTo(pick); }, 380); }
function when(y, mo, d, h, mi) { W.ms = localToUTC(y, mo, d, h, mi); W.jump = true; S.ms = W.ms; }
function menu() {
  for (const b of document.querySelectorAll('#menu button[data-tab]')) b.onclick = () => { tab(b.dataset.tab); sync(); }; tab('play'); $('#nDiscs').onclick = tray; $('#pCard').onclick = card; $('#tBack').onclick = () => $('#tray').close();
  strum($('#strum'), choose); strum($('#oRow'), (n) => { A.hush(); swing($('#oRow .chains').children[n - 1]); A.ring(n); }); $('#round').onclose = A.hush; $('#hole').oninput = (e) => choose(+e.target.value);
  $('#daily').onclick = nav(playDaily); const leave = (f) => nav(async (e) => { const over = G.daily && S.day.done, b = e.currentTarget; if (!await f()) { b.textContent = 'Did not load. Try again'; return; } $('#round').close(); $('#res').close(); if (!over) enter(); }), on = leave(onwards);
  $('#rNext').onclick = (e) => (e.currentTarget.dataset.full ? roundUp() : on(e)); $('#oNext').onclick = on; $('#rAgain').onclick = leave(() => goTo(hole.n)); $('#res').addEventListener('cancel', (e) => { e.preventDefault(); $('#rNext').click(); }); $('#rCard').onclick = (e) => (G.daily ? share(P.shareText(G.daily, S.day.score, S.day.marks, P.daysPlayed(S.streak), location.href.split(/[?#]/)[0]), e.target) : card()); $('#tEdit').onclick = () => { $('#tray').close(); openBag(cur().p, newBag); };
  seg('#tee', C.TEES, () => S.tee, (k) => { S.tee = k; if (!busy()) nav(() => goTo(pick || hole.n))(); });
  seg('#moment', Object.fromEntries(Object.keys(MOMENTS).map((k) => [k, k])), () => '', (k) => { const [mo, d, h, mi, w] = MOMENTS[k]; when(local(W.ms).year, mo, d, h, mi); W.windSet = null; W.set(w, true); W.settle(); S.wx = w; lightOn = null; });
  seg('#wx', Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label])), () => W.kind, (k) => { W.windSet = null; W.set(k); S.wx = k; if (!G.P.some((q) => q.n)) { W.set(k, true); W.settle(); } });
  seg('#how', { pull: 'Pull and let go', click: 'Two gauges', flick: 'Flick' }, () => S.how, (k) => { S.how = k; shot = pull = grip = null; save(); }); seg('#help', { 2: 'Full', 1: 'Some', 0: 'None' }, () => String(S.help), (k) => { S.help = +k; advice = false; glance = null; if (atLie()) toLie(true); save(); }); seg('#cam', { follow: 'Fly with the disc', eyes: 'Stay in your eyes' }, () => (S.follow ? 'follow' : 'eyes'), (k) => { S.follow = k === 'follow'; save(); }); seg('#walk', { go: 'Go straight to it', walk: 'Walk there myself' }, () => (S.walk ? 'walk' : 'go'), (k) => { S.walk = k === 'walk'; save(); });
  seg('#quality', { low: 'Light', medium: 'Medium', high: 'Full' }, () => S.quality, (k) => { if (k === S.quality) return; S.quality = k; save(); location.reload(); });
  $('#date').onchange = (e) => { const [y, m, d] = e.target.value.split('-').map(Number), o = local(W.ms); if (d) { when(y, m, d, o.hour, o.minute); sync(); } }; $('#tod').oninput = (e) => { const o = local(W.ms), v = +e.target.value; when(o.year, o.month, o.day, Math.floor(v / 60), v % 60); W.jump = false; $('#todo').textContent = `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; }; $('#speed').onchange = (e) => { W.speed = S.speed = +e.target.value; }; $('#live').onclick = () => { W.live = S.live = !W.live; W.next = W.t + 40; sync(); }; $('#wind').oninput = (e) => { W.windSet = +e.target.value; sync(); }; $('#sens').oninput = (e) => { S.sens = +e.target.value; sync(); }; $('#pace').oninput = (e) => { S.pace = +e.target.value; sync(); }; $('#mute').onclick = () => { S.mute = !S.mute; A.mute(S.mute); sync(); }; $('#keep').onclick = keep; $('#bring').onclick = () => $('#file').click(); $('#file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) bring(f); }; $('#fulls').onclick = () => document.documentElement.requestFullscreen?.().catch(() => {});
  $('#go').onclick = nav(async () => { clearTimeout(choose.t); const to = pick; if (G.daily && to && !await leaveDaily()) return; if (((to && to !== hole.n) || (!G.daily && S.tee !== G.tee)) && !await goTo(to || hole.n)) return; enter(); }); $('#addp').onclick = () => { if (S.players.length < 6 && !G.daily) { S.players.push(P.grown({ name: `Player ${S.players.length + 1}`, left: false, bag: presetBag() })); G.P.push({ p: S.players.at(-1), ...start(), ...blank() }); sync(); save(); } };
  $('#cClose').onclick = () => $('#card').close(); $('#card').addEventListener('close', () => { if (mode === 'play' && !$('#res').open) enter(); });
}
function players() {
  const e = $('#players'), solo = $('#menu').dataset.tab !== 'friends'; if (e.contains(document.activeElement) && document.activeElement.matches('input')) return; $('#plName').textContent = solo ? 'Your skills' : 'Friends'; $('#plSay').textContent = solo ? 'Every level brings a point. Put it where it helps you.' : 'One screen, up to six players, taking turns. Everybody has their own discs, stars and skills.'; e.replaceChildren(...S.players.slice(0, solo ? 1 : 6).map((p, i) => {
    const d = document.createElement('div'), L = P.levelOf(p.xp), n = P.points(p); d.className = 'pl'; d.innerHTML = `<div class="who"><span class="sw" style="background:${PC[i]}"></span><input type="text" maxlength="16" aria-label="Player name"><button class="x" aria-label="Remove player">✕</button></div><div class="bar"><i style="width:${L.into / L.need * 100}%"></i></div><div>Level ${L.level}, ${L.need - L.into} experience to the next. ${n ? `<b>${much(n, 'point')} to train with</b>` : ''}</div><div class="row"><button class="bagb">Bag, ${much(p.bag.length, 'disc')}</button><button class="lh">Left-handed</button></div><div class="sk" style="margin-top:12px"></div>`;
    const t = d.querySelector('input'); t.value = p.name; t.oninput = () => { p.name = t.value || `Player ${i + 1}`; save(); }; const x = d.querySelector('.x'); x.hidden = solo || S.players.length < 2 || !!G.daily; x.onclick = () => { if (p.xp && !confirm(`Remove ${p.name}, with level ${L.level} and ${P.starCount(p)} stars?`)) return; settle(); S.players.splice(i, 1); G.P.splice(i, 1); spots = spots.filter((s) => s.who !== i).map((s) => ({ ...s, who: s.who - (s.who > i) })); G.cur = Math.min(G.cur - (G.cur > i), G.P.length - 1); toLie(true); sync(); save(); };
    if (solo || n) skills(d.querySelector('.sk'), p, sync); d.querySelector('.bagb').onclick = () => openBag(p, newBag); const l = d.querySelector('.lh'); l.setAttribute('aria-pressed', !!p.left); l.onclick = () => { p.left = !p.left; l.setAttribute('aria-pressed', p.left); save(); }; return d;
  })); $('#addp').hidden = solo || S.players.length > 5 || !!G.daily;
}
function card() {
  const t = document.createElement('table'), row = (tag, cells) => { const r = document.createElement('tr'); for (const c of cells) { const x = document.createElement(tag); x.textContent = c; r.append(x); } t.append(r); }, sum = (l) => l.reduce((a, b) => a + (b || 0), 0);
  for (const [from, name] of [[0, 'Out'], [9, 'In']]) { // two nines, as on paper
    const nine = C.holes.slice(from, from + 9); row('th', ['Hole', ...nine.map((h) => h.n), name]); row('td', ['Par', ...nine.map((h) => h.par[G.tee]), sum(nine.map((h) => h.par[G.tee]))]);
    for (const q of G.P) row('td', [q.p.name, ...nine.map((h) => q.score[h.n - 1] ?? (h === hole && q.n ? `(${q.n})` : '')), sum(q.score.slice(from, from + 9)) || '']);
  }
  $('#cSum').replaceChildren(...G.P.map((q) => { const all = sum(q.score), p = document.createElement('p'); put(p, 'b', all ? P.under(all - sum(C.holes.map((h, i) => q.score[i] && h.par[G.tee]))) : '0'); p.append(`${G.P.length > 1 ? `${q.p.name}, ` : ''}${much(all, 'throw')}`); return p; }));
  $('#tbl').replaceChildren(t); document.exitPointerLock?.(); if (!$('#card').open) $('#card').showModal();
}
window.game = { S, save, settle, get mode() { return mode; }, get due() { return due; }, me, plan, arm, get W() { return W; }, get G() { return G; }, get fl() { return fl; }, get shot() { return shot; }, get aim() { return aim; }, get hole() { return hole; }, get pull() { return pull; }, get advice() { return advice; }, get tip() { return tip; }, get env() { return env; }, goTo, onwards, card, result, playDaily, press, stepBack, get R() { return R; }, launch, enter, toLie, get fps() { return fps; }, loop, set clock(v) { clock = v; } };
