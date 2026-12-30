// Official stamps.   node tools/stamps.mjs                    lists them and what their records still miss
//                    node tools/stamps.mjs remove "<brand>"   takes away every stamp of a brand, records and files. Players keep their discs, which show our own print again.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { missing } from '../site/course/js/stamps.js';
const [what, brand, dir = fileURLToPath(new URL('../site/course/data/stamps', import.meta.url))] = process.argv.slice(2), file = join(dir, 'stamps.json'), all = JSON.parse(readFileSync(file));
if (what === 'remove') { if (!brand) throw new Error('which brand?'); const gone = all.filter((r) => r.brand === brand); for (const r of gone) if (r.file) rmSync(join(dir, r.file), { force: true }); writeFileSync(file, JSON.stringify(all.filter((r) => r.brand !== brand), null, 2) + '\n'); console.log(`${gone.length} removed`); }
else for (const r of all) { const m = missing(r); console.log(`${r.brand}, ${r.mold}, ${r.edition}: ${m.length ? `not shown, still needs ${m.join(', ')}` : 'complete'}`); }
