// The song of the park, written for this game and synthesised. Every basket is a metal bowl with a note of its own, and the 18 notes in order are one slow tune.
/** Steps of the scale D E G A C; 0 is D3. It has no third, so it is neither glad nor sad, and notes that ring into each other never rub. */
export const pitch = (k) => 146.83 * 2 ** (Math.floor(k / 5) + [0, 2, 5, 7, 10][(k % 5 + 5) % 5] / 12);
/** Each hole: its note, and the beats until the next one. Long holes are low, as long chains are. The front nine ends open, on A; the back nine repeats that turn and comes home to D. */
export const TUNE = [[8, 1.5], [5, 2.5], [7, 1], [8, 1], [6, 2.5], [4, 1], [7, 1], [5, 1.5], [3, 4], [10, 1.5], [7, 1.5], [9, 1], [11, 3], [6, 2], [8, 1], [4, 1.5], [7, 1.5], [5, 5]];
export const BEAT = 0.6; // seconds
// How a bowl rings: times the note, how loud, how many seconds. The first two lie a hair apart and beat slowly against each other; the last ones are the metal under the stroke.
const BOWL = [[1, 1, 10], [1.0024, 0.55, 9.5], [2, 0.4, 6], [3.01, 0.2, 3.2], [4.17, 0.1, 1.5], [5.43, 0.07, 0.8], [8.9, 0.05, 0.2]];

export function makeSong(ac, out) {
  const bus = ac.createGain(), soft = ac.createDynamicsCompressor(), ringing = new Map(), room = ac.createConvolver(), wet = ac.createGain(), n = ac.sampleRate * 2.4 | 0, air = ac.createBuffer(2, n, ac.sampleRate); // open air that answers softly, darker the longer it lasts
  for (let c = 0; c < 2; c++) { const d = air.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (Math.random() * 2 - 1 - y) * (0.5 - 0.42 * t); d[i] = y * Math.exp(-5.5 * t) * Math.min(1, i / 900); } }
  room.buffer = air; bus.gain.value = 0.17; wet.gain.value = 0.5; soft.threshold.value = -16; soft.ratio.value = 14; soft.attack.value = 0.002; bus.connect(soft).connect(out); soft.connect(room).connect(wet).connect(out);
  /** Strikes the bowl of step k. force 0 to 1: harder is louder and brighter. at: seconds from now. */
  function strike(k, force = 0.6, at = 0) {
    const f = pitch(k), t = ac.currentTime + at, long = (440 / f) ** 0.35, bowl = ac.createGain(); bowl.connect(bus); const was = ringing.get(k), all = []; if (was) { was.bowl.gain.setTargetAtTime(0, t, 0.05); for (const o of was.all) o.stop(t + 0.4); } ringing.set(k, { bowl, all }); // a bowl struck again starts anew, so a busy finger never piles up tones
    BOWL.forEach(([r, l, s], i) => { const o = ac.createOscillator(), g = ac.createGain(), v = l * force ** (0.7 + i * 0.25) * (i === 2 || i === 3 ? Math.max(1, 330 / f) : 1); // a phone hardly plays the low notes themselves, so their overtones carry them
      o.frequency.value = f * r; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0004, t + s * long); o.connect(g).connect(bowl); o.start(t); o.stop(t + s * long + 0.02); all.push(o); });
  }
  return {
    strike,
    /** What the metal of a basket with step k answers when a disc hits it at v m/s: the chains ring its note and a few links chime after it, the tray lies an octave below, the band above. */
    hit(part, k, v) {
      const force = Math.min(1, 0.35 + v / 22); if (part === 'tray') return strike(k - 5, force * 0.5); if (part === 'band') return strike(k + 3, force * 0.6); if (part !== 'chains') return strike(k, force * 0.5);
      strike(k, force); const links = [2, 3, 5, 7].sort(() => Math.random() - 0.5).slice(0, 1 + Math.min(2, v / 5 | 0)); links.forEach((s, i) => strike(k + s, force * 0.3, 0.16 + i * 0.21 + Math.random() * 0.09));
    },
    /** A hole of a finished round. d: throws over par. Under par two more notes rise from it, above par it stays soft. */
    tell(k, d) { strike(k, d > 0 ? 0.3 : 0.6); if (d < 0) { strike(k + 3, 0.26, 0.18); strike(k + 5, 0.3, 0.36); } },
  };
}
