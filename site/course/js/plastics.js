// What a disc is moulded from, and how it changes with use. The flight model gets a slightly different disc, nothing else: no bonus is added anywhere.
// Every number here is an estimate. Players agree on the direction, nobody has published the size.
import { byId } from './discs.js';
/** stable: added to the pitching moment, 0.004 is about one step in the printed numbers. slick: share of a wet disc's trouble it keeps. wear: how fast hits round it off. */
export const PLASTICS = {
  base: { name: 'Base', says: 'Soft. The best grip in rain, flies a touch straighter, and wears quickly.', stable: -0.001, slick: 0.65, wear: 1 },
  tough: { name: 'Premium', says: 'Firm and steady. Good grip, wears slowly.', stable: 0, slick: 0.9, wear: 0.25 },
  clear: { name: 'Clear', says: 'Hard. Holds its line in wind, slips when wet, hardly wears.', stable: 0.0015, slick: 1.2, wear: 0.1 },
};
const ROUNDED = -0.004; // what a worn-out disc has lost: it turns more and fades less
/** A disc from the bag as it flies today: { disc, g, slick }. x: { id, g, p: plastic, w: wear from 0 to 1 }. */
export function inHand(x) { const d = byId.get(x.id), p = PLASTICS[x.p] || PLASTICS.tough, shift = p.stable + ROUNDED * (x.w || 0); return { disc: shift ? { ...d, cm0: d.cm0 + shift } : d, g: x.g, slick: p.slick }; }
/** Wear after a throw. Trees hurt most, then tarmac, then lawn. events: what the throw hit, v: how fast in m/s. */
export const knocks = (events) => events.reduce((s, e) => s + ({ trunk: 0.02, planks: 0.02, bench: 0.02, hard: 0.012, ground: 0.003, band: 0.01, pole: 0.01 }[e.type] || 0) * (e.v / 12) ** 2, 0);
export const worn = (x, hits) => { const w = x.w || 0; return w + (1 - w) * Math.min(0.2, hits * (PLASTICS[x.p] || PLASTICS.tough).wear); };
/** Weight, and the plastic where it is not the usual one. */
export const madeOf = (x) => `${x.g} g${x.p && x.p !== 'tough' ? `, ${PLASTICS[x.p].name.toLowerCase()}` : ''}`;
export const wearName = (w = 0) => (w < 0.08 ? 'As new' : w < 0.3 ? 'Broken in' : w < 0.6 ? 'Worn' : 'Well worn');
