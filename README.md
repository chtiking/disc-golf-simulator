# Valbyparken disc golf

A first-person disc golf game of Valbyparken in Copenhagen, in the browser. Custom WebGL 2 engine, real map data, and flight and skip physics from first principles. No build step and no runtime dependencies.

![Hole 13 in December](docs/media/hole13-december.jpg)

Made for a phone first, upright or sideways, and it plays with a mouse too:

![Menu, pulling the disc back, following the throw, a result and the player's skills on a phone](docs/media/phone-play.jpg)

Recordings: [a throw on hole 13](docs/media/hole13-throw.mp4), [one skip on four grounds in slow motion](docs/media/skip-slow-motion.mp4).

| Part | Where | State |
|---|---|---|
| The course, 18 holes | `site/course/` | Red, yellow and white tees, mandos, drop zones and out of bounds, a scorecard. Any date, hour and weather, one to six players on one screen, bags of up to 15 discs from 908 molds. A map, and markers for the basket and your disc |
| Skip range | `site/range/` | Ground physics, side-by-side comparison, table of every disc on every surface, calibration |
| First draft | `archive/` | An early three.js version, and the club map's data the holes are placed from |

**The course does not use the new ground physics yet.** It still has its older, simpler skip. The range comes first, and moves into the course once it feels right.

## How it plays

- **Throw.** Look where the disc should go, hold it, pull back for power and sideways to tip it, and let go when the marker is in the green. Settings also has the two timed gauges (the default with a mouse) and a flick.
- **Flight.** The camera leaves your eyes and follows the disc, and slows down when the throw is about to reach the chains. Settings can keep it in your eyes.
- **Stars.** Three goals on every hole, 54 in all.
- **Skills.** Playing earns experience. Each level gives a point for power, accuracy, putting or wet grip.
- **Today's three.** Three holes a day with the same tees, weather, wind and player skills for everybody. One try, a streak, and a result to share as text. There is no server: the date decides the holes, and everything you earn stays in your browser.

## Run it

```
npm start            # http://localhost:8080
npm test             # physics, calibration, every hole and site checks, a few minutes
```

Node 20 or newer. `npm install` is only needed for baking trees.

## Move a tee, a basket or a tree

Positions come from the club map in `archive/course18-data/mapdata.js`, fitted to OpenStreetMap by `tools/course/place-holes.mjs`. Trees are generated in `site/course/js/course.js`. After changing either:

```
npm run place        # writes site/course/js/holes.js and says how well the map fits
npm run bake:light   # light for all holes, about a minute and a half. Add hole numbers after -- for some of them
npm test             # fails if a line is blocked or out of bounds, or the light is older than the trees
```

## Put it online

Everything a web server needs is in `site/`. Any static host works: point it at that folder, no build command.

For GitHub Pages, set **Settings, Pages, Source** to *GitHub Actions*, then start **Actions, Deploy site** by hand. It never deploys by itself.

The pages load two typefaces from Google Fonts. If you would rather not, delete those `<link>` lines; system fonts take over.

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
                           progress (stars, experience, skills, the daily three), hud (markers, flight line, dial, map), course + holes + osm (the park, the 18 holes, the map data), weather, astro, discs, bag, audio
site/range/js/             skip (ground physics), tune (all values), calibrate (targets, checks, fitting),
                           app (page), view (3D), sound, notes
tools/                     local server, table and calibration commands, and the scripts that place the holes and bake trees,
                           light and textures
tests/                     run by `npm test` and on every push
archive/                   the first 18-hole draft in three.js and its hole data
```

New here? [CLAUDE.md](CLAUDE.md) says what is done, what is next and which rules hold.

## Known limits

- The frame rate has not been measured on a real phone. The picture gets coarser by itself when frames come late, and Settings shows the frames per second. The first visit downloads about 11 MB.
- iPhones do not let web pages vibrate.
- Ground heights in the park are guessed. Single tree positions are generated inside mapped wood outlines.
- 6 baskets and 11 tees are surveyed points in OpenStreetMap. The rest comes from the club's drawn map, good to about 6 m and 14 m at worst. The course menu lists every position to check.
- Only short grass is calibrated. Other surfaces are ordered sensibly around it.

## Licence

No licence has been chosen, so by default nobody else may reuse this code. Pick one before inviting contributors. Third-party parts keep their own terms: see [THIRD_PARTY.md](THIRD_PARTY.md).
