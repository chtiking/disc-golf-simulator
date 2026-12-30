// The first set: 60 molds, 15 for each kind of pack. No two of them fly alike: tests/packs.test.mjs measures it. The other molds wait for later sets and are all there in practice.
const of = (brand, ...names) => names.map((n) => `${brand}|${n}`);
export const SET = {
  woods: [...of('Discraft', 'Buzzz'), ...of('Axiom', 'Hex', 'Crave', 'Paradox'), ...of('Innova', 'Mako3', 'Roc', 'Leopard', 'Stingray'), ...of('MVP', 'Reactor', 'Signal'), ...of('Latitude 64', 'River', 'Fuse', 'Diamond'), ...of('Westside', 'Underworld'), ...of('Discmania', 'FD')],
  distance: [...of('Innova', 'Destroyer', 'Wraith', 'Valkyrie', 'Boss', 'Shryke', 'Mamba', 'Sidewinder'), ...of('Discraft', 'Hades', 'Undertaker'), ...of('MVP', 'Octane', 'Wave', 'Dimension'), ...of('Kastaplast', 'Falk'), ...of('Dynamic Discs', 'Contender'), ...of('Løft Discs', 'Bohrium')],
  wind: [...of('Innova', 'Firebird', 'Gator', 'TeeBird', 'Thunderbird', 'Monster', 'XCaliber'), ...of('Discraft', 'Drone', 'Raptor', 'Force', 'Malta'), ...of('MVP', 'Resistor', 'Deflector', 'Volt'), ...of('Dynamic Discs', 'Felon'), ...of('Discmania', 'PD')],
  short: [...of('Innova', 'Aviar', 'Polecat', 'Pig'), ...of('Axiom', 'Envy', 'Proxy'), ...of('Discraft', 'Luna', 'Fierce', 'Challenger', 'Zone'), ...of('Kastaplast', 'Berg'), ...of('Dynamic Discs', 'Judge', 'Sockibomb Slammer'), ...of('Latitude 64', 'Pure', 'Dagger'), ...of('Streamline', 'Pilot')],
};
/** The bag everybody gets for the daily challenge: a disc for each kind of throw, all of them from the set. */
export const LOAN = ['Axiom|Proxy', 'Axiom|Envy', 'Axiom|Hex', 'MVP|Signal', 'Innova|TeeBird', 'Innova|Firebird', 'Innova|Sidewinder', 'Innova|Destroyer'];
