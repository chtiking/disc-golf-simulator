// What is held up before your eyes in the park: the three starters, a pack that opens, and the page for brands. Draws nothing itself: view() says what hangs where, main.js draws it with everything else.
import * as M from './mathx.js'; import * as C from './course.js'; import { byId, chart, typeOf } from './discs.js'; import { inHand, madeOf } from './plastics.js'; import { colorOf, LEGENDS, lookOf, RARITY, rgb } from './looks.js'; import { CHOICE, choosePack, copy, EPIC_BY, finished, KINDS, LEGEND_BY, PLASTIC, STARTERS, tear } from './packs.js'; import { adds } from './adds.js'; import { numbers, saysOf, specs } from './says.js'; import { Opening } from './opening.js'; import { stampOf } from './stamps.js'; import { LENS } from './shaders.js';
const $ = (s) => document.querySelector(s), lin = (h) => rgb(h).map((v) => (v / 255) ** 2.2), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), HAND = 0.107;
/** Our words about the starters. The numbers behind them: 72 simulated rounds each with only this disc end within a throw of each other, and at a new player's arm the Buzzz lands 2 to 3 m shorter. */
const SAYS = { 'Discraft|Buzzz': 'A step shorter than the other two, and just as easy.', 'Axiom|Hex': 'A little longer than the Buzzz, and just as easy.', 'Innova|Mako3': 'The straightest by its numbers, and just as easy.' };

/** Where to stand for a pack: chains in the distance, no trunk in the way, the sun over a shoulder so that it falls on what you hold. */
export function vantage(h, sun) {
  const [bx, bz] = h.basket, up = sun[1] > 0.05, away = Math.atan2(-sun[2], -sun[0]); let best = null;
  for (const m of [15, 12, 19]) for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI, x = bx - Math.cos(a) * m, z = bz - Math.sin(a) * m, off = Math.abs(Math.atan2(Math.sin(a - away), Math.cos(a - away))); if (C.water(x, z) > -90) continue; let free = Infinity; for (let s = 0; s < m; s += 1.5) { const p = [x + Math.cos(a) * s, z + Math.sin(a) * s]; for (const t of C.treesNear(...p)) free = Math.min(free, Math.hypot(t.x - p[0], t.z - p[1]) - t.tr); } const score = Math.min(free, 1.2) * 2 - (up ? Math.abs(off - 0.6) : 0) - (m === 15 ? 0 : 0.2); if (!best || score > best.score) best = { x, z, yaw: a, score }; }
  return best;
}

