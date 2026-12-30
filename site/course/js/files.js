// Every picture and data file of the game comes through here, from the release this module belongs to: tools/release.mjs fills in AT.
const HERE = new URL('../', import.meta.url), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const AT = {};
/** Where a file of this release is, for style sheets. */
export const where = (name) => new URL(AT[name] || name, HERE).href;
/** Asks twice, then says which file is missing. */
export async function get(name) { for (let again = false; ; again = true) { try { const r = await fetch(where(name)); if (r.ok === false) throw new Error(`${r.status}`); return r; } catch { if (again) throw Object.assign(new Error(name), { missing: true }); await nap(700); } } }
