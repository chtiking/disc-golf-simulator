import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as K from '../site/range/js/skip.js'; import { SURFACES } from '../site/range/js/tune.js';
const on = (name, wet, o = {}) => K.makeGround([{ name, wet }], o);
/** The published table, one disc at a time so the two run side by side. */
export const bits = (n) => test(`the same throw gives the same bits as the published table: ${n}`, () => { const T = JSON.parse(readFileSync(new URL('../site/range/data/proof.json', import.meta.url))); { const q = K.makeDisc(n, { plastic: n === 'Judge' ? 'Base' : 'Premium' }), a = K.aim(q, T.shot); for (const g of Object.keys(SURFACES)) for (const w of [0, 1]) assert.equal(K.print(K.simulate(q, on(g, w, { spot: 0 }), a)), T.cells[[n, g, w]].print, `${n} on ${g} at ${w}: run "npm run proof" if you changed the physics on purpose`); } });
