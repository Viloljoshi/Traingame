// Keeps the ride smooth: when pictures come too slowly they are drawn a little coarser, and finer again when there is time for it.
const COUNT = 40; // pictures of which the mean is taken
const SLOW = 1 / 48; // seconds a picture: slower than this is too slow
const FAST = 1 / 57;
const DOWN = 0.88;
const UP = 1.07;
const LEAST = 0.62; // share of the full fineness
const CALM = 6; // seconds it must run well before it is tried finer
const HITCH = 0.09; // a single long wait, as after a pause, says nothing
const ROW = 4; // so many in a row are no hitch any more
const GAIN = 0.96; // a coarser picture must take less than this share of the time, or it was not the cause
const REST = 60; // seconds until it is tried again after that

export class Pace {
  constructor() {
    Object.assign(this, { share: 1, limit: 1, sum: 0, n: 0, calm: 0, long: 0, rest: 0, before: null });
  }
  /** @param {number} dt seconds since the last picture @returns {boolean} has the share changed? */
  tick(dt) {
    this.long = dt >= HITCH ? this.long + 1 : 0;
    if (this.long && this.long < ROW) return false;
    this.sum += dt;
    if (++this.n < COUNT) return false;
    const [mean, span] = [this.sum / this.n, this.sum];
    [this.sum, this.n] = [0, 0];
    this.calm = mean < FAST ? this.calm + span : 0;
    this.rest = Math.max(0, this.rest - span);
    return this.judge(mean);
  }
  judge(mean) {
    const { before } = this;
    this.before = null;
    if (before && mean > SLOW && mean > before.mean * GAIN) {
      // fewer dots did not help: the screen or the rest of the machine sets the pace
      this.rest = REST;
      this.limit = before.limit;
      return this.to(before.share);
    }
    if (mean > SLOW && this.share > LEAST && !this.rest) {
      this.before = { mean, share: this.share, limit: this.limit };
      this.limit = this.share * 0.97; // this much was too much: do not go back there
      return this.to(this.share * DOWN);
    }
    if (this.calm > CALM && this.share < this.limit) return this.to(this.share * UP);
    return false;
  }
  to(share) {
    const next = Math.max(LEAST, Math.min(this.limit, share));
    const changed = Math.abs(next - this.share) > 0.005;
    this.share = next;
    this.calm = 0;
    return changed;
  }
}
