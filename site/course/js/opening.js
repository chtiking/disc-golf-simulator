// The opening of a pack, without a picture: what the thumb does, what moves, when it gets quiet. The page draws pose() and plays what is in `events`. The contents were decided long before.
const TIME = { burst: 0.5, rise: 0.55, over: 0.42, away: 0.28, hush: 1.6, fly: 3.4 }, ease = (t) => 1 - (1 - t) ** 3, st = (t) => t * t * (3 - 2 * t), clamp = (v) => Math.min(1, Math.max(0, v));
/** Foil does not tear evenly. It holds, then gives a little at once: how far the thumb has to be ahead before it does. */
const HOLD = [0.05, 0.075, 0.045, 0.09, 0.06, 0.1, 0.055, 0.08];

export class Opening {
  /** ranks: the rarity of each disc, best last. at: how many have been seen already. open: already torn. calm: nothing flies, things are just there. quick: about half the time. */
  constructor({ ranks, at = 0, open = false, calm = false, quick = false }) { this.ranks = ranks; this.k = at; this.calm = calm; this.pace = quick ? 1.8 : 1; this.tear = this.want = 0; this.turn = 0; this.bits = 0; this.events = []; this.dark = 0; this.go(at >= ranks.length ? 'done' : open ? 'rise' : 'sealed'); }
  say(type, v = 0) { this.events.push({ type, v }); }
  get rank() { return this.ranks[this.k] ?? 0; }
  go(phase) {
    this.phase = phase; this.t = 0; if (phase === 'rise') { this.turn = 0; if (this.rank === 4 && !this.calm) return this.go('hush'); this.say('rise', this.k); } if (phase === 'hush') this.say('hush'); if (phase === 'fly') this.say('fly');
    if (phase === 'face') { this.turn = 1; this.say('face', this.rank); } if (phase === 'done') this.say('done');
  }
  long(phase) { return this.calm ? 0.01 : (TIME[phase] * (phase === 'rise' && this.rank === 3 ? 2 : 1)) / this.pace; }
  /** The thumb on the seam, 0 left to 1 right. Letting go keeps what is torn. */
  pull(u) { if (this.phase === 'sealed') this.want = Math.max(this.want, clamp(u)); }
  /** The thumb on a disc that shows its edge. by: how far it moved, 1 is all the way over. */
  roll(by) { if (this.phase === 'edge') this.turn = clamp(this.turn + by); }
  let() { if (this.phase === 'sealed' && !this.auto) this.want = this.tear; if (this.phase === 'edge' && this.turn > 0.3) this.over(); }
  over() { this.from = this.turn; this.go('over'); }
  /** A tap does the next thing by itself, and ends what is still moving. */
  tap() { const p = this.phase; if (p === 'sealed') this.auto = true; else if (p === 'edge') this.over(); else if (p === 'face') this.next(); else if (p === 'rise' || p === 'burst' || p === 'over' || p === 'away') this.t = 9; }
  next() { if (this.phase !== 'face') return; this.k++; this.go(this.calm || this.k >= this.ranks.length ? (this.k < this.ranks.length ? 'rise' : 'done') : 'away'); }
  skip() { if (this.phase === 'done') return; if (this.phase === 'sealed') this.say('open'); this.k = this.ranks.length; this.go('done'); }
  step(dt) {
    this.t += dt; const p = this.phase, u = clamp(this.t / this.long(p)), deep = p === 'done' ? 0.25 : p === 'hush' || p === 'fly' ? 1 : p === 'sealed' ? 0 : [0.15, 0.25, 0.4, 0.8, 0.9][this.rank] * (p === 'face' ? 0.8 : 1); this.dark += (deep - this.dark) * (1 - Math.exp(-dt * 4));
    if (p === 'sealed') {
      if (this.auto) this.want = Math.min(1, this.want + dt * 1.1 * this.pace); const gap = this.want - this.tear, hold = this.calm ? 0 : HOLD[this.bits % HOLD.length]; if (gap > hold) { this.tear += gap * 0.85; this.bits++; this.say('rip', gap); }
      if (this.tear > 0.84) { this.say('open'); this.go('burst'); }
    } else if (p === 'burst') { this.tear = Math.min(1, this.tear + dt * 3); if (u >= 1) { this.tear = 1; this.go('rise'); } }
    else if (p === 'rise') { if (u >= 1) this.go('edge'); } else if (p === 'edge') { if (this.calm) { /* waits for the tap */ } }
    else if (p === 'over') { this.turn = this.from + (1 - this.from) * ease(u); if (u >= 1) this.go('face'); } else if (p === 'away') { if (u >= 1) this.go('rise'); }
    else if (p === 'hush') { if (u >= 1) this.go('fly'); } else if (p === 'fly') { if (u >= 1) this.go('face'); }
  }
  /** Where things are: pack.out 0 there, 1 gone; disc.up 0 in the pack, 1 in front of you; disc.fly 0 in the woods, 1 in your hand; hush 0 to 1, how still the park is; dark 0 to 1. */
  pose() {
    const p = this.phase, u = clamp(this.t / this.long(p)), shown = p === 'over' || p === 'edge' || p === 'face' || p === 'away' || p === 'rise';
    return { phase: p, k: this.k - (p === 'away' ? 1 : 0), tear: this.tear, strain: p === 'sealed' ? clamp((this.want - this.tear) * 9) : 0, dark: this.dark, hush: p === 'hush' ? st(clamp(u * 3)) : p === 'fly' ? 1 - st(u) * 0.6 : 0,
      pack: { out: p === 'sealed' ? 0 : p === 'burst' ? st(u) * 0.35 : p === 'rise' ? 0.35 + 0.65 * st(u) : 1 }, disc: shown || p === 'fly' ? { up: p === 'rise' ? ease(u) : 1, turn: this.turn, gone: p === 'away' ? st(u) : 0, fly: p === 'fly' ? u : 1 } : null };
  }
}
