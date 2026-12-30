# Third-party parts

| What | Where | Terms |
|---|---|---|
| Map data: ponds, paths, poplars, 17 surveyed tees and baskets, hedges and houses around the course | `site/course/js/osm.js`, `site/course/js/holes.js`, `site/course/js/near.js`, the surveyed points in `tools/course/place-holes.mjs` | © OpenStreetMap contributors, [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). These files are marked with it and stay under it, whatever licence the code gets one day. Credit is required and is shown in the pages |
| Ground heights (3D city model, 2011), tree crowns (crown cover, June 2024) and trunks (register of municipal trees, 2026) of the City of Copenhagen | `site/course/js/city.js`, made by `tools/course/city.mjs` | Contains data from the City of Copenhagen, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), as the dataset pages [kobenhavn-3d-bymodel](https://www.opendata.dk/city-of-copenhagen/kobenhavn-3d-bymodel), [traekronedaekke-2024-for-kobenhavn](https://www.opendata.dk/city-of-copenhagen/traekronedaekke-2024-for-kobenhavn) and [trae-basis-kommunale-traeer](https://www.opendata.dk/city-of-copenhagen/trae-basis-kommunale-traeer) said on 2026-12-30. Changed: cut to the park, thinned out, rounded. Credit is required. Kept apart from the OpenStreetMap files, whose licence differs |
| EZ-Tree by Daniel Greenheck | `tools/course/vendor/eztree/`, used to grow `site/course/data/trees.json` | MIT, licence file included |
| Bark and leaf pictures shipped with EZ-Tree | `tools/course/source/`, textures made from them in `site/course/tex/` | Came with EZ-Tree. Its bark credits ambientCG. Check before selling anything that uses them |
| Disc flight numbers | `site/course/data/discs.csv` | Disc data by Try Discs. They ask for a visible credit, which the course page has. Check their terms before commercial use |
| Disc dimensions | `discs.csv`, `site/range/js/tune.js` | Facts from PDGA certification sheets |
| Course positions, lengths, pars, mandos and out of bounds | `site/course/js/holes.js`, `archive/` | From the Valbyparken Disc Golf site, mhaegeman/kbh-disc-golf. That repository had no licence file when this was made. Used with permission, as the owner of this project confirmed on 2026-12-30 |
| Bricolage Grotesque and Instrument Sans | `site/fonts/` | SIL Open Font License 1.1, `site/fonts/OFL-bricolage.txt` and `site/fonts/OFL-instrument.txt` |
| Barlow and Barlow Condensed, on the range only | `site/fonts/` | © 2017 The Barlow Project Authors, SIL Open Font License 1.1, `site/fonts/OFL.txt` |
| Disc blanks, chains and icon in the menus | `site/course/tex/disc.webp`, `chain-*.png`, `site/course/icon.png` | Drawn for this project. The prints on the discs are drawn in code, `site/course/js/prints.js`, and copy no maker's stamp |
| three.js | development only, for baking and the archived draft | MIT |
| playwright-core | development only, for the browser tests | Apache 2.0 |

The aerodynamics follow published papers, not copied code. `shotshaper` (GPL) was used only to compare results and is not included.

Disc and brand names belong to their owners. This is an unofficial fan project.

## Read, not copied

Vortica Disc Golf, *How to skip discs: an introduction*. Disc Golf Set, *Skip shot guide*. DG Puttheads flight charts, distances read by eye. Li, Zhang and Goldman, *Science* 339 (2013). Clanet, Hersen and Bocquet, *Nature* 427 (2004). Giljarhus et al., *Sports Engineering* 25 (2022).
