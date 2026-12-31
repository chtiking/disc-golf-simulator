# Handoff: where this project stands

Read README.md for the map of the code and docs/CALIBRATION.md for how the skips are tuned.

## The goal, in the owner's words, shortened

The most photorealistic first-person disc golf game a browser can run: Valbyparken in Copenhagen, all 18 holes, recognisable to people who play there. Custom engine with HDR and global illumination, real date, time and weather that change the play, a body-camera feel, throws by mouse, minimal things on screen, streaming between holes. Flight and skips come out of physics and are never scripted. If a position cannot be confirmed, place a best estimate and list it, never make it up quietly.

## Agreed order

1. One wooded hole, finished in every light and weather. **Built (hole 13), with a map, markers and a click throw. The owner's verdict: "not bad".**
2. Ground physics on a separate test range. **Built and calibrated to estimates. The owner has not approved the feel yet.**
3. Move the ground physics into the course. **Not started. Do not touch the course until the owner says the range feels right.**
4. One open hole, then a review. **Skipped: the owner asked for all 18 at once.**
5. All 18 holes and three layouts (red, yellow, white). **Built on 2026-12-29, waiting for a verdict.** The park is one piece; only the fine ground and the light change with the hole. The beach is not modelled, the Rose Garden only by its hedges (point 16).

6. Mobile first and more fun. **Built on 2026-12-30 on branch `mobile-first`, waiting for a verdict from a real phone.** The owner's verdict on the 18 holes: "a decent game, a bit boring so far". Decided by the owner on 2026-12-30, after a look at Disc Golf Valley, Disc Golf Masters, Golf Clash and PGA Tour 2K25:
   - Phone throw: drag to aim, then pull the disc back for power, sideways for disc angle, let go on a moving marker. One thumb. The two gauges stay as an option.
   - Camera: throw from your own eyes, then follow the disc with a trail, slow motion near the basket. The eye view stays as a setting.
   - Three stars a hole, 54 in all. A daily challenge: three holes, same weather and wind for everybody, one try, a streak, a result to share as text. No server.
   - Player skills that grow with experience: power, accuracy and so on.
   - Published on GitHub Pages when done. Not chosen: computer rivals, beat-my-throw links.
   - Estimates to tune to the owner's feel: arm speed, timing windows and experience in `progress.js`; how far a thumb pulls, marker speed and what a bad release does in `Pull` (clicks.js); camera distance and slow motion in `follow.js`. Simulated players with human timing score 1 to 10 under par a round, so it may be too easy.

7. Better graphics, still in a browser. **Built on 2026-12-30 on branch `better-graphics`, waiting for a verdict.** The owner on the phone version: "I love it now, just not sure about the graphics yet, I am sure we can do way better". Stayed on WebGL 2: WebGPU is not on by default everywhere, and no fault came from WebGL.
   - Frames add up (`taaFS`): every frame is drawn a fraction of a pixel aside and joined with the earlier ones. It replaced multisampling. Use `noi()` for noise that should average out. Anything thin that moves by itself must lower alpha, as rain does, or it vanishes; what the player holds writes alpha 0.
   - Leaf pictures are white where they are see-through. `cut` in gl.js fills that in, or far trees turn pale.
   - Compare pictures at the same pixel density, 2 for a phone. Comparing 1 with 2 flatters the new version.

8. The owner's collection brief, five parts, shown to the owner after each. It is not in this repository, which is public. **Part 1, trust, is live since 2026-12-30; the owner's verdict: "feels good".** Between Part 1 and 2, asked for together: looser basket chains, the real park, the new look (points 9 to 11). Then Part 2.
   - A rule that is fixed moves out of main.js into a file with a test: `turns.js` (counting, whose turn), `save.js`, `sharp.js`, `finish` in progress.js. `tests/rules.test.mjs` plays the reported bugs in the page with time wound by hand, `tests/browser.test.mjs` plays what gets published.
   - A throw counts from its release: `launch` works out where it ends and saves that with the player (`fly`).
   - Everything read from a save or a file goes through `mend` in save.js, because a file can come from anybody. New things worth keeping need a line there.
   - The daily challenge holds hour, wind, ground and marker speed still. Days played only go up; there is no streak to lose.
   - Clean releases pay up to par, and a hole pays once a round unless you do better.
   - Load pictures and data with `get` in files.js, or the release cannot find them.

