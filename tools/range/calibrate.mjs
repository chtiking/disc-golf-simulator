// npm run calibrate            checks every case, the players' behaviours and the flights, and writes data/calibration.json
// npm run calibrate -- --fit   also searches for better lawn values and prints them; it never edits tune.js by itself
import { writeFileSync } from 'node:fs';
import * as C from '../../site/range/js/calibrate.js';
if (process.argv.includes('--fit')) { const r = await C.fit({ say: (s) => console.log(`round ${s.round}/${s.rounds}  ${s.knob} = ${+s.value.toPrecision(3)}  miss ${s.miss.toFixed(2)}`) }); console.log('\nPut these in js/tune.js if you agree with them:'); for (const c of r.changed) console.log(`  ${c.knob}: ${c.from} -> ${c.to}`); console.log(); }
const rep = C.check(), be = C.behaviours(), fl = C.flights(), thin = ({ got, ...c }) => ({ ...c, got: Object.fromEntries(Object.entries(got).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 100) / 100 : v])) });
console.log(C.text(rep) + '\n'); for (const b of be) console.log(`${b.ok ? 'ok  ' : 'OFF '} ${b.says} (${b.who}): ${b.saw}`); console.log(); for (const r of fl.rows) console.log(`${r.ok ? 'ok  ' : 'OFF '} ${r.name.padEnd(10)} flies ${r.ours.toFixed(0)} ft, chart ${r.chart} ft, ${(r.off * 100).toFixed(0)}% off the common factor ${fl.factor.toFixed(2)}`);
writeFileSync(new URL('../../site/range/data/calibration.json', import.meta.url), JSON.stringify({ rep: { throws: rep.throws, cases: rep.cases.map(thin) }, behaviours: be, flights: fl }));
const bad = rep.cases.filter((c) => !c.ok).length + be.filter((b) => !b.ok).length + fl.rows.filter((r) => !r.ok).length; console.log(bad ? `\n${bad} checks are off` : '\nEverything is inside its range'); process.exitCode = bad ? 1 : 0;
