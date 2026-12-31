// Finds the sharpest picture that still runs well. Sharpness comes before speed: only a picture that takes longer than pace makes it draw coarser.
// A screen or a battery saver can hold the pace down by itself: when a coarser picture is no faster, the pixels were not the problem, so it goes back and takes that pace for what the phone wants.
const WINDOW = 60, WAIT = 60;
export class Sharp {
  /** pace: how many ms a picture may take. 24 is about 40 a second. */
  constructor(scale, least, most, pace = 24) { this.scale = scale; this.least = least; this.most = most; this.goal = this.pace = pace; this.n = this.sum = this.t = 0; this.tried = null; this.cap = 9; this.until = 0; this.wait = WAIT; }
  /** One frame that took ms. Returns how sharp the next one is, as a share of the full picture. */
  frame(ms) {
    if (ms > 200) return this.scale; this.t += ms / 1000; this.n++; this.sum += ms; if (this.n < WINDOW) return this.scale;
    const mean = this.sum / this.n, was = this.tried; this.n = this.sum = 0; this.tried = null; if (this.t > this.until) this.cap = 9;
    if (was?.up && mean > was.mean * 1.05 && mean > this.pace * 1.08) { this.hold(was.scale); this.wait = Math.min(960, this.wait * 2); return this.scale = was.scale; } // every step that was too much makes it wait twice as long for the next
    if (was && !was.up) { if (mean > was.mean * 0.93) { this.pace = Math.max(this.pace, mean); this.cap = 9; return this.scale = was.scale; } this.hold(was.scale * 0.95); }
    if (mean < this.pace * 0.8) this.pace = Math.max(this.goal, mean);
    if (mean > this.pace * 1.1) { if (this.scale > this.least) this.step(Math.max(this.least, this.scale * Math.max(0.8, Math.min(0.92, Math.sqrt(this.pace / mean)))), mean); }
    else if (mean < this.pace * 0.9 || this.pace > this.goal) { const to = Math.min(this.most, this.cap, this.scale * 1.1); if (to > this.scale) this.step(to, mean); }
    return this.scale;
  }
  step(to, mean) { this.tried = { scale: this.scale, mean, up: to > this.scale }; this.scale = to; }
  hold(cap) { this.cap = cap; this.until = this.t + this.wait; }
}