9. New look, "Chainsong". **Built on 2026-12-30 on branch `chainsong-ui`, waiting for a verdict.** From the owner's design folder `chainsong/`, which stays out of this repository. Taken over: screens, disc pictures, chains, icon. Left out: its packs (Part 3) and its song, because the owner wanted one from scratch (`song.js`).
   - The park is the background. One coral button on a screen, white round plates with dark text, big words, few words. No dark see-through panels.
   - Holes hang as chains (`chains.js`): length is the hole's length, gold is under par or all three stars, dark is over par.
   - Every mold has a print drawn in code (`prints.js`), the same in the menus and on the disc in the game. No maker's stamp is copied.
   - The small map is gone from the throw screen and sits behind the pause button. Ask the owner whether it is missed.
   - The song: "zen tune notes from hitting the metallic baskets". Every basket is a metal bowl with one note of D E G A C, long holes low, and the 18 notes in order are a tune (`TUNE`). Chains, tray and band ring it, a finger along the chains plays it, the round page plays it back with the scores. Other sounds stay on those five notes. Nobody has judged it by ear yet: speed is `BEAT`, how long it rings is `BOWL`.
   - White words need shade behind them: check new ones in snow at noon. Check every screen upright, sideways and on a computer.

10. Looser basket chains. **Built on 2026-12-30, waiting for a verdict.** Chains hang slack (`drape` in sim.js). The picture and the catching use the same curve, so change both there. Slack and catch chances are estimates. Simulated players got about 1.2 strokes a round better, give or take one, and it was easy before. To tone it down, change the `12.5` and `0.065` in `basket()`.

11. The real park. **Built on 2026-12-30, waiting for a verdict.** Ground heights (2011), wood outlines and crowns (2024) and the tree register (2026) come from open data of the City of Copenhagen, CC BY 4.0.
   - `city.js` is written by `tools/course/city.mjs`; its header says how to run it again. It stays apart from the files made from OpenStreetMap, which have another licence.
   - `giveWay` in `place-holes.mjs` moves ends nobody surveyed clear of registered trunks, by 6 m at most.
   - Every pond has its own height: use `water(x, z)` or `pondY`.
   - Still estimates: the lanes, their widths and the stems in the woods, tree heights, baskets and tees nobody surveyed, level ground under the tees.

12. The owner's photos. **Built on 2026-12-30, waiting for a verdict.** Ten private photos with today's hole numbers. They were only looked at: never commit, copy or trace them.
   - `seen.js` lists the trees they show, per tee or basket, and where the ground is open. One within 4 m of a registered trunk takes that trunk's place. Eye measure: good to a metre near the camera, a few metres far out. Kinds `old tree`, `ivy` and `birch` were grown for them.
   - Baskets 8 and 18 stand on black plinths (`PLINTH`, `RAISED` in course.js, `plinth()` in sim.js): 1.25 m high, basket 0.92 m up, by eye. 14 is 0.2 m low, a guess. Use `foot(hole)` for the height of a basket, not `ground`. The colours of all bands and cages are read from the video (`basketMesh` in geo.js).
   - Photo 5 is from the yellow tee, photo 8 looks 93 degrees left of the line of play, photo 18 looks from behind the basket back up the fairway.
   - Without leaves the leaf cards show bare twigs (`twigTex`), half as many, and far trees drop as many of their thinnest branches: winter costs about what it did.

