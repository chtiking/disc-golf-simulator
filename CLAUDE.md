# Handoff: where this project stands

Read README.md for the map of the code and docs/CALIBRATION.md for how the skips are tuned.

## The goal, in the owner's words, shortened

The most photorealistic first-person disc golf game a browser can run: Valbyparken in Copenhagen, all 18 holes, recognisable to people who play there. Custom engine with HDR and global illumination, real date, time and weather that change the play, a body-camera feel, throws by mouse, minimal things on screen, streaming between holes. Flight and skips come out of physics and are never scripted. If a position cannot be confirmed, place a best estimate and list it, never make it up quietly.

## Agreed order

1. One wooded hole, finished in every light and weather. **Built (hole 13). The owner asked for a map, markers and a click throw after a first look; those are built and wait for a verdict on the feel.**
2. Ground physics on a separate test range. **Built and calibrated to estimates. The owner has not approved the feel yet.**
3. Move the ground physics into the course. **Not started. Do not touch the course until the owner says the range feels right.**
4. One open hole, then a review.
5. The other sixteen holes to the same standard, with streaming, the poplar avenue, the rose garden, the beach, and all three layouts (red, yellow, white).

## Next steps

- Get the owner's verdict on hole 13 and on the range.
- Tune the click throw to the owner's feel: sweep times and ranges are in `gauges()`, zone width in `zone()`, the price of overthrowing in `strain()`, all in `site/course/js/clicks.js`. All of them are estimates.
- Replace the estimates in `TARGETS` (site/range/js/tune.js) when real throws are measured.
- Step 3 means replacing the skip part of `site/course/js/sim.js` with `simulate()` from `site/range/js/skip.js`, feeding it the course's height, wetness, frost and surface at each point, and keeping trees, chains and rules in sim.js. The course has 908 molds, the range has 5: the missing cross-section values (parting line, edge radius, flat, bead) must be estimated from the certified dimensions and marked as estimates.
- Both pages now draw on the owner's graphics card, but the frame rate has not been measured. Do that.

## Rules that hold

- Every number in tune.js carries its basis: published, derived or estimated. Never present an estimate as a measurement.
- After changing physics: `npm run calibrate`, `npm run proof`, `npm test`. Results must stay bit-identical for the same input, so skip.js uses only + - * / and sqrt while simulating (its own sin, cos, atan, exp). Do not add Math.sin, Math.pow or random numbers there.
- shotshaper is GPL. It was used to compare results only. Do not copy from it.
- The green zones and the flight line come out of the same `Throw` as the real throw. Never draw a line the physics did not fly, and keep showing where leaves are likely to catch it.
- At most 16 textures per shader. Software renderers allow 32 and hide the mistake; `npm test` checks the count. The four ground materials are layers of one texture array for this reason.
- The map credits to OpenStreetMap and Try Discs must stay visible.
- The owner prefers critical, honest feedback over agreement, with reasons.

## Known gaps

- Elevation is guessed. The Danish height model (DHM/Terræn 0.4 m) and orthophotos need a free Dataforsyningen login, which the owner has to create.
- Basket 13 is good to about 5 m. The club map draws the tees farther out than the official 37, 52 and 68 m.
- Trees inside a wood's outline are generated.
- Spike hyzers stick too readily in dry lawn. Surfaces other than short grass have no targets.
