// Runs the calibration away from the page, so nothing freezes while it throws a few hundred discs.
import * as T from './tune.js';
import * as C from './calibrate.js';
const into = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) into(a[k], b[k]); else a[k] = b[k]; };
onmessage = async ({ data: { id, job, live, targets } }) => {
  try {
    into({ DISCS: T.DISCS, PLASTICS: T.PLASTICS, SURFACES: T.SURFACES, PHYS: T.PHYS, WEAR: T.WEAR, LAWN: T.LAWN }, live); const say = (s) => postMessage({ id, say: s });
    if (job === 'check') { say('Throwing every case at 5 spots and 3 launch angles'); postMessage({ id, done: C.check(targets) }); }
    if (job === 'behave') { say('Throwing about 90 discs'); postMessage({ id, done: C.behaviours() }); }
    if (job === 'fit') { const r = await C.fit({ targets, rounds: 3, say: (s) => say(`Round ${s.round} of ${s.rounds}: ${s.knob.split('.').pop()} is ${+s.value.toPrecision(3)}`) }); say('Checking the result at every spot'); postMessage({ id, done: { changed: r.changed, start: r.start, end: r.end, rep: C.check(targets) } }); }
  } catch (e) { postMessage({ id, fail: String(e.message || e) }); }
};
