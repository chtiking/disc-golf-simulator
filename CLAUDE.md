# Handoff: where this project stands

Read README.md for the map of the code and docs/CALIBRATION.md for how the skips are tuned.

## The goal, in the owner's words, shortened

The most photorealistic first-person disc golf game a browser can run: Valbyparken in Copenhagen, all 18 holes, recognisable to people who play there. Custom engine with HDR and global illumination, real date, time and weather that change the play, a body-camera feel, throws by mouse, minimal things on screen, streaming between holes. Flight and skips come out of physics and are never scripted. If a position cannot be confirmed, place a best estimate and list it, never make it up quietly.

## Agreed order

1. One wooded hole, finished in every light and weather. **Built (hole 13), with a map, markers and a click throw. The owner's verdict: "not bad".**
2. Ground physics on a separate test range. **Built and calibrated to estimates. The owner has not approved the feel yet.**
3. Move the ground physics into the course. **Not started. Do not touch the course until the owner says the range feels right.**
4. One open hole, then a review. **Skipped: the owner asked for all 18 at once.**
5. All 18 holes and three layouts (red, yellow, white). **Built on 2026-12-29, waiting for a verdict.** The park is one piece; only the fine ground and the light change with the hole. The rose garden and the beach are not modelled.

## Next steps

- Get the owner's verdict on the 18 holes and on the range.
- Get someone who plays there to check the positions in the menu's list, first the lanes through the woods on holes 1, 6, 10 and 12: their widths (`WIDE` in course.js) are guesses.
- Tune the click throw to the owner's feel. The first click takes direction and height from the look, by the owner's wish; keep it that way. Sweep times and ranges are in `gauges()`, zone width in `zone()`, the price of overthrowing in `strain()`, all in `site/course/js/clicks.js`. All of them are estimates.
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
- holes.js is written by `npm run place`. Do not edit it by hand. Any change to trees needs `npm run bake:light`; a test compares the two.

## Known gaps

- Elevation is guessed. The Danish height model (DHM/Terræn 0.4 m) and orthophotos need a free Dataforsyningen login, which the owner has to create.
- 6 baskets and 11 tees are surveyed in OpenStreetMap; the rest is the club drawing over mapped paths, good to about 6 m, 14 m at worst. On holes 3, 5, 7, 10, 15, 16 and 18 surveyed points give lengths up to 16 m off the official ones.
- Trees inside a wood's outline are generated. Lawn trees come from the club map and step aside where they would stand in a fairway.
- Spike hyzers stick too readily in dry lawn. Surfaces other than short grass have no targets.
