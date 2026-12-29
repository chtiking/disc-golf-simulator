# Valbyparken disc golf

A first-person disc golf game of Valbyparken in Copenhagen, in the browser. Custom WebGL 2 engine, real map data, and flight and skip physics from first principles. No build step and no runtime dependencies.

![Hole 13 in December](docs/media/hole13-december.jpg)

Recordings: [a throw on hole 13](docs/media/hole13-throw.mp4), [one skip on four grounds in slow motion](docs/media/skip-slow-motion.mp4).

| Part | Where | State |
|---|---|---|
| Hole 13, playable | `site/course/` | Any date, hour and weather, two or more players on one screen, bags of up to 15 discs from 908 molds. Throw by clicks on four timed gauges or by flicking the mouse, with a map and markers for the basket and your disc |
| Skip range | `site/range/` | Ground physics, side-by-side comparison, table of every disc on every surface, calibration |
| The other 17 holes | `archive/` | Only an early draft and the hole data |

**The course does not use the new ground physics yet.** Hole 13 still has its older, simpler skip. The range comes first, and moves into the course once it feels right.

## Run it

```
npm start            # http://localhost:8080
npm test             # physics, calibration and site checks, a few minutes
```

Node 20 or newer. `npm install` is only needed for baking trees.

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
                           chains, rules), clicks (the four gauges and their green zones), hud (markers, flight line, map),
                           course + osm (the hole and the map), weather, astro, discs, bag, audio
site/range/js/             skip (ground physics), tune (all values), calibrate (targets, checks, fitting),
                           app (page), view (3D), sound, notes
tools/                     local server, table and calibration commands, and the scripts that baked trees, light and textures
tests/                     run by `npm test` and on every push
archive/                   the first 18-hole draft in three.js and its hole data
```

New here? [CLAUDE.md](CLAUDE.md) says what is done, what is next and which rules hold.

## Known limits

- The frame rate has not been measured. If the course stutters, set Graphics to Medium or Light in its menu.
- Ground heights in the park are guessed. Single tree positions are generated inside mapped wood outlines.
- Basket 13 is placed to about 5 m. The course menu lists every position to check.
- Only short grass is calibrated. Other surfaces are ordered sensibly around it.

## Licence

No licence has been chosen, so by default nobody else may reuse this code. Pick one before inviting contributors. Third-party parts keep their own terms: see [THIRD_PARTY.md](THIRD_PARTY.md).
