// The skips stay where they were tuned. When you replace an estimate with a measurement, this is what goes red first.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../site/range/js/calibrate.js'; import { TARGETS } from '../site/range/js/tune.js';
test('every lawn case is inside its range', () => { const r = C.check(); console.log(C.text(r)); for (const c of r.cases) assert.ok(c.ok, `${c.name}: ${c.off.join(', ')}`); });
test('discs behave the way players describe', () => { for (const b of C.behaviours()) assert.ok(b.ok, `${b.says} (${b.who}): ${b.saw}`); });
test('the five discs fly in the order and shape of the charts', () => { for (const f of C.flights().rows) assert.ok(f.ok, `${f.name}: ${(f.off * 100).toFixed(0)}% off`); });
test('every target says whether it is an estimate or measured', () => { for (const c of TARGETS.cases) { assert.ok(['estimate', 'measured'].includes(c.basis), c.id); assert.ok(c.source, c.id); assert.ok(c.total[0] <= c.total[1] && c.total[1] <= c.total[2], c.id); } });
test('measured throws become a target', () => { const m = C.measured({ name: 'Home lawn', surface: 'Short grass', wet: 0.05, firm: 0.7, length: 25, metres: [9.5, 7.9, 8.2] }); assert.deepEqual(m.total, [7.9, 8.2, 9.5]); assert.equal(m.basis, 'measured'); });
