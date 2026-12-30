// Finds the sharpest picture that still runs smoothly. A screen or a battery saver can hold the pace down by itself: when a coarser
// picture is no faster, the pixels were not the problem, so it goes back and takes that pace for what the phone wants.
const WINDOW = 60;
export class Sharp {
  constructor(scale, least, most) { this.scale = scale; this.least = least; this.most = most; this.n = this.sum = this.t = 0; this.pace = 1000 / 60; this.tried = null; this.cap = 9; this.until = 0; }
  /** One frame that took ms. Returns how sharp the next one is, as a share of the full picture. */
  frame(ms) {
    if (ms > 200) return this.scale; this.t += ms / 1000; this.n++; this.sum += ms; if (this.n < WINDOW) return this.scale; const mean = this.sum / this.n, was = this.tried; this.n = this.sum = 0; this.tried = null; if (this.t > this.until) this.cap = 9;
    if (was && !was.up && mean > was.mean * 0.93) { this.scale = was.scale; this.pace = Math.max(this.pace, mean); return this.scale; }
    if (was?.up && mean > was.mean * 1.06 && mean > this.pace * 1.04) { this.scale = this.cap = was.scale; this.until = this.t + 60; return this.scale; } if (mean < this.pace * 0.8) this.pace = Math.max(1000 / 60, mean);
    if (mean > this.pace * 1.3 && this.scale > this.least) { this.tried = { scale: this.scale, mean }; this.cap = this.scale * 0.95; this.until = this.t + 60; this.scale = Math.max(this.least, this.scale * 0.86); } else { const to = Math.min(this.most, this.cap, this.scale * 1.1); if (to > this.scale) { this.tried = { scale: this.scale, mean, up: true }; this.scale = to; } }
    return this.scale;
  }
}