13. Discs matter (Part 2 of the brief). **Built on 2026-12-30 on branch `discs-matter`, waiting for a verdict.**
   - `caddie.js` works out disc, grip, shape, height and power by flying real throws, one flight per step, while the last disc is still in the air. `ponder` in main.js gives it a few milliseconds a picture. A full bag is cut to five candidates first, or a phone would need 700 flights.
   - Help has three levels (`S.help`): full suggests everything, some picks a disc and shows the line without wind, none shows no line. Less help pays more (`MORE` in progress.js). The daily is always played with full help.
   - `plastics.js`: three classes of plastic and the wear of each disc change the pitching moment and the grip in rain, nothing else. Every value is an estimate. `inHand(x)` gives a disc from the bag as it flies today: use it, not `byId`, for anything that flies.
   - Wind shows: crowns, grass and undergrowth bend with it, and loose leaves fly at the wind of the player's spot. Things the wind carries follow `uBlow`, the way added up so far. Wind now times `T` threw rain and snow about with every gust.
   - Scores of simulated players with one disc, ten mixed or ten of a kind: see point 21. Those measured before it came from players who could not putt.

14. Packs (Part 3 of the brief). **Built on 2026-12-30 on branch `one-perfect-slice`, waiting for a verdict.** A new player picks one of three discs. The pack of five, one of each rarity, is now only on the page for brands.
   - A disc is mold, plastic, weight, print and rarity. `r` is the rarity (0 to 4), `seed` marks a disc that was found: its plastic and weight cannot be changed, and leaving the bag puts it on `p.shelf`. Never destroy one.
   - Rarity is looks only (`looks.js`). A test flies the same mold, plastic and weight at every rarity and with every print and compares bit by bit.
   - `packs.js` decides what is inside and saves it before anything moves. `tear` hands the discs over on the first rip, so closing the game loses nothing. `opening.js` is the timing, `show.js` what one sees and touches.
   - `?demo` is the page for brands: it saves nothing, and nothing in the game links to it.
   - Official stamps: a file and a record in `data/stamps/stamps.json`. A stamp whose record is incomplete is not shown, and a test fails. `node tools/stamps.mjs` lists them, `remove "<brand>"` takes a brand's stamps away; players keep their discs. The only stamp there is comes from an invented brand. Never download, trace or imitate a real one.
   - Names live in `discs.csv` only. To rename a mold, change its name and put the old `brand|name` in a column `id`. Never delete a row: saved discs point at it.
   - The camera flies closer and higher behind the disc (2.15 m back, 1.9 m up), or the print cannot be seen in the air.
   - A new disc shows one line, its four numbers and what it measures (`says.js`), and so does its page in the bag. The 60 lines are our own words from the numbers: change a number or the set, and a test checks what a line claims. Any other mold gets a sentence from its numbers. On an upright phone the disc makes room for the words.
   - Estimates: the speed of the opening, how hard the pack tears, how strong foil and glow are. Nobody has judged the sounds by ear.

15. The collection (Part 4 of the brief). **Built on 2026-12-30 on branch `the-collection`, waiting for a verdict.**
   - `set.js` holds the 60 molds, 15 for each kind of pack. A test flies them all: any two land more than 2.9 m apart at one of three arm speeds at least. Swap a mold there and the test says whether it is distinct.
   - Winning packs: experience fills a chain of 12 links, 85 points each (`LINK`, `LINKS` in packs.js). Not stars and records alone: those run dry after four rounds. A putter after hole 1, a driver after hole 3 and a full pack after 18 different holes come for certain. `node tools/course/pace.mjs` plays new players: about a pack a round, 28 discs after six (it was 24 before point 21). Simulated thumbs are an assumption.
   - Guarantees: Epic within 10 packs, Legendary within 40, counted in `p.luck` and shown with the odds. A park legend you lack comes before one you have.
   - An exact copy (mold, weight, plastic, rarity) becomes plastic by itself. That is about 1 disc in 240, so discs can also be melted by hand, with two taps. Never a Legendary, never the last disc.
   - `bagOf()` says whose discs are thrown: loaned in the daily, any mold in practice, else the first player's, which friends borrow. Never read `p.bag` for a throw.
   - Practice sets the round aside like the daily does (`held`), and books nothing.
   - Old players choose once: keep their discs or start fresh. Fresh puts the old ones in `p.before`, with a button to take them back.
   - Legends: eight of the park, in packs, and three of the sport, earned with a throw (`feats.js`). Only confirmed facts, no players' names until they agree. Left out because no source we could read confirms them: how long the 2016 throw was, and that the disc was lost and came back.
   - Six real editions have an empty record in stamps.json. A record without a file waits; one with a file must be complete.

