// Brake blocks on wheels and flanges on curves: sticking and slipping steel.
import { Band, Noise, Soft, clamp, terrain } from './filters.js';
import { FULL } from './air.js';

const SLOW = 11; // m/s: flanges only sing below this; faster they just hiss
const ROUND = 2.89; // metres a wheel rolls in one turn
const WORN = [1, 1.017, 0.988]; // smaller wheels turn a little faster
const SHARP = 1 / 480; // curves gentler than this keep the flange off the rail

export class Friction {
  constructor(rate) {
    this.rate = rate;
    this.noise = new Noise(613);
    this.rub = new Band(rate, 900, 0.7);
    this.low = new Band(rate, 210, 0.9);
    this.dull = new Soft(rate, 1300); // iron on iron grinds, it does not hiss
    this.turn = [0, 0.37, 0.71]; // three of the wheels near enough to be heard, each with its own high spot
    this.sing = [new Band(rate, 1900, 45), new Band(rate, 2870, 60)];
    this.flange = [new Band(rate, 3350, 40), new Band(rate, 5100, 45)];
    this.scrape = new Band(rate, 2600, 1.2);
    this.ease = new Soft(rate, 6);
    this.ease2 = new Soft(rate, 3);
    this.ease3 = new Soft(rate, 11);
    this.press = this.curve = this.squeal = 0;
    this.stop = this.spin = 0;
  }
  /** @param {number} v m/s @param {number} bar brake cylinder pressure @param {number} curv 1/m @param {number} x metres along the line @param {number} seed which line @param {object} s the rake's sound */
  settle(v, bar, curv, x, seed, s) {
    const grip = 1 + 0.5 * clamp((4 - v) / 4); // blocks bite harder as the wheel slows
    this.press = clamp(bar / FULL) ** 0.8 * clamp(v / 1.2) * (0.3 + 0.7 * clamp(v / 16)) * grip * s.blocks * (0.7 + 0.6 * terrain(x / 9, seed + 40));
    this.rub.tune(330 + v * 22, 0.7);
    this.spin = v / ROUND;
    if (v > 6) this.stop = Math.floor(x / 400); // each stop has its own mood: some squeal, most do not
    const mood = terrain(this.stop * 3.7, 41);
    const last = clamp(v / 0.35) * clamp((4.6 - v) / 3);
    this.squeal = mood > 0.62 && bar > 0.5 ? last * (mood - 0.62) * 2.2 * clamp(bar / 2) * s.squeal : 0;
    const hz = 1650 + 900 * terrain(this.stop * 5.3, 42) + v * 45;
    this.sing[0].tune(hz, 45);
    this.sing[1].tune(hz * 1.51, 60);
    const tight = clamp((Math.abs(curv) - SHARP) * 520);
    // the flange grips and lets go: short cries that slide a little, never one long whistle
    const grab = clamp((terrain(x / 11, seed + 57) - 0.45) * 3) * 1.6 * terrain(x / 1.1, seed + 58) ** 2;
    this.curve = tight * clamp(v / 3) * clamp((SLOW - v) / 3) * grab;
    const bend = 0.9 + 0.12 * terrain(x / 60, seed + 59) + 0.09 * terrain(x / 1.9, seed + 60);
    this.flange[0].tune(3150 * bend, 26);
    this.flange[1].tune(4780 * bend, 26);
    this.graze = tight * clamp(v / 8) * 0.5;
  }
  /** how hard the blocks grip just now: no wheel is quite round, so the grinding swells once in every turn */
  wheels() {
    let k = 0.45;
    for (let i = 0; i < 3; i++) {
      this.turn[i] = (this.turn[i] + (this.spin * WORN[i]) / this.rate) % 1;
      const x = 1 - 2 * Math.abs(this.turn[i] - 0.5);
      k += 0.75 * x * x * x;
    }
    return k;
  }
  run() {
    const n = this.noise.next();
    const press = this.ease.run(this.press);
    let y = 0;
    if (press > 0.002) y += press * this.dull.run(this.rub.run(n) * 0.045 + this.low.run(n) * 0.09) * this.wheels();
    const s = this.ease2.run(this.squeal);
    if (s > 0.002) y += s * 0.3 * (this.sing[0].run(n) + 0.3 * this.sing[1].run(n));
    const c = this.ease3.run(this.curve);
    if (c > 0.002) y += c * 0.15 * (this.flange[0].run(n) + 0.4 * this.flange[1].run(n));
    if (this.graze > 0.002) y += this.graze * 0.03 * this.scrape.run(n);
    return y;
  }
}
