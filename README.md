# Chainsong

A first-person disc golf game of Valbyparken in Copenhagen, in the browser. Custom WebGL 2 engine, real map data, and flight and skip physics from first principles. No build step and no runtime dependencies.

![Hole 13 in December](docs/media/hole13-december.jpg)

Made for a phone first, upright or sideways, and it plays with a mouse too:

![Home, pulling the disc back, your discs, a result and a whole round on a phone](docs/media/phone-play.jpg)

Recordings: [a throw on hole 13](docs/media/hole13-throw.mp4), [one skip on four grounds in slow motion](docs/media/skip-slow-motion.mp4).

| Part | Where | State |
|---|---|---|
| The course, 18 holes | `site/course/` | Red, yellow and white tees, mandos, drop zones and out of bounds, a scorecard. Any date, hour and weather, one to six players on one screen, bags of up to 15 discs from 908 molds. A map, and markers for the basket and your disc |
| Skip range | `site/range/` | Ground physics, side-by-side comparison, table of every disc on every surface, calibration |
| First draft | `archive/` | An early three.js version, and the club map's data the holes are placed from |

**The course does not use the new ground physics yet.** It still has its older, simpler skip. The range comes first, and moves into the course once it feels right.

## How it plays

- **Throw.** Look where the disc should go, hold it, pull back for power and sideways to tip it, and let go when the marker is in the gold. Settings also has the two timed gauges (the default with a mouse) and a flick.
- **Flight.** The camera leaves your eyes and follows the disc, and slows down when the throw is about to reach the chains. Settings can keep it in your eyes.
- **As much help as you want.** Full help suggests a disc, a direction and the shape of the throw, worked out by flying real throws in the wind of the moment. With some or no help you read more yourself, and a hole pays more.
- **Discs differ.** Weight, plastic and wear change the flight through the physics. How much plastic and wear do is an estimate. One disc is enough to finish every hole; five good ones save about three strokes a round.
- **Holes are chains.** On the first screen every hole hangs from a rod, as long as the hole itself. Run a finger along them to choose one.
- **The song.** Every basket is a metal bowl with a note of its own, and the 18 notes in order are one slow tune. A disc in the chains rings it, and after a round you hear how you played it.
- **Stars.** Three goals on every hole, 54 in all.
- **Skills.** Playing earns experience. Each level gives a point for power, accuracy, putting or wet grip.
- **Today's three.** Three holes a day with the same tees, weather, wind and player skills for everybody. One try, a count of the days you played, and a result to share as text. There is no server: the date decides the holes.
- **Your progress** stays in your browser and nowhere else. Settings can save it to a file and open it again, on this device or another.

## Run it

```
npm start            # http://localhost:8080
npm install          # once, for the tests and for baking trees
npm test             # physics, calibration, every hole, and the game played in Chrome, a minute or two
```

Node 20 or newer, and Chrome for the browser tests. They draw with Mesa, so they need no graphics card.

## Move a tee, a basket or a tree

Positions come from the club map in `archive/course18-data/mapdata.js`, fitted to OpenStreetMap by `tools/course/place-holes.mjs`. Trees are generated in `site/course/js/course.js`. After changing either:

```
npm run place        # writes site/course/js/holes.js and says how well the map fits
npm run bake:light   # light for all holes, about a minute and a half. Add hole numbers after -- for some of them
npm test             # fails if a line is blocked or out of bounds, or the light is older than the trees
```

## Put it online

Everything a web server needs is in `site/`. Any static host works: point it at that folder, no build command.

For GitHub Pages, set **Settings, Pages, Source** to *GitHub Actions*, then start **Actions, Deploy site** by hand on `main`. It never deploys by itself. It asks for two versions:

- **live**: what everybody plays, `main` unless you name an older commit to go back to.
- **preview**: a branch or commit to show under `/preview/course/`. It has a save of its own and cannot touch the real one. Anybody with the link can open it. Leave it empty and the preview goes away.

