# Calibration

How the skips are kept honest, as a module: `site/range/js/calibrate.js`.

1. **Say what real skips do.** `TARGETS` in `tune.js`: length, height and direction for a few lawns, each marked `estimate` or `measured`.
2. **Throw it for real.** Each case is a full throw from the hand, flown 80 m by the flight model at three launch angles. The landing is never typed in, because it matters more than the lawn does.
3. **Compare.** `check()` for lengths, `behaviours()` for what players describe, `flights()` for the order of the discs.
4. **Tune inside limits.** `fit()` only moves the values in `TARGETS.knobs`. If it ends at a limit, distrust the target or the model and do not widen the limit.
5. **Keep it.** `npm test` fails when a case leaves its range.

## The placeholders in use

| Lawn | Range | Basis |
|---|---|---|
| Dry, short grass, firm | 6 to 12 m, aim 9 | One player's estimate. About 12 m should look like a big skip |
| Damp, short grass, firm | 8 to 12 m, flatter than dry | Guess |
| Damp, longer grass | 3 to 6 m | Guess |
| Damp, soft ground | 3 to 6 m | Guess |
| Soaked and soft | 0 to 3 m | Guess |

The heights and directions are guesses too. There is no multiplier for damp grass: water makes blades slippery, but it also softens soil, clings to the disc and loads long blades. Firmness and grass length decide which wins.

## Replace them with your own throws

You need a tape measure, one driver and a lawn you can describe.

1. Throw a flat driver about 80 m. Note roughly how far it flew.
2. Measure from the **first mark** on the ground to where the disc lies.
3. Do it at least three times. Write down wet or dry, grass length in mm, and how firm the soil is (a tent peg pushed in by hand: easy is soft, hard is firm).
4. If you can, film from the side to judge the height.

Quick way: the Calibration section on the range page. It keeps your throws in that browser only.

To keep them for everyone, put them in `TARGETS.cases`:

```js
{ id: 'home-dry', name: 'Home lawn, dry', surface: 'Short grass', wet: 0.05, firm: 0.7, length: 25,
  total: [7.9, 8.2, 9.5], height: [20, 60], left: 0.2, basis: 'measured', source: '3 throws, 12 Jan 2027' },
```

Delete the estimate it replaces, then run `npm run calibrate -- --fit`, copy the values you agree with into `tune.js`, and run `npm run calibrate`, `npm run proof` and `npm test`.