16. Best round, weekly set, landmarks (Part 5 of the brief). **Built on 2026-12-30 on branch `best-round`, waiting for a verdict.**
   - `best.js`: every throw is filmed at its release, about a kilobyte each. The films of your best 18 holes from a tee stay in `p.top[tee]` and fly beside you in gold, throw by throw (`rival` in main.js). Only alone, only in a round of your own, and there is a setting. When the browser has no room, the films go first. It shows, it never touches the physics.
   - Only the first try of a hole counts for the best round. "Again" would let anybody polish it hole by hole. Leaving a hole half way keeps its throws in the first try (`leftOpen`).
   - Records in `p.rec`: longest throw, longest hole-out, aces, best daily.
   - `weekly.js`: five of 14 tasks, the same draw for everybody, a pack for all five. Every hole counts once per task, so repeating an easy hole does not pay. Tasks that need a certain disc only come once you own one. A set you have begun waits for you: nothing runs out. A task whose disc is gone is replaced. The week comes from the clock of the device, like the daily, so a changed clock gives a new set early: left as it is, because blocking it would lock out people whose clock was wrong once. Texts swap left and right for left-handers. How hard the tasks are is an estimate from simulated players.
   - `near.js` is written by `tools/course/near.mjs` from OpenStreetMap: hedges, 144 houses, a bench, place names for the map. It carries the Open Database License. Heights, colours and windows are estimates in `farMesh` (geo.js).
   - From the owner's photos, by eye, in `THINGS` (seen.js): the bench and the grey cabinet on hole 1, the log across hole 12, the lamps on holes 2 and 3. Three lamps are seen; the row of 16 along the road, 26 m apart, is assumed. Bench and logs stop a disc in the air, sliding and rolling (`bars` in course.js, `bar()` in sim.js); lamps, hedges and houses do not.
   - All of it is under 10,000 triangles. Left out because no source confirms them: a dinosaur at the Dinosaur Playground, what the Swedish Stone is.

17. Sharp picture. **Built on 2026-12-31 on branch `sharp-picture`, waiting for a verdict from the owner's phone.** The owner after a whole round: "The overall resolution on phone still feels a bit blurry, no matter what graphic mode chosen." The picture never had more than 2 pixels a point, on a screen of 3, and Light drew about 1.1.
   - The finished picture now has every pixel of the screen (`PIXELS` in render.js bounds it at four million). `R.scale` is the share of that which is drawn. Frames add up at three quarters of it or more, and the lens enlarges with a cubic curve that may not leave the range of its neighbours: no halo around a branch.
   - Sharpness comes before speed (`sharp.js`): it draws coarser only below about 40 pictures a second, 30 in Full. The mode says how rich the park is, sharpness gets what is left. Tested with simulated phones only.
   - Paid for with triangles: Light draws 0.44 million a frame on hole 1 and 0.89 on hole 13, from 2.07 and 2.36. A test in `browser.test.mjs` keeps it there. Grass, ground, shoes and baskets out of view are not sent. The far shadow map is drawn into a spare layer over some 14 frames, and only when you moved or the light changed.
   - Trees beyond `card` metres (80, 130, 190 by mode) are pictures of themselves from eight sides, taken in the browser from the tree files (`pose` in render.js), again when leaves come or go. Change a tree or its leaf shader, then compare near and far trees in summer, autumn and winter.
   - The lens never shows what lies past the corners, so it is not drawn. Anything that needs the place of a thing on the screen must go through `LENS`, as before.
   - Air beyond 85 m is worked out for every pixel, so far treetops have no dark ghosts any more. Air, contact shade and glow stay as coarse as a mode begins: they do not cost more when the picture gets sharper.
   - Small detail kept in a still view of hole 3, against one drawn at every pixel: Light began at 34% and now begins at 62% (72% when the far trees are left as they were, because the other view has the old ones).
   - Never delete a framebuffer that is still bound: here one driver then skipped every other picture without an error.

