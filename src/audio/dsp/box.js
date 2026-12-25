// The space around the listener: the ringing sheet-metal box of a coach or cab, and the walls beside the line.
import { Delay, Soft, clamp } from './filters.js';

/** flights of sound between the walls, floor, roof and partitions of a coach, in milliseconds; no two share a common beat */
const PATHS = [5.9, 8.3, 10.7, 13.1, 17.9, 23.3];
const LEFT = [1, -0.7, 0.8, 0.5, -0.9, 0.6];
const RIGHT = [0.7, 1, -0.8, 0.9, 0.5, -0.6];

export class Box {
  constructor(rate) {
    this.rate = rate;
    this.lines = PATHS.map(() => new Delay(rate, 0.03));
    this.back = PATHS.map((ms) => Math.round((ms / 1000) * rate));
    this.soak = PATHS.map(() => new Soft(rate, 3000));
    this.keep = new Float32Array(PATHS.length);
    this.got = new Float32Array(PATHS.length);
    this.l = this.r = 0;
    this.fit(0.2, 3000);
  }
  /** @param {number} seconds time the box rings (to -60 dB) @param {number} hz above this seats, clothes and people swallow the sound */
  fit(seconds, hz) {
    if (seconds === this.seconds && hz === this.hz) return;
    Object.assign(this, { seconds, hz });
    PATHS.forEach((ms, i) => (this.keep[i] = Math.exp((-6.9 * ms) / 1000 / seconds)));
    for (const s of this.soak) s.tune(hz);
  }
  run(x) {
    const { lines, back, soak, keep, got } = this;
    let sum = 0;
    for (let i = 0; i < 6; i++) {
      got[i] = soak[i].run(lines[i].tap(back[i])) * keep[i];
      sum += got[i];
    }
    sum /= 3;
    let l = 0;
    let r = 0;
    for (let i = 0; i < 6; i++) {
      lines[i].push(x + got[i] - sum);
      l += got[i] * LEFT[i];
      r += got[i] * RIGHT[i];
    }
    this.l = l;
    this.r = r;
  }
}

/** sound thrown back by what stands beside the track: platform faces, boundary walls, standing rakes. The gap opens and closes as the train passes them. */
export class Lineside {
  constructor(rate) {
    this.rate = rate;
    this.line = new Delay(rate, 0.05);
    this.dull = new Soft(rate, 2600);
    this.back = 0.012 * rate;
    this.gain = 0;
    this.aim(0, 2);
  }
  /** @param {number} strength 0..1 @param {number} gap metres to the wall */
  aim(strength, gap) {
    this.toGain = clamp(strength) * 0.55;
    this.toBack = clamp((2 * gap) / 343, 0.004, 0.045) * this.rate;
  }
  run(x) {
    this.line.push(x);
    this.gain += (this.toGain - this.gain) * (7 / this.rate);
    this.back += (this.toBack - this.back) * (2.5 / this.rate);
    return this.gain < 1e-3 ? 0 : this.dull.run(this.line.tap(this.back)) * this.gain;
  }
}
