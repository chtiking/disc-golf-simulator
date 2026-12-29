// EVERY NUMBER THE GROUND PHYSICS USES. Change anything here; nothing else needs touching.
// The tag after each block says where a number comes from:
//   [P] published measurement   [D] derived from a published one   [E] my estimate, please tune
// Units: SI unless the name says otherwise (kPa, mm, g, deg).

export const DISCS = {
  // dia, height, rimDepth, rim (cm): PDGA certification sheet [P]. cd0, cl0, cm0, cma: fitted to the flight numbers [D].
  // nose: height of the parting line above the bottom of the rim, cm [E: from photos of cut discs]
  // edge: radius of the leading edge when new, mm [E; the PDGA minimum is 1.6 P]
  // flat: width of the flat under the rim, cm [E]   bead: how far the bead sticks out, mm [E]   dome: extra height at the centre, cm [E]
  Destroyer: { kind: 'Distance driver', brand: 'Innova', dia: 21.1, height: 1.4, rimDepth: 1.2, rim: 2.2, nose: 0.68, edge: 1.8, flat: 0.45, bead: 0, dome: 0.25, grams: 175, cd0: 0.048, cl0: 0.085, cm0: -0.00532, cma: 0.1916 },
  TeeBird: { kind: 'Fairway driver', brand: 'Innova', dia: 21.2, height: 1.5, rimDepth: 1.1, rim: 1.7, nose: 0.76, edge: 2.1, flat: 0.42, bead: 0, dome: 0.25, grams: 175, cd0: 0.0644, cl0: 0.085, cm0: -0.00804, cma: 0.1846 },
  Buzzz: { kind: 'Midrange', brand: 'Discraft', dia: 21.7, height: 1.9, rimDepth: 1.3, rim: 1.2, nose: 0.86, edge: 3.2, flat: 0.38, bead: 0, dome: 0.3, grams: 177, cd0: 0.0712, cl0: 0.075, cm0: -0.01432, cma: 0.2199 },
  Judge: { kind: 'Beaded putter', brand: 'Dynamic Discs', dia: 21.2, height: 2.0, rimDepth: 1.5, rim: 1.1, nose: 1.02, edge: 4.6, flat: 0.42, bead: 1.6, dome: 0.3, grams: 174, cd0: 0.0797, cl0: 0.075, cm0: -0.01347, cma: 0.1661 },
  Warden: { kind: 'Beadless putter', brand: 'Dynamic Discs', dia: 21.2, height: 2.0, rimDepth: 1.5, rim: 1.1, nose: 1.02, edge: 4.6, flat: 0.42, bead: 0, dome: 0.3, grams: 174, cd0: 0.0804, cl0: 0.075, cm0: -0.01625, cma: 0.1902 },
};

// flex: load a rim takes per metre of edge and metre of bend, MN/m2 [E; the PDGA flex test caps the whole disc at 12.3 kg P]
// rebound: share of speed the plastic itself gives back [E]   grip: friction compared with premium plastic [E]
// wearRate: how fast the edge rounds off compared with premium [E]
export const PLASTICS = {
  Premium: { flex: 1.25, rebound: 0.5, grip: 1.0, wearRate: 1 },
  Base: { flex: 0.9, rebound: 0.38, grip: 1.25, wearRate: 2.5 },
  Soft: { flex: 0.6, rebound: 0.3, grip: 1.45, wearRate: 1.6 },
};
// What a fully beaten disc (wear = 1) has gained or lost. [E]
export const WEAR = { edge: 1.7 /* mm rounder */, nose: -0.07 /* cm lower parting line */, grip: 0.16 /* burrs */, cm0: -0.006 /* turns more */, cd0: 0.004 };

