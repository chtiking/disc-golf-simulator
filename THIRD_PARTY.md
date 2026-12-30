# Third-party parts

| What | Where | Terms |
|---|---|---|
| Map data: ponds, paths, woods, hedges, poplars, 17 surveyed tees and baskets | `site/course/js/osm.js`, `site/course/js/holes.js`, the surveyed points in `tools/course/place-holes.mjs` | © OpenStreetMap contributors, [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). These files are marked with it and stay under it, whatever licence the code gets one day. Credit is required and is shown in the pages |
| EZ-Tree by Daniel Greenheck | `tools/course/vendor/eztree/`, used to grow `site/course/data/trees.json` | MIT, licence file included |
| Bark and leaf pictures shipped with EZ-Tree | `tools/course/source/`, textures made from them in `site/course/tex/` | Came with EZ-Tree. Its bark credits ambientCG. Check before selling anything that uses them |
| Disc flight numbers | `site/course/data/discs.csv` | Disc data by Try Discs. They ask for a visible credit, which the course page has. Check their terms before commercial use |
| Disc dimensions | `discs.csv`, `site/range/js/tune.js` | Facts from PDGA certification sheets |
| Course positions, lengths, pars, mandos, out of bounds and lawn trees | `site/course/js/holes.js`, `archive/` | From the Valbyparken Disc Golf site, mhaegeman/kbh-disc-golf. That repository had no licence file when this was made. Used with permission, as the owner of this project confirmed on 2026-12-30 |
| Barlow and Barlow Condensed | `site/fonts/` | © 2017 The Barlow Project Authors, SIL Open Font License 1.1, `site/fonts/OFL.txt` |
| three.js | development only, for baking and the archived draft | MIT |
| playwright-core | development only, for the browser tests | Apache 2.0 |

The aerodynamics follow published papers, not copied code. `shotshaper` (GPL) was used only to compare results and is not included.

Disc and brand names belong to their owners. This is an unofficial fan project.

## Read, not copied

Vortica Disc Golf, *How to skip discs: an introduction*. Disc Golf Set, *Skip shot guide*. DG Puttheads flight charts, distances read by eye. Li, Zhang and Goldman, *Science* 339 (2013). Clanet, Hersen and Bocquet, *Nature* 427 (2004). Giljarhus et al., *Sports Engineering* 25 (2022).
