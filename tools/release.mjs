// node tools/release.mjs <folder> <live> [preview]    builds what GitHub Pages serves. live and preview are branches or commits, "." is the working tree.
// Code goes to r/<version>/ and every picture and data file to a/<its own hash>/. So a page never mixes two releases, a page that is still
// open finds its files after the next release, and nobody loads a file again that has not changed. The preview sits in preview/ and has its own save.
import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { basename, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url)), [out, live, preview] = process.argv.slice(2), FIRST = 'f21eb97'; // FIRST: the last release from before there were folders
if (!live) throw new Error('usage: node tools/release.mjs <folder> <live> [preview]'); if (existsSync(out) && readdirSync(out).length) throw new Error(`${out} is not empty`);
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1 << 30 }), put = (f, b) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, b); }, once = (s, a, b) => { if (s.split(a).length !== 2) throw new Error(`expected one ${a}`); return s.replace(a, () => b); };
function take(v) { if (v === '.') return { dir: join(root, 'site'), id: '0000000000' }; let id; for (const from of ['origin/', '']) try { id ||= execFileSync('git', ['rev-parse', '--verify', '--short=10', `${from}${v}^{commit}`], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a branch over there */ } if (!id) throw new Error(`no version ${v}`); const dir = mkdtempSync(join(tmpdir(), 'site-')); execFileSync('tar', ['-x', '-C', dir], { input: git('archive', id, 'site') }); return { dir: join(dir, 'site'), id }; }
/** Stores the files of a version. False when it is from before there were folders. */
function store({ dir, id }) {
  if (!existsSync(join(dir, 'course/js/files.js'))) return false; const at = {}, to = join(out, 'r', id);
  for (const f of readdirSync(join(dir, 'course'), { recursive: true })) if (/^(data|tex)\//.test(f) && statSync(join(dir, 'course', f)).isFile()) { const b = readFileSync(join(dir, 'course', f)), p = `a/${createHash('sha256').update(b).digest('hex').slice(0, 12)}/${basename(f)}`; put(join(out, p), b); at[f] = `../../../${p}`; }
  for (const d of ['course/js', 'range/js', 'range/data', 'range/tex']) cpSync(join(dir, d), join(to, d), { recursive: true }); const f = join(to, 'course/js/files.js'); writeFileSync(f, once(readFileSync(f, 'utf8'), 'const AT = {};', `const AT = ${JSON.stringify(at)};`)); return true;
}
function publish(v, to = '') {
  const own = store(v); cpSync(v.dir, join(out, to), { recursive: true, filter: (f) => !own || !/^(course|range)\/(js|data|tex)$/.test(f.slice(v.dir.length + 1)) });
  for (const p of ['course', 'range']) { const f = join(out, to, p, 'index.html'); let s = readFileSync(f, 'utf8'); if (own) s = once(s, 'src="js/', `src="${to ? '../../' : '../'}r/${v.id}/${p}/js/`); if (to) s = once(s, '<title>', '<meta name="robots" content="noindex"><title>Preview: '); writeFileSync(f, s); }
}
publish(take(live)); if (preview) publish(take(preview), 'preview');
if (process.env.PAGE_URL) { // what is live now stays for the pages that are open
  const r = await fetch(new URL('course/', process.env.PAGE_URL)); if (!r.ok) throw new Error(`the live page answers ${r.status}`); const id = (await r.text()).match(/\/r\/([0-9a-f]{10})\//)?.[1];
  if (id) store(take(id)); else { const v = take(FIRST); for (const d of ['js', 'data', 'tex']) cpSync(join(v.dir, 'course', d), join(out, 'course', d), { recursive: true, force: false }); } console.log('kept', id || FIRST);
}
console.log('built', out);