// GROUND. strength: pressure at which the soil gives way under the rim, kPa. stiff: kPa per mm before that.
// rebound: share of speed the ground returns. mu: dry friction against premium plastic.
// slick: lowest friction as a share of dry; slickAt: wetness where that happens; soakedMu: share when soaked.
// soften: how much strength is lost when soaked (0..1); softAt: wetness where half of that is lost.
// firmDamp: extra strength when damp. pond: standing water when soaked, mm; pondAt: wetness where it starts to stand.
// deep: kPa of extra strength per mm of depth. rho: density of what must be thrown aside, kg/m3. stick: suction and shear of wet soil on plastic, kPa.
// bump: rms height of small bumps, mm; wave: their size, cm. swell: rms of broad unevenness, mm (size about 1 m).
// cover: height of what lies on top, mm; coverLoad: kPa it holds when pressed flat; mat: share of its height it loses when wet. coverDrag: kg/m3 it feels like at speed; coverMu.
// stalk: share of that drag which only pushes back and never lifts (upright blades).
// roll: rolling loss, as a share of the disc's radius that the support sits ahead.
// least: moisture it never drops below; the wetness slider starts from there.
// dryHalf: minutes to lose half its water on a mild, breezy day.   cling: grams of dirt a wet contact can leave on the disc.
export const SURFACES = {
  'Short grass': { strength: 340, stiff: 260, rebound: 0.26, mu: 0.4, slick: 0.84, slickAt: 0.42, soakedMu: 0.75, soften: 0.985, softAt: 0.5, firmDamp: 0, pond: 4, pondAt: 0.88, deep: 12, rho: 1500, stick: 2, bump: 1.6, wave: 9, swell: 4, cover: 24, coverLoad: 5, coverDrag: 5, coverMu: 0.4, roll: 0.07, mat: 0.2, stalk: 1, soil: 1, dryHalf: 70, cling: 2 },
  'Long grass': { strength: 300, stiff: 200, rebound: 0.2, mu: 0.62, slick: 0.85, slickAt: 0.45, soakedMu: 0.9, soften: 0.95, softAt: 0.52, firmDamp: 0, pond: 8, pondAt: 0.88, deep: 12, rho: 1500, stick: 2, bump: 4, wave: 12, swell: 7, cover: 130, coverLoad: 0.7, coverDrag: 26, coverMu: 0.5, roll: 0.15, mat: 0.1, stalk: 0.95, soil: 1, dryHalf: 150, cling: 2 },
  'Packed dirt': { strength: 1900, stiff: 1500, rebound: 0.4, mu: 0.52, slick: 0.55, slickAt: 0.55, soakedMu: 0.6, soften: 0.985, softAt: 0.55, firmDamp: 0, pond: 8, pondAt: 0.84, deep: 20, rho: 1700, stick: 3, bump: 1.1, wave: 7, swell: 3, cover: 0, coverLoad: 0, coverDrag: 0, coverMu: 0.3, roll: 0.025, mat: 0, soil: 1, dryHalf: 45, cling: 4 },
  Mud: { strength: 22, stiff: 20, rebound: 0.1, mu: 0.6, slick: 0.5, slickAt: 0.6, soakedMu: 0.5, soften: 0.85, softAt: 0.4, firmDamp: 0, pond: 8, pondAt: 0.75, deep: 0.7, rho: 1700, stick: 4.5, bump: 4, wave: 11, swell: 6, cover: 0, coverLoad: 0, coverDrag: 0, coverMu: 0.3, roll: 0.15, mat: 0, least: 0.3, soil: 1, dryHalf: 260, cling: 9 },
  'Artificial turf': { strength: 600, stiff: 180, rebound: 0.3, mu: 0.72, slick: 0.6, slickAt: 0.6, soakedMu: 0.64, soften: 0.05, softAt: 0.8, firmDamp: 0, pond: 2, pondAt: 0.93, deep: 30, rho: 900, stick: 0, bump: 0.4, wave: 12, swell: 1, cover: 14, coverLoad: 9, coverDrag: 8, coverMu: 0.62, roll: 0.05, mat: 0, stalk: 1, dryHalf: 35, cling: 0 },
  Gravel: { strength: 700, stiff: 900, rebound: 0.25, mu: 0.62, slick: 0.86, slickAt: 0.6, soakedMu: 0.86, soften: 0.18, softAt: 0.8, firmDamp: 0, pond: 6, pondAt: 0.92, deep: 45, rho: 1700, stick: 0, bump: 2.6, wave: 3.2, swell: 3, cover: 0, coverLoad: 0, coverDrag: 0, coverMu: 0.4, roll: 0.06, mat: 0, dryHalf: 25, cling: 0.5 },
  Asphalt: { strength: 60000, stiff: 40000, rebound: 0.7, mu: 0.55, slick: 0.74, slickAt: 0.7, soakedMu: 0.76, soften: 0, softAt: 0.8, firmDamp: 0, pond: 4, pondAt: 0.82, deep: 0, rho: 2300, stick: 0, bump: 0.25, wave: 4, swell: 1.5, cover: 0, coverLoad: 0, coverDrag: 0, coverMu: 0.4, roll: 0.02, mat: 0, dryHalf: 18, cling: 0 },
  'Leaf litter': { strength: 280, stiff: 180, rebound: 0.16, mu: 0.65, slick: 0.75, slickAt: 0.45, soakedMu: 0.85, soften: 0.8, softAt: 0.72, firmDamp: 0, pond: 6, pondAt: 0.92, deep: 10, rho: 1300, stick: 1.5, bump: 3.5, wave: 10, swell: 9, cover: 50, coverLoad: 0.9, coverDrag: 22, coverMu: 0.5, roll: 0.1, mat: 0.3, stalk: 0.4, soil: 1, dryHalf: 200, cling: 2 },
  Roots: { strength: 1300, stiff: 1000, rebound: 0.4, mu: 0.52, slick: 0.5, slickAt: 0.5, soakedMu: 0.55, soften: 0.85, softAt: 0.7, firmDamp: 0, pond: 7, pondAt: 0.85, deep: 18, rho: 1600, stick: 2.5, bump: 2, wave: 9, swell: 6, cover: 0, coverLoad: 0, coverDrag: 0, coverMu: 0.3, roll: 0.04, mat: 0, soil: 1, dryHalf: 90, cling: 3, roots: 26 /* mm high */, rootCount: 14 /* in 5 x 5 m */ },
  Sand: { strength: 5, stiff: 25, rebound: 0.05, mu: 0.5, slick: 0.95, slickAt: 0.3, soakedMu: 0.8, soften: 0.55, softAt: 0.9, firmDamp: 90, pond: 5, pondAt: 0.93, deep: 0.35, rho: 1550, stick: 0, bump: 5, wave: 16, swell: 10, cover: 0, coverLoad: 0, coverDrag: 0, coverMu: 0.4, roll: 0.15, mat: 0, dryHalf: 40, cling: 3 },
  Snow: { strength: 1400, stiff: 1000, rebound: 0.35, mu: 0.12, slick: 0.6, slickAt: 0.5, soakedMu: 0.8, soften: 0.6, softAt: 0.7, firmDamp: 0, pond: 5, pondAt: 0.9, deep: 15, rho: 1500, stick: 0, bump: 3, wave: 14, swell: 6, cover: 100, coverLoad: 0.8, coverDrag: 70, coverMu: 0.12, roll: 0.08, mat: 0.3, stalk: 0.45, dryHalf: 400, cling: 5 },
};