/** game: what main.js lends: calm, brisk(), sound, buzz, save, player(), arm(), left(), stand(where), free(disc, what, then), leave(), tint for the pack. */
export function makeShow(game) {
  let kind = null, op = null, pack = null, who = null, list = [], at = 0, lift = [], tilt = [0, 0], want = [0, 0], grip = null, t = 0, result = '', thrown = false, trail = [], tag = null, demo = null, dim = 0, room = null; // room: where the large disc fits above the words of an upright screen
  let scene = null; const api = { get on() { return !!kind; }, get kind() { return kind; }, get op() { return op; }, still: 0, starter, choose: pickPack, unpack, showroom, step, view, tap, end };
  const words = (o) => { $('#shA').blur(); $('#shTag').hidden = !o.tag; if (o.tag) Object.assign($('#shTag').style, { background: o.tag.tag, color: o.tag.ink }); $('#shTag').textContent = o.tag?.name || ''; $('#shName').textContent = o.name || ''; $('#shName').style.setProperty('--len', (o.name || '').length); $('#shLine').textContent = o.line || ''; $('#shNums').innerHTML = o.nums ? numbers(o.nums) : ''; $('#shSub').textContent = o.sub || ''; $('#shHint').textContent = o.hint || ''; $('#shPad').setAttribute('aria-label', o.pad || o.hint || ''); $('#shPad').tabIndex = o.pad || o.hint ? 0 : -1; btn('#shA', o.a); btn('#shB', o.b); if (o.a || o.pad || o.hint) $(o.a ? '#shA' : '#shPad').focus({ preventScroll: true }); };
  const btn = (s, o) => { const b = $(s); b.hidden = !o; if (o) { b.textContent = o[0]; b.onclick = o[1]; } };
  const flat = (x) => { const r = chart(inHand(x).disc, game.arm(), x.g), left = game.left(), side = left ? -r.side : r.side; return `Flies ${r.dist.toFixed(0)} m, ends ${Math.abs(side).toFixed(0)} m ${side > 0 ? 'right' : 'left'}`; };
  const begin = (k) => { room = null; kind = k; t = 0; dim = 0; tilt = [0, 0]; want = [0, 0]; grip = null; trail = []; tag = null; result = ''; thrown = false; const e = $('#show'); e.hidden = false; e.dataset.kind = k; $('#shPick').replaceChildren(); $('#shTop').hidden = !['pack', 'choose'].includes(k); $('#shFast').hidden = k !== 'pack'; $('#shSkip').textContent = k === 'pack' ? 'Skip' : 'Later'; delete e.dataset.odds; };
  function end() { if (scene) { scene = null; game.scene(null); } kind = op = pack = null; api.still = 0; $('#show').hidden = true; }
  const hide = () => { $('#show').hidden = true; }, back = () => { $('#show').hidden = false; };

  // --- The first disc ----------------------------------------------------------------------------------
  function starter(player) {
    who = player; list = who.bag; begin('starter'); at = Math.max(0, at); lift = list.map(() => 0); game.stand('tee');
    list.forEach((x, i) => { const b = document.createElement('button'); b.textContent = byId.get(x.id).name; b.onclick = () => choose(i); $('#shPick').append(b); }); choose(0);
  }
  function choose(i) {
    at = i; result = list[i].flew || ''; want = [0, 0]; const x = list[i], d = byId.get(x.id); [...$('#shPick').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    words({ name: d.name, line: SAYS[x.id], nums: d, sub: result || flat(x), pad: `Turn the ${d.name}`, a: [`Take the ${d.name}`, () => { who.bag = [{ ...x, flew: undefined }]; who.kept = true; delete who.pick; game.save(); game.sound('reveal', 0); game.buzz(30); end(); game.leave('play'); }], b: x.flew ? null : ['Test throw', () => { hide(); game.free(x, 'Test throw', (r) => { x.flew = r && `Your test throw: ${r}`; back(); game.stand('tee'); choose(i); }); }] });
  }

  // --- Which kind of pack ---------------------------------------------------------------------------------
  /** Four packs hang in the park, and the player takes the kind they want. What is inside is decided when it is taken. */
  function pickPack(player) {
    who = player; list = CHOICE; begin('choose'); $('#shSkip').onclick = out; at = 0; lift = list.map(() => 0); game.stand('basket');
    list.forEach((k, i) => { const b = document.createElement('button'); b.textContent = KINDS[k].name; b.onclick = () => kindAt(i); $('#shPick').append(b); }); kindAt(0);
  }
  const take = () => { const k = choosePack(who, list[at]); game.save(); end(); if (k) unpack(who, k); else game.leave('home'); };
  function kindAt(i) { at = i; const k = KINDS[list[i]]; delete $('#show').dataset.odds; $('#shPick').hidden = false; [...$('#shPick').children].forEach((b, n) => b.setAttribute('aria-pressed', n === i)); words({ name: 'Choose a pack', line: k.says, sub: who.won > 1 ? `You have ${who.won} to open` : '', a: [`Open ${k.name}`, take], b: ['Odds', odds] }); }
  /** The odds as they are, and what luck owes this player. */
  function odds() { const by = (n, had) => { const left = n - (had || 0); return left > 1 ? `within your next ${left} packs` : 'in your next pack'; }; $('#shPick').hidden = true; $('#show').dataset.odds = 1; words({ name: 'The odds', line: RARITY.map((r) => `${r.name} ${+(r.odds * 100).toFixed(1)}%`).join('\n'), sub: `That is for each disc. The last one in a pack is at least Uncommon.\nAn Epic or better comes ${by(EPIC_BY, who.luck?.epic)}, a Legendary ${by(LEGEND_BY, who.luck?.legend)}, at the latest.\nA pack costs nothing and cannot be bought.`, a: ['Back', () => kindAt(at)] }); }

  // --- A pack --------------------------------------------------------------------------------------------
  /** l: the legend of the sport whose moment is told now, if it is one. */
  function unpack(player, k) { who = player; pack = k; list = k.discs; const l = k.kind === 'legend' && LEGENDS[list[0].n]; if (l && !k.open) { tear(who, k); game.save(); } begin('pack'); scene = l?.moment || null; if (scene) { game.scene(scene); $('#shTop').hidden = true; } game.stand('basket'); op = new Opening({ ranks: list.map((x) => x.r || 0), at: k.at, open: k.open, calm: game.calm, quick: game.brisk() }); if (scene) op.pace = 0.72; if (op.phase === 'sealed') words({ hint: 'Tear it open along the top', pad: 'Tear it open' }); $('#shFast').setAttribute('aria-pressed', game.brisk()); $('#shFast').onclick = () => { op.pace = game.brisk(!game.brisk()) ? 1.8 : 1; $('#shFast').setAttribute('aria-pressed', game.brisk()); }; $('#shSkip').onclick = () => op.skip(); }
  function heard({ type, v }) {
    if (type === 'rip') { game.sound('rip', v); game.buzz(6 + 50 * Math.min(0.5, v) | 0); }
    if (type === 'open') { tear(who, pack); game.save(); game.sound('open'); game.buzz(28); words({}); }
    if (type === 'rise') { tag = null; words({ hint: op.rank === 3 ? 'Something is different about this one' : 'Turn it over', pad: 'Turn it over' }); game.sound('rise', op.rank); }
    if (type === 'hush') words(scene ? { line: scene.say[0] } : {}); if (type === 'fly') { trail = []; if (scene) words({ line: scene.say[1] }); game.sound('fly'); }
    if (type === 'face') { const x = list[op.k], d = byId.get(x.id), l = x.r === 4 && LEGENDS[x.n]; pack.at = op.k + 1; game.save(); if (scene?.chains) game.sound('chains', 9); game.sound('reveal', v); game.buzz([20, [15, 30, 20], [20, 30, 30, 30, 40], [30, 40, 30, 40, 80], [40, 50, 40, 50, 40, 50, 160]][v]); tag = RARITY[v]; words({ tag, name: l ? l.name : d.name, line: l ? l.story : saysOf(d), nums: d, sub: l?.sport ? `${d.name} by ${d.brand}. ${l.made}.\nSource: ${l.source}.` : `${l ? `No. ${l.no}, a ${d.name} by ${d.brand}` : `${d.brand}, ${typeOf(d).toLowerCase()}`}. ${specs(x)}.\n${x.twin ? `You have exactly this one. It turns into ${PLASTIC[x.r || 0]} plastic.` : l ? '' : `${adds(x, bagWithout(), game.arm(), game.left()) || flat(x)}.`}`.trim(), pad: 'Next', a: [op.k < list.length - 1 ? 'Next disc' : 'Done', () => op.next()] });}
    if (type === 'done') { pack.at = list.length; tear(who, pack); finished(who, pack); game.save(); all(); }
  }
  /** The bag without the discs of this pack that are still to be seen, so that a new one is measured against what was there. */
  const bagWithout = () => { const news = new Set(list.slice(op.k).map((x) => x.seed)); return who.bag.filter((x) => !news.has(x.seed)); };
  /** All of them side by side, and one free throw with the best. */
  function all() {
    const x = list.at(-1), name = x.r === 4 ? LEGENDS[x.n].name : byId.get(x.id).name; $('#shTop').hidden = true; const twins = list.filter((y) => y.twin).length, n = list.length - twins, shelf = list.filter((y) => !y.twin && who.shelf?.some((z) => z.seed === y.seed && z.id === y.id)).length, many = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
    words({ name: n ? `${many[n]} more ${shelf ? n === 1 ? 'disc' : 'discs' : 'for the bag'}` : 'More plastic', sub: [result, twins && n && `${many[twins]} you had already became plastic.`, shelf && `Your bag is full, so ${shelf === n ? n === 1 ? 'it waits' : 'they wait' : `${many[shelf].toLowerCase()} of them ${shelf === 1 ? 'waits' : 'wait'}`} on the shelf. Swap discs in your bag.`].filter(Boolean).join('\n'), a: thrown ? ['Done', out] : [`Throw ${/^The /.test(name) ? '' : 'the '}${name} now`, () => { hide(); game.free(x, 'Free throw', (r) => { if (r) { thrown = true; result = `${name}: ${r}.`; } back(); game.stand('basket'); all(); }); }], b: thrown ? null : ['Done', out] });
    names();
  }
  /** Each name under its disc, again when the screen turns. */
  function names() {
    $('#shPick').replaceChildren(...list.map((y, i) => { const [u, v, , s] = spot(i), e = document.createElement('span'); e.textContent = y.r === 4 ? LEGENDS[y.n].name : byId.get(y.id).name; e.style.cssText = `left:${50 + u * 50}%;top:${50 - (v - s * 1.12) * 50}%`; return e; }));
  }
  addEventListener('resize', () => { if (op?.phase === 'done') names(); }); const out = () => { end(); game.leave('home'); };

  // --- For brands: any mold in the park, the print slot and its credit ------------------------------------
  function showroom(o) { demo = o; list = [o.disc]; begin('demo'); at = 0; lift = [1]; game.stand('tee'); demo.draw = () => { list = [o.disc]; const x = o.disc, d = byId.get(x.id), s = stampOf(x); words({ tag: RARITY[x.r || 0], name: d.name, line: `${d.brand}. ${madeOf(x)}.`, sub: s ? s.credit : 'Our own print, drawn in code', pad: 'Turn the disc', a: ['Open a pack', o.pack], b: ['Throw it', () => { hide(); game.free(x, 'Demo throw', () => { back(); game.stand('tee'); }); }] }); }; demo.draw(); return demo; }

  // --- The thumb ---------------------------------------------------------------------------------------------
  const pad = $('#shPad'), tall = () => innerHeight > innerWidth; function tap() { if (op) op.tap(); else want = want[0] || want[1] ? [0, 0] : [0.5, 0.6]; }
  pad.addEventListener('pointerdown', (e) => { grip = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, from: op?.want || 0, far: 0, way: 0 }; try { pad.setPointerCapture(e.pointerId); } catch { /* a finger that is already gone */ } });
  pad.addEventListener('pointermove', (e) => {
    if (!grip || grip.id !== e.pointerId) return; const dx = e.clientX - grip.x, dy = e.clientY - grip.y; grip.x = e.clientX; grip.y = e.clientY; grip.far = Math.max(grip.far, Math.hypot(e.clientX - grip.x0, e.clientY - grip.y0));
    if (op?.phase === 'sealed') op.pull(grip.from + Math.abs(e.clientX - grip.x0) / (packWidth() * innerWidth)); else if (op?.phase === 'edge') { grip.way ||= Math.abs(e.clientY - grip.y0) > 4 ? Math.sign(e.clientY - grip.y0) : 0; op.roll(grip.way * dy / (innerHeight * 0.24)); } else want = [M.clamp(want[0] + dx / innerWidth * 3, -0.9, 0.9), M.clamp(want[1] + dy / innerHeight * 3, -0.9, 0.9)];
  });
  const off = (e) => { if (!grip || grip.id !== e.pointerId) return; const still = grip.far < 8; grip = null; if (e.type === 'pointercancel' || !still) op?.let(); else tap(); }; pad.addEventListener('pointerup', off); pad.addEventListener('pointercancel', off); pad.addEventListener('click', (e) => { if (!e.detail) tap(); }); // detail 0: the keyboard

  // --- Where things hang. u and v run from -1 to 1 over the screen, s is half the size as a share of half the height ------
  const lens = () => { const h = Math.tan((tall() ? 74 : 63) * Math.PI / 360); return [h * innerWidth / innerHeight, h]; }, share = (w, h) => { const [a, b] = lens(); return Math.min(w * a, h * b) / b; }, main = () => (tall() ? room ? [0, ...room] : [0, 0.3, share(0.74, 0.46)] : [-0.46, kind === 'demo' ? -0.1 : 0.02, share(0.42, kind === 'demo' ? 0.56 : 0.66)]), packWidth = () => { const [a, b] = lens(); return share(0.66, tall() ? 0.36 : 0.48) * b / a; };
  /** The discs of a pack at the end: the best one large, the others in a row below it. */
  function spot(i) { const n = list.length - 1, [u, v] = main(); if (i === n) return tall() ? [0, 0.46, 0, share(0.5, 0.36)] : [u, 0.34, 0, share(0.3, 0.4)]; const w = tall() ? 0.9 : 0.44, s = share(Math.min(0.26, w / n * 0.8), 0.24); return [(tall() ? 0 : u) + (n > 1 ? (i / (n - 1) * 2 - 1) * w * (1 - 1 / n) : 0), tall() ? v - 0.33 : -0.4, 0, s]; }
  function step(dt) {
    t += dt; const k = 1 - Math.exp(-dt * 10), sway = game.calm ? 0 : 1; dim = Math.min(1, dim + dt * 2.5); if (!grip && op) want = [want[0] * (1 - k * 0.3), want[1] * (1 - k * 0.3)]; tilt = [tilt[0] + (want[0] + sway * 0.16 * Math.sin(t * 0.9) - tilt[0]) * k, tilt[1] + (want[1] + sway * 0.12 * Math.sin(t * 0.67 + 1) - tilt[1]) * k]; lift = lift.map((v, i) => v + ((i === at ? 1 : 0) - v) * (game.calm ? 1 : k * 0.7));
    if (kind !== 'choose' && tall()) { const box = (s) => $(s).getBoundingClientRect(), y0 = kind === 'demo' ? box('#demo').bottom : op ? 34 : 0, y1 = box($('#shTag').hidden ? '#shName' : '#shTag').top, r = Math.min(innerWidth * 0.39, (y1 - y0) / 2 - 10), fit = [1 - (y0 + y1) / innerHeight, r / innerHeight * 2], big = [0.3, share(0.74, 0.46)], to = !op ? fit : op.phase === 'face' ? [Math.max(fit[0], big[0]), Math.min(fit[1], big[1])] : big; room = room && !game.calm ? room.map((v, i) => v + (to[i] - v) * k) : to; }
    if (op) { op.step(dt); for (const e of op.events.splice(0)) heard(e); if (op) api.still = op.pose().hush; }
  }
  /** What hangs before the eyes now. e: the view, cam, right, up and fwd, and pre, the exposure lamps have to allow for. disc(x): mesh and skin. */
  function view(e, disc, foil) {
    const [w, b] = lens(), bend = (u, v) => LENS[0] + LENS[1] * ((u * w / b / 2) ** 2 + (v / 2) ** 2), pos = (u, v, z) => { const k = bend(u, v); return M.add(M.add(M.add(e.cam, e.fwd, z), e.right, u * k * z * w), e.up, v * k * z * b); }, items = [], lamps = [];
    /** A disc at u, v, half its size s. turn: 0 shows the rim, 1 the face. */
    const hang = (x, u, v, s, turn = 1, more = 1, spin = 0) => { const z = HAND / (s * b * bend(u, v)), p = pos(u, v, z), f = M.norm(M.add(M.add([0, 0, 0], M.norm(M.sub(p, e.cam)), 1 - turn), e.fwd, turn)), o = M.norm(M.cross(e.right, f)), a = turn * Math.PI / 2 * 0.985 + 0.02 - tilt[1] * more * turn, y = -tilt[0] * more * turn; let n = M.add(M.add([0, 0, 0], o, Math.cos(a)), f, -Math.sin(a)), r = e.right; n = M.add(M.add([0, 0, 0], n, Math.cos(y)), r, Math.sin(y)); r = M.norm(M.cross(n, M.cross(r, n))); const d = M.cross(r, n), c = Math.cos(spin), g = Math.sin(spin); items.push({ front: 1, held: 1, shadow: false, ...disc(x), m: M.model(M.add(M.add([0, 0, 0], r, c), d, g), n, M.add(M.add([0, 0, 0], d, c), r, -g), p), gy: -99, color: [1, 1, 1] }); return p; };
    const glow = (p, hex, k, far = 0.32) => { if (k > 0.01) lamps.push({ p: M.add(M.add(p, e.fwd, far), e.up, 0.12), r: 1.6, c: lin(hex).map((v) => (v + 0.04) * k / e.pre) }); }, fill = (q) => { const k = q * (1 + 5 * e.night) / e.pre; lamps.push({ p: M.add(M.add(e.cam, e.up, 0.35), e.right, -0.25), r: 2.5, c: [k, k * 0.97, k * 0.9] }); }, [mu, mv, ms] = main();
    let veil = [0.3, 0.55], tone = '#14181f', line = null;
    if (kind === 'choose') {
      veil = [0.35, 0.7]; if (!$('#shPick').hidden) list.forEach((k, i) => { const q = $('#shPick').children[i]?.getBoundingClientRect(); if (!q) return; const room = q.height - 30, s = room / innerHeight * (0.78 + 0.14 * lift[i]), u = (q.left + q.width / 2) / innerWidth * 2 - 1, v = 1 - (q.top + room / 2) / innerHeight * 2, z = 0.17 / (s * b * bend(u, v)), a = (i === at ? tilt[0] * 0.5 : 0) + 0.06 * Math.sin(i * 2.4), rr = M.add(M.add([0, 0, 0], e.right, Math.cos(a)), e.fwd, Math.sin(a)); items.push({ front: 1, held: 1, shadow: false, ...foil(k), m: M.model(rr, e.up, M.cross(rr, e.up), pos(u, v, z)), gy: -99, tear: [0, 0, 0, 1] }); }); fill(0.4);
    } else if (!op) {
      veil = kind === 'demo' ? [0.12, 0.6] : [0.1, 0.62]; const rows = $('#shPick').children; list.forEach((x, i) => { const l = lift[i], q = rows[i]?.getBoundingClientRect(), d = q && parseFloat(getComputedStyle(rows[i]).paddingTop) - 6, su = q ? (q.left + q.width / 2) / innerWidth * 2 - 1 : mu, sv = q ? 1 - (q.top + d / 2) / innerHeight * 2 : mv, ss = q ? d / innerHeight : ms; hang(x, su + (mu - su) * l, sv + (mv - sv) * l, ss + (ms - ss) * l, 1, l); }); fill(0.35);
    } else {
      const o = op.pose(), sealed = pack.kind !== 'legend' && o.pack.out < 1 && (o.phase === 'sealed' || o.phase === 'burst' || (o.phase === 'rise' && op.k === 0 && pack.open && !pack.seen)), r = RARITY[op.rank]; veil = [0.35 + 0.55 * o.dark, 0.6 + 0.36 * o.dark]; tone = o.phase === 'done' ? '#14181f' : r.veil;
      if (o.phase === 'sealed' || o.phase === 'burst') pack.seen = false; if (sealed && o.pack.out < 1) { const s = share(0.66, tall() ? 0.36 : 0.48) * 0.17 / 0.13 * (0.13 / 0.17), z = 0.13 / (s * b), shake = o.strain * 0.012 * Math.sin(t * 47), a = tilt[0] * 0.5 + o.tear * 0.12 + shake, c = Math.cos(a), g = Math.sin(a), rr = M.add(M.add([0, 0, 0], e.right, c), e.fwd, g), nn = M.cross(rr, e.up), p = pos(mu, tall() ? 0.12 : 0.02, z); const q = M.add(M.add(p, e.up, -0.62 * o.pack.out ** 2), e.fwd, -0.02 * o.tear); items.push({ front: 1, held: 1, shadow: false, ...foil(pack.kind), m: M.model(rr, e.up, nn, q), gy: -99, tear: [o.tear * 1.04, Math.min(1, o.tear * 0.5 + o.pack.out * 2), 6 * Math.min(1, o.tear * 1.5), 1] }); glow(M.add(q, e.up, 0.1), r.veil === '#1c1814' ? '#ffd9a0' : r.tag, o.tear * 0.8, 0.12); }
      if (o.disc) {
        const x = list[o.k], c = x.r === 2 ? lookOf(x).foil : x.r === 3 ? lookOf(x).mix[1] : x.r === 4 ? '#e9f2ff' : '#ffe2b8', d = o.disc; let p;
        if (d.fly < 1) { // out of the woods: far, small and flat, then into the hand, where it turns its face
          const u = d.fly, w = 1 - (1 - u) ** 2.2, s = 0.0045 + (ms - 0.0045) * w ** 5, turn = Math.max(0, (u - 0.8) / 0.2), arc = Math.sin(Math.PI * Math.min(1, w * 1.05)); p = hang(x, mu + 0.75 * (1 - w) - 0.35 * arc * (1 - u), mv - 0.34 * (1 - w) + 0.28 * arc * (1 - w), s, turn * turn * (3 - 2 * turn), 0.4, (1 - u) * 26 * (1 - turn)); trail.push([p[0], p[1], p[2]]); if (trail.length > 90) trail.shift(); line = { trail, strands: lookOf(x).trail, fat: 2.5, hide: { p, r: HAND, flat: Math.max(0.12, turn) } }; veil = [0.45, 0.45]; glow(p, '#dfe9ff', 0.9);
        } else { const s = ms * (0.55 + 0.45 * d.up) * (1 - 0.3 * d.gone); p = hang(x, mu + 1.9 * d.gone * d.gone, mv - 1.5 * (1 - d.up), s, d.turn, 1, 0); const hint = o.phase === 'rise' || o.phase === 'edge' || o.phase === 'over'; glow(p, c, (x.r === 3 ? 2.6 : x.r === 2 ? 1.2 : x.r === 4 ? 1.6 : 0.5) * (hint ? 1 : 0.6) * d.up * (1 - d.gone)); }
        fill(0.35 + (x.r > 2 ? 0.25 : 0));
      }
      if (o.phase === 'done') { list.forEach((x, i) => { const [u, v, , s] = spot(i); hang(x, u, v, s, 1, i === list.length - 1 ? 1 : 0.6); }); veil = [0.25, 0.7]; fill(0.4); }
    }
    if (scene && op && ['hush', 'fly'].includes(op.phase)) veil = [0.04, 0.62]; // the moment is told by the light of the park, so it stays visible
    return { items, lamps, line, veil: { c: lin(tone), k: veil.map((v) => v * dim), way: tall() ? [0, -1] : [1, 0] } };
  }
  return api;
}
/** The three starters as they lie before a new player. */
export const starters = () => STARTERS.map((id, i) => ({ ...copy(id, 0, () => 0.4), g: 175, p: 'tough', color: ['#ff5a36', '#35b5ff', '#ffd21f'][i] }));