`tools/release.mjs` gives every release its own folder and keeps the one before, so an open page never mixes old and new files. The finished folder is played in a browser first, and nothing goes online when that fails.

## Tune the skips

- `site/range/js/tune.js` holds every number, tagged published, derived or estimated.
- `TARGETS` in that file holds the skip lengths the lawn is tuned to. **All of them are estimates.** See [docs/CALIBRATION.md](docs/CALIBRATION.md) for replacing them with your own throws.

```
npm run calibrate            # check everything and write the report the page shows
npm run calibrate -- --fit   # also suggest better lawn values
npm run proof                # recompute the big table, 5 to 15 minutes
```

Change a value, then run `calibrate`, `proof` and `test`, in that order.

## Map of the code

```
site/index.html            home page
site/course/js/            main (game), render + shaders + glsl + sky + gi (engine), physics (flight), sim (ground, trees,
                           chains, rules), clicks (the aim line, the pull, the two gauges), follow (the camera behind the disc),
                           progress (stars, experience, skills, the daily three), turns (what a throw counts for, whose turn it is),
                           save (reading, checking and writing the save, files), sharp (how many pixels are drawn), files (loading), hud (markers, flight line, dial, map), course + holes + osm (the park, the 18 holes, the map data), weather, astro, discs, bag, plastics (what plastic and wear change), caddie (the suggested throw), audio,
                           looks + prints + stamps (how a disc looks), packs + set (what is inside, how they are won), opening + show (tearing one open),
                           feats (throws that earn a legend), adds (what a new disc brings), best (records, the best round that flies along),
                           weekly (the weekly set), near (hedges and houses around the course)
site/range/js/             skip (ground physics), tune (all values), calibrate (targets, checks, fitting),
                           app (page), view (3D), sound, notes
tools/                     local server, release, table and calibration commands, and the scripts that place the holes and bake trees,
                           light and textures; stamps (list or remove official stamps)
tests/                     run by `npm test` and on every push
archive/                   the first 18-hole draft in three.js and its hole data
```

New here? [CLAUDE.md](CLAUDE.md) says what is done, what is next and which rules hold.

## Known limits

- The hedges of the Rose Garden and the theme gardens and the houses next door stand where OpenStreetMap has them. Their heights, colours and windows are estimates, and so is the row of lamps on holes 2 and 3 beyond the three that photos show.
- On a recent Android phone, Light graphics ran at about 30 to 50 pictures a second before the picture was made sharper; nobody has measured it since. It takes every pixel the phone can draw at about 40 pictures a second, 30 in Full, and Settings shows both. The first visit downloads about 11 MB.
- iPhones do not let web pages vibrate.
- Ground heights, wood outlines and some 670 trunks are real, from open data of the City of Copenhagen. The trees you see from most tees and around baskets 8 and 18 are placed by eye from photos (`seen.js`) and a video of April 2026 (`filmed.js`), which decides alone what stands in view of the yellow tees. All other stems, tree heights, the lanes through the woods and most tees and baskets are estimates.
- 6 baskets and 11 tees are surveyed points in OpenStreetMap. The rest comes from the club's drawn map, good to about 6 m and 14 m at worst. Eight more tees and baskets are placed from photos (`MARKED` in `seen.js`), good to a few metres. Baskets 4, 14 and 15 have a winter spot from November to March. Hole 8 has its wooden gate, with estimated sizes. Baskets 8 and 18 stand on plinths, measured by eye in photos, and basket 14 is a little low, by an estimated 20 cm. The course menu lists every position to check.
- Only short grass is calibrated. Other surfaces are ordered sensibly around it.

## Licence

No licence has been chosen, so by default nobody else may reuse this code. Pick one before inviting contributors. The files built from OpenStreetMap are the exception: they are marked with the Open Database License. Third-party parts keep their own terms: see [THIRD_PARTY.md](THIRD_PARTY.md).
