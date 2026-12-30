// Official stamps. Each is a file and a record in data/stamps/, and needs no code. Without a complete record it does not appear anywhere.
import { get } from './files.js';
/** What a record has to say before its stamp may be seen. */
export const NEEDS = ['id', 'brand', 'mold', 'edition', 'artist', 'permission.by', 'permission.date', 'permission.covers', 'credit', 'link', 'file'];
/** An id the save can hold, a file in this folder, and a link with somewhere to go, or a word on why there is none. */
const OK = { id: /^[\w-]{1,40}$/, file: /^([\w-]+\/)*[\w-]+\.(svg|png)$/, link: /^(https:\/\/[\w-]+(\.[\w-]+)+(\/\S*)?|(?!\w+:).+)$/ };
/** What is still missing in a record, or cannot be used. */
export const missing = (r) => NEEDS.filter((k) => { const v = k.split('.').reduce((o, n) => o?.[n], r); return typeof v !== 'string' || !v.trim() || (OK[k] && !OK[k].test(v)); });
export let stamps = [];
export async function loadStamps() { stamps = JSON.parse(await (await get('data/stamps/stamps.json')).text()).filter((r) => !missing(r).length); return stamps; }
/** The official stamps a mold can carry. */
export const stampsFor = (d) => stamps.filter((r) => r.brand === d.brand && r.mold === d.name), stampOf = (x) => (x.st && stamps.find((r) => r.id === x.st)) || null;
const kept = new Map();
/** The picture of a stamp, once it is here. Until then null, and the disc shows our own print. */
export function stampImage(r, then) {
  const k = kept.get(r.id); if (k) return k.img || (then && !k.lost && k.wait.push(then), null); const it = { img: null, wait: then ? [then] : [] }; kept.set(r.id, it);
  get(`data/stamps/${r.file}`).then((q) => q.blob()).then(async (b) => { const i = new Image(), u = URL.createObjectURL(/svg$/.test(r.file) ? new Blob([b], { type: 'image/svg+xml' }) : b); i.src = u; await i.decode(); it.img = i; it.wait.forEach((f) => f()); }).catch(() => { it.lost = true; it.wait = []; }); return null;
}
