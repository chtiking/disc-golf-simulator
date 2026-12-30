import test from 'node:test'; import assert from 'node:assert/strict'; import * as C from '../site/range/js/calibrate.js';
test('discs behave the way players describe', () => { for (const b of C.behaviours()) assert.ok(b.ok, `${b.says} (${b.who}): ${b.saw}`); });
