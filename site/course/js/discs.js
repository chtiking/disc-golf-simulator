// Disc catalogue: flight numbers (Try Discs), PDGA dimensions and fitted aerodynamics.
import { fly } from './physics.js';
import { get } from './files.js';
export const TYPES = ['Putter', 'Midrange', 'Fairway driver', 'Distance driver'];
export const typeOf = (d) => TYPES[d.speed < 4 ? 0 : d.speed < 6.5 ? 1 : d.speed < 9.5 ? 2 : 3];
export const COLORS = ['#ff5a36', '#ffd21f', '#35b5ff', '#ff4fa3', '#8be04e', '#ffffff', '#b06bff', '#ff9d2e', '#19c9b0', '#e8323c'];
export let discs = [], byId = new Map();
export async function loadDiscs(url) {
  const [head, ...rows] = (await (await get(url)).text()).trim().split('\n'), k = head.split(',');
  discs = rows.map((l) => { const v = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')), o = {}; k.forEach((q, i) => { o[q] = i < 2 || q === 'id' ? v[i] : +v[i]; }); o.id ||= o.brand + '|' + o.name; /* a mold that has to be called something else keeps what saves and bags know it by in a column id */ o.find = (o.brand + ' ' + o.name).toLowerCase(); return o; });
  byId = new Map(discs.map((d) => [d.id, d])); return discs;
}
export const BAGS = {
  MVP: ['MVP|Octane', 'MVP|Wave', 'MVP|Photon', 'MVP|Tesla', 'MVP|Volt', 'MVP|Terra', 'MVP|Servo', 'MVP|Relay', 'MVP|Reactor', 'MVP|Matrix', 'MVP|Uplink', 'MVP|Deflector', 'MVP|Entropy', 'MVP|Atom', 'MVP|Ion'],
  'All-round': ['Innova|Destroyer', 'Innova|Wraith', 'Discraft|Force', 'Innova|Firebird', 'Discraft|Undertaker', 'Innova|TeeBird', 'Kastaplast|Falk', 'Latitude 64|River', 'Axiom|Hex', 'Discraft|Buzzz', 'Innova|Roc3', 'Discraft|Zone', 'Kastaplast|Berg', 'Kastaplast|Reko', 'Innova|Aviar'],
  Beginner: ['Latitude 64|Diamond', 'Innova|Leopard', 'Dynamic Discs|Maverick', 'Latitude 64|River', 'Innova|Leopard3', 'Discraft|Buzzz SS', 'Discraft|Buzzz', 'Axiom|Hex', 'Westside|Harp', 'Dynamic Discs|Judge', 'Latitude 64|Pure', 'Innova|Aviar'],
  'Windy day': ['Innova|Destroyer', 'Westside|King', 'Discraft|Nuke OS', 'Discraft|Force', 'Dynamic Discs|Enforcer', 'Innova|Firebird', 'Discmania|PD', 'Latitude 64|Explorer', 'Kastaplast|Kaxe', 'Innova|Roc3', 'Dynamic Discs|Justice', 'Westside|Harp', 'Discraft|Zone', 'Kastaplast|Berg', 'Innova|AviarX3'],
  Nordic: ['Løft Discs|Bohrium', 'Løft Discs|Titanium', 'Løft Discs|Xenon', 'Løft Discs|Silicon', 'Løft Discs|Neon', 'Løft Discs|Hydrogen', 'Kastaplast|Stal', 'Latitude 64|Grace', 'Kastaplast|Rask', 'Kastaplast|Falk', 'Kastaplast|Lots', 'Kastaplast|Kaxe', 'Westside|Harp', 'Kastaplast|Berg', 'Kastaplast|Reko'],
};
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const entry = (id) => ({ id, g: Math.min(byId.get(id).maxg, byId.get(id).speed < 5 ? 174 : 173), color: COLORS[hash(id) % COLORS.length], p: 'tough', w: 0 });
export const presetBag = (n = 'MVP') => BAGS[n].filter((id) => byId.has(id)).slice(0, 15).map(entry);
const memo = new Map();
/** Flat backhand on open ground at a player's arm speed: used for the chart and to pick a disc. */
export function chart(d, arm, g) { const k = [d.id, d.cm0.toFixed(5), arm.toFixed(1), g].join(); let r = memo.get(k); if (!r) { if (memo.size > 3000) memo.clear(); r = fly(d, { speed: arm * (0.9 + 0.1 * Math.min(1, d.speed / 9)), grams: g, dt: 1 / 60 }); memo.set(k, r); } return r; }