// FIRMNESS (0 = boggy, 1 = baked hard) and GRASS LENGTH work on top of the rows above. The rows describe firm ground.
// They are why damp grass has no fixed multiplier: water makes blades slippery, but it also softens soil, soaks up spring
// and loads long blades, and which of these wins depends on the firmness and the length. All [E].
export const LAWN = {
  firmAt: 0.7,        // firmness at which the rows above apply as written
  firmPower: 2.3,     // soil strength changes by 10 to this power from boggy to baked
  firmSpring: 0.7,    // how much of the rebound follows the firmness
  firmHold: 0.9,      // firm soil keeps its strength at a higher wetness, soft soil loses it sooner
  dampSpring: 0.5,    // share of the ground's rebound that is gone when damp
  bladeFilm: 4.8,     // kPa, how strongly wet blades cling to the disc as it lifts off
  wetBlades: 3,     // extra drag of wet blades, for grass as long as longGrass
  shortGrass: 24,     // mm, the length that the 'Short grass' row describes
  longGrass: 130,     // mm, the length that the 'Long grass' row describes
};

export const PHYS = {
  airDensity: 1.225,        // [P]
  waterDensity: 1000,       // [P]
  waterLift: 0.5,           // [P] lift coefficient of a flat disc on water (Physics Today, stone skipping)
  waterSkin: 0.004,         // [P] turbulent skin friction, usual handbook value
  gyration: 0.0075,         // [D] m2, Iz/m of a 21.1 cm driver, from CAD of real molds
  wobbleHalf: 0.16,         // [E] s, time for the wobble after a hit to halve in the air
  flexRoom: 0.0035,         // [E] m of bend after which the rim stiffens sharply
  plasticMuFall: 0.012,     // [E] friction drops by this share per m/s of slip
  discWetMu: 0.72,          // [E] friction left when the rim itself is wet
  shedHalf: 0.5,            // [E] s, spin throws half the water off in this time
  frostStrength: 9000,      // [D] kPa, frozen wet soil
  frostMu: 0.45,            // [E] friction share left on frozen, wet ground
  frostRebound: 0.62,       // [E]
};
// WHAT THE SKIPS ARE CALIBRATED AGAINST. Placeholders until someone measures real throws: see js/calibrate.js.
// Every entry is an ESTIMATE. None of them is a measurement, and none of them is the owner's own throw.
// throw: carry is the metres flown before the first touch; it is flown by the flight model, never typed in as a landing.
// total: metres from the first touch to rest [least, aim, most]. big: a length that should be rare.
// height: cm of the highest hop [least, most]. flatter: the hop must stay below this share of the hop in another case.
// left: metres it must finish to the fade side, at least. turn: degrees towards the fade by the end of the first hop.
export const TARGETS = {
  throw: { disc: 'Destroyer', plastic: 'Premium', carry: 80, launch: [4, 5, 6], hyzer: 0, basis: 'estimate', note: 'A driver on a normal fade. Three launch angles stand for a normal player\'s spread.' },
  cases: [
    { id: 'dry-firm', name: 'Dry, short grass, firm', surface: 'Short grass', wet: 0.05, firm: 0.7, length: 24, total: [6, 9, 12], big: 12, height: [15, 75], left: 0.2, turn: [3, 60], basis: 'estimate', source: 'One player\'s estimate. The height and direction are guesses.' },
    { id: 'damp-firm', name: 'Damp, short grass, firm', surface: 'Short grass', wet: 0.35, firm: 0.7, length: 24, total: [8, 10, 12], height: [5, 60], flatter: ['dry-firm', 0.9], left: 0.2, turn: [3, 60], basis: 'estimate', source: 'A guess, following the direction that players describe.' },
    { id: 'damp-long', name: 'Damp, longer grass, firm', surface: 'Short grass', wet: 0.35, firm: 0.7, length: 65, total: [3, 4.5, 6], height: [0, 35], basis: 'estimate', source: 'A guess, following the direction that players describe.' },
    { id: 'damp-soft', name: 'Damp, short grass, soft', surface: 'Short grass', wet: 0.35, firm: 0.25, length: 24, total: [3, 4.5, 6], height: [0, 35], basis: 'estimate', source: 'A guess, following the direction that players describe.' },
    { id: 'soaked-soft', name: 'Soaked and soft', surface: 'Short grass', wet: 0.95, firm: 0.25, length: 24, total: [0, 1.5, 3], height: [0, 15], basis: 'estimate', source: 'A guess, following the direction that players describe.' },
  ],
  // Flight distances in feet, read by eye from the DG Puttheads charts at normal arm speed. The charts call themselves
  // estimates from experience. Used only to check the order of the discs and the shape, never the arm speed.
  flights: { Destroyer: 445, TeeBird: 325, Buzzz: 278, Judge: 228, Warden: 232 },
  // The values the fitter may move, with the limits it must stay inside.
  knobs: { 'SURFACES.Short grass.mu': [0.3, 0.75], 'SURFACES.Short grass.coverMu': [0.25, 0.7], 'SURFACES.Short grass.slick': [0.55, 0.95], 'SURFACES.Short grass.strength': [200, 700], 'LAWN.bladeFilm': [0, 8], 'LAWN.firmPower': [0.8, 2.8], 'LAWN.wetBlades': [0, 6] },
};
export const SOURCES = [
  ['How skips change with angle, speed, spin, slope and grass', 'Players\' experience, no measurements', 'Vortica Disc Golf, How to skip discs; Disc Golf Set, Skip shot guide. Used as pass or fail checks in js/calibrate.js'],
  ['Flight distances by disc', 'Estimated', 'DG Puttheads flight charts, read by eye. The charts call themselves estimates'],
  ['Skip targets on short grass', 'Estimated', 'Dry: 9 m after an 80 m driver, one player\'s estimate. Damp and soaked: guesses that follow the direction players describe. To be replaced by measured throws'],
  ['Water lift on a flat disc', 'Published', 'Physics Today quick study on skipping stones: lift coefficient 0.5; Clanet, Hersen and Bocquet, Nature 427 (2004)'],
  ['Dry sand resistance, 0.24 to 0.56 N/cm3', 'Published', 'Li, Zhang and Goldman, Science 339 (2013), table S3. Sand uses 0.35 kPa per mm'],
  ['Disc diameter, height, rim width, rim depth', 'Published', 'PDGA certification sheets'],
  ['Least edge radius 1.6 mm, flex under 12.3 kg', 'Published', 'WFDF and PDGA technical standards. Used as limits, not as each mold\'s value'],
  ['Turf gets softer the wetter it is', 'Published trend, estimated size', 'Sports Engineering 19 (2016): impact force and stiffness fall in a straight line with moisture'],
  ['Friction, rebound, soil strength, grass and litter drag', 'Estimated', 'I found no measurements of golf disc plastic on these surfaces'],
  ['Parting line, edge radius of each mold, bead size, plastic flex', 'Estimated', 'Not on the certification sheets; measure your own discs with calipers and type them in'],
];