18. Chain shot. **Built on 2026-12-31 on branch `chain-shot`, waiting for a verdict.** Numbers in the code are estimates, set by eye on strips of pictures.
   - `foresee` in follow.js flies the real throw ahead at the release, so the camera knows when and where the disc meets the chains. Nothing under 8 m gets slow time. The physics does not know about the camera.
   - The ride: from 0.55 s of flight before the chains the camera closes in behind the disc while time slows to a sixth. A near miss gets a shorter and less slow one, and then the camera follows on. Camera and look are smoothed, so only their targets may move: never set them by hand, or the picture jumps.
   - The chain shot: time nearly stands still, the camera turns around the side with more room, gold runs through the links from where the disc met them, and the basket rings its own note. It takes 1.9 s more than the ride.
   - `special` decides who gets it: always an ace and 20 m or more, else distance, leaves, a narrow gap, an eagle and how many holes have passed since the last one.
   - Since point 21 simulated players who follow the caddie hole out from 8 m or more 2 to 2.5 times a round and see 1.2 chain shots a round, a tenth of the hole-outs that are not tap-ins (12 rounds).
   - A tap ends the slow time. With reduced motion there is neither ride nor slow time nor gold.
   - The picture between two steps of the physics is mixed from both (`fl.s`): one step is 12 cm, which jerks in slow time. Rules and landing use `fl.th.s`.

19. The course from 28 new photos, the club map as a drawing and a video of April 2026. **Built on 2026-12-31 on branch `real-course`, waiting for a verdict.** Photos, map file and video are the owner's or others' and were only looked at: never commit, copy or trace them. Where the video disagrees with an older photo, the video wins.
   - Winter baskets: 4, 14 and 15 stand elsewhere from November to March (`at`, `season`, `wintry` in course.js). `C.season(month)` swaps them; the date is the player's. The daily takes its own month.
   - `MARKED` in seen.js overrules survey and drawing in `npm run place`: tees, baskets, the points a line passes (`V`) and the tree of a mando (`A`). Use it for the next confirmed spot.
   - Hole 8 has a gate, the owner's words: planks over a tree left and right, a plank on top 3 to 4 m up. `gate` in course.js, three arrows of the club map meet there. A disc bounces off it, passing outside or over the top is a miss. `toGate` tells the caddie, `remaining` and `ahead` about it: without that a player beside the gate needed 8 throws, now 4 to 5.
   - `bars` now also stand upright or lean (`to`: the height at the other end): gate, stumps, logs, benches.
   - Hole 15 has its hill: the owner says some 2 m, a height profile gives 1.4 m, 1.6 m is built. A second one stands by the path on hole 4. Both are lumpy in `ground`, so play feels it.
   - `none` in `SEEN` lists registered trunks that photos show as empty lawn. Left out as probably felled: the leaning birch on hole 1 and the giant by the white tee of 2. The ivy on holes 1 to 3 is gone in the video. One oak behind basket 8 is left out because it would block red tee 4: one of the two holes lies some metres off.
   - Estimates: every size of the gate, plinth colours, stumps, bare soil and sand round the baskets (`bare` in render.js, `pads`), the outline of the meadow, when the hawthorn leafs.
   - Seen in the video and not built: blue flowers in spring, planks round the mats of 15 and 18.

