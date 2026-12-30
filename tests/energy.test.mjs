import test from 'node:test'; import assert from 'node:assert/strict';
import * as K from '../site/range/js/skip.js'; import { SURFACES } from '../site/range/js/tune.js';
const d = K.makeDisc('Destroyer'), s = K.aim(d, { speed: 11.7, rpm: 970, hyzer: 27, nose: -5, down: 15, height: 4 }), on = (name, wet, o = {}) => K.makeGround([{ name, wet }], o);
test('energy never rises', () => { for (const n in SURFACES) for (const w of [0, 0.5, 1]) { let e = Infinity, up = 0; K.simulate(d, on(n, w, { flat: true }), s, { watch: (q) => { const v = K.energy(q, d); if (v > e) up += v - e; e = v; } }); assert.ok(up < 0.02, `${n} ${w}: ${up.toFixed(4)} J`); } });
