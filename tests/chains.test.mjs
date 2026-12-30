// What the slack chains catch, and where a caught disc comes to rest.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as C from '../site/course/js/course.js'; import { BASKET, drape, params, Throw } from '../site/course/js/sim.js'; import { loadDiscs, byId } from '../site/course/js/discs.js';
globalThis.fetch = async () => ({ text: async () => readFileSync(new URL('../site/course/data/discs.csv', import.meta.url), 'utf8') }); await loadDiscs(); C.setHole(5);
const h = C.hole, B = h.basket, by = C.ground(...B), disc = { disc: byId.get('MVP|Ion'), g: 174 };
/** 200 level throws from 1 m before the basket, from all sides: speed, sideways offset from the pole and height in metres. */
const at = (speed, off, y) => Array.from({ length: 200 }, (_, i) => { const a = i * 2.4; return new Throw({ ...params({ arm: 20 }, { type: 'putt', disc, yaw: a, hyzer: 0, launch: 0, nose: 0, power: 1 }, [B[0] - Math.cos(a) - Math.sin(a) * off, B[1] - Math.sin(a) + Math.cos(a) * off]), y: by + y, speed, hole: h, seed: i * 7 + 1, open: true }); }), share = (l) => l.filter((t) => t.run().holed).length / l.length;

test('chains hang slack: wide until low down, still gathered above the tray', () => { for (let y = 1.3; y > 0.72; y -= 0.05) assert.ok(drape(y) > drape(y - 0.05)); assert.ok(drape(1.0) > 0.8 * drape(1.35) && drape(0.85) > 2 * BASKET.gather); });
test('a putt stays, a graze or a hard throw only sometimes, and what misses the chains never does', () => {
  assert.ok(share(at(8, 0.05, 1.1)) > 0.97); assert.ok(share(at(8, 0.2, 1.1)) > 0.9); const graze = share(at(8, 0.3, 1.1)), hard = share(at(20, 0.05, 1.1)); assert.ok(graze > 0.2 && graze < 0.7, `graze ${graze}`); assert.ok(hard > 0.3 && hard < 0.75, `hard ${hard}`);
  assert.equal(share(at(8, 0.45, 1.1)), 0); assert.equal(share(at(8, 0.05, 1.6)), 0);
});
test('a caught disc glides to rest on the tray, clear of the pole and the rim', () => { for (const t of [...at(8, 0.1, 1.1), ...at(8, 0.2, 0.9)]) { let far = 0, p = null; while (t.step()) { if (p) far = Math.max(far, Math.hypot(t.s[0] - p[0], t.s[1] - p[1], t.s[2] - p[2])); p = t.holed ? [...t.s.slice(0, 3)] : null; } if (!t.holed) continue; const d = Math.hypot(t.s[0] - B[0], t.s[2] - B[1]), r = t.b.r; assert.ok(d - r > BASKET.pole && d + r < BASKET.r, `${d}`); assert.ok(Math.abs(t.s[1] - by - BASKET.tray) < 0.035); assert.ok(far < 0.04, `jumps ${far}`); } });