20. The course as filmed. **Built on 2026-12-31 on branch `as-filmed`, waiting for a verdict.** The owner supplied the file of the April 2026 video: two people play all 18 holes from yellow. It was measured (camera paths from the picture, distances from the club's lengths and the size of the tee signs), only looked at, never copied. It wins over older photos and the drawing.
   - `filmed.js` holds what it shows. `FILMED`: the drone's flight along each hole, with the trees beside it. `VIEWS`: what the players' own camera shows from behind the yellow tee; inside that wedge it alone decides which trees stand, registered trunks included, and it wins over `FILMED`. The tools that wrote it are not in the repository, so edit it by hand from now on, then run `npm run bake:light`.
   - The owner judged a picture from every yellow tee on 2026-12-31. Right: 3, 7, 8, 10, 11, 12, 16, 17, 18. Changed after the notes: trees round tees 1 and 2, the big trees by basket 8 reach into the gap of 4, taller hawthorns with bare stems (5), the path left of tee 6, tee 9 some 13 m nearer to the path, a gap of about 3 m from tee 13 to the log, tee 14 at the edge of the wood. Not judged again yet.
   - Hole 15 is thrown over a closed hedge 5 m high, 32 m from yellow, which hides the basket on its hill. The summer line goes straight over it; the winter line and red use the footpath through it. Never take trees out of that line.
   - Moved: tees 1 red, 4 red, 6 yellow, 7 red, 9 yellow, two mandos and the mound of hole 4 (`MARKED` in seen.js). The line of 13 runs through the filmed gap, its ends stay.
   - Estimates: tee 1 is placed by the video only, the register cannot confirm it; 9 yellow is 143 m where the club says 159; holes 3 and 6 are mostly by eye; on 13 the stems behind the first row, and on 2 the trees beside the tee, continue what the picture shows at its edge.
   - The long road past holes 2, 3 and 9 is 3 m wide (`ROAD`), and no trunk stands within 0.7 m of its edge.
   - No tree stands on a path or hangs over a tee; a test holds that, and the hedge of 15, in place. A tree judged by eye that lands on a path is moved beside it (`aside` in course.js).
   - The camera behind the disc is pushed aside by trunks with at most 240 m/s² (follow.js): in the denser wood it jerked.
   - The filmed trees changed the scores of simulated players by less than chance does (8 rounds).
   - Plants on the wood floor come from March on, low and in patches first (`herb` in weather.js), before the trees leaf. Paths are sand, not grey gravel; twigs are olive.

21. The caddie putts at the chains (part A of docs/launch-prompt.md). **Built on 2026-12-31 on branch `caddie-putts`, waiting for the owner's look at the numbers.**
   - Up to 24 m from the basket (`TRY` in caddie.js) it aims at the middle of the chains, seen from the height of your feet, and throws steeper up a hill. Before, it aimed at the ground under the basket. The same trial flights give both, so it takes no longer.
   - Putts as it suggests, with small human errors, from 3, 5, 7, 9, 12, 15 and 20 m: 99, 97, 96, 89, 70, 54 and 38% go in. Before: 0 to 6%. In the page, from 7 m, a pull 3 points too strong or too weak still goes in, 6 too strong 38 times of 48. A test in `bag.test.mjs` holds the first five.
   - A try at the chains pays up to about 24 m: from 15 m it saves half a throw. From 30 m on it makes no difference.
   - `toGo`, the throws it expects from a distance, is fitted anew to simulated players who can putt.
   - Simulated rounds from yellow, 24 a bag, give or take 1 stroke, before and now: ten mixed discs -1.2 and -16.2, only drivers -0.7 and -16.0, only wind discs -1.5 and -16.2, only woods discs -0.3 and -14.8, only short game discs +0.9 and -12.9, one starter disc +1.2 and -12.9, a new player who wins packs -0.9 and -15.8. `node tools/course/pace.mjs 3 8 1 50 mixed` repeats it.
   - So the kind of bag hardly matters any more: only drivers cost 0.2 strokes, only wind discs none, only woods discs 1.4, only short game discs 3.3. A driver putts as well as a putter here. Part D wants 2 to 4 strokes and needs a physical reason first.
   - The thumb counts for more now: ten mixed discs with a release within 50, 100 and 150 ms score 16, 14 and 8 under par, before 1 under, 1 under and 2 over. Nobody knows yet how exact real thumbs are.
   - The three starters are equally easy, so their texts in show.js no longer rank them.
   - Birdies went from 3.6 to 14.6 a round and the stars of a first round from 27 to 41 of 54; the third stars stayed at 9 a round. Not made harder to make up for it, as the owner asked. Pars, stars, goals, weekly tasks and the daily are open.

## Next steps

- Get the owner's verdict on the 18 holes and on the range.
- Get someone who plays there to check the positions in the menu's list, first the lanes through the woods on holes 1, 6, 10 and 12: their widths (`WIDE` in course.js) are guesses.
- The owner's phone, an Android under three years old, runs Light at about 30 to 50 pictures a second. That was before point 17. Light now draws 0.2 to 0.9 million triangles a frame: new effects still have to be paid for there.
- Tune the pull and the click throw to the owner's feel. The first click takes direction and height from the look, by the owner's wish; keep it that way. Sweep times and ranges are in `gauges()`, zone width in `zone()`, the price of overthrowing in `strain()`, all in `site/course/js/clicks.js`. All of them are estimates.
- Replace the estimates in `TARGETS` (site/range/js/tune.js) when real throws are measured.
- Step 3 means replacing the skip part of `site/course/js/sim.js` with `simulate()` from `site/range/js/skip.js`, feeding it the course's height, wetness, frost and surface at each point, and keeping trees, chains and rules in sim.js. The course has 908 molds, the range has 5: the missing cross-section values (parting line, edge radius, flat, bead) must be estimated from the certified dimensions and marked as estimates.
- Both pages now draw on the owner's graphics card, but the frame rate has not been measured. Do that.

## Rules that hold

- Every number in tune.js carries its basis: published, derived or estimated. Never present an estimate as a measurement.
- After changing physics: `npm run calibrate`, `npm run proof`, `npm test`. Results must stay bit-identical for the same input, so skip.js uses only + - * / and sqrt while simulating (its own sin, cos, atan, exp). Do not add Math.sin, Math.pow or random numbers there.
- shotshaper is GPL. It was used to compare results only. Do not copy from it.
- The green zones and the flight line come out of the same `Throw` as the real throw. Never draw a line the physics did not fly, and keep showing where leaves are likely to catch it.
- At most 16 textures per shader. Software renderers allow 32 and hide the mistake; `npm test` checks the count. The four ground materials are layers of one texture array for this reason.
- The map credits to OpenStreetMap and Try Discs must stay visible. Files built from OpenStreetMap carry its licence. No licence is chosen for the code.
- The owner prefers critical, honest feedback over agreement, with reasons.
- holes.js is written by `npm run place`. Do not edit it by hand. Any change to trees needs `npm run bake:light`; a test compares the two.

## Known gaps

- Ground heights are from 2011, with points some 5 m apart. A free Dataforsyningen login, which the owner has to create, would add the 0.4 m height model, heights of single trees, and spring aerial photos without leaves: the only source that could show the lanes, tees and baskets in the woods.
- 6 baskets and 11 tees are surveyed in OpenStreetMap; the rest is the club drawing over mapped paths, good to about 6 m, 14 m at worst. On holes 3, 5, 7, 10, 15, 16 and 18 surveyed points give lengths up to 14 m off the official ones.
- Photos of the course on DGCourseReview still follow the old order of the tees: their hole 1 is today's hole 11, says the owner. Match a photo by what it shows, never by its number.
- Stems that are neither registered nor in `seen.js` are generated. Three registered trunks stand inside mapped houses.
- Registered trunks near the white tees of holes 1 and 2 do not show in the photos taken there, old or new. No spot nearby fits both, so ask for a GPS point. Basket 10 and the red and yellow tees of 11 are doubtful as well.
- Spike hyzers stick too readily in dry lawn. Surfaces other than short grass have no targets.
