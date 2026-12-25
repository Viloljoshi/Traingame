// The compressor under the floor: two pistons and a belt on the old stock, a pair of screws on the new.
import { Band, Mode, Noise, TAU, clamp } from './filters.js';

const BEATS = 9.2; // strokes a second of the piston machine
const TURN = 49.2; // Hz, the motor of the screw machine

export class Compressor {
  constructor(rate) {
    this.rate = rate;
    this.on = false;
    this.speed = 0; // 0 standing, 1 up to speed
    this.phase = this.turn = 0;
    this.noise = new Noise(55);
    this.case = new Mode(rate, 88, 0.09);
    this.pipe = new Mode(rate, 173, 0.06);
    this.gulp = new Band(rate, 640, 0.9);
    this.rush = new Band(rate, 900, 0.7);
    this.puff = 0;
    this.kick = 0;
    this.even = 1;
  }
  /** @param {boolean} pistons */
  run(pistons) {
    this.speed += ((this.on ? 1 : 0) - this.speed) * ((this.on ? 1.6 : 1.1) / this.rate);
    if (this.speed < 4e-3) return 0;
    return pistons ? this.chug() : this.whirr();
  }
  chug() {
    const s = this.speed;
    this.phase += (BEATS * (0.35 + 0.65 * s)) / this.rate;
    if (this.phase >= 1) {
      this.phase -= 1;
      this.even = this.even === 1 ? 0.7 : 1; // the low and the high pressure piston do not sound alike
      this.kick = 0.007 * this.rate;
      this.puff = this.even;
    }
    this.puff *= 1 - 26 / this.rate;
    const push = this.kick > 0 ? (this.kick--, this.even) : 0;
    const n = this.noise.next();
    return s * (this.case.run(push * 0.0032) + this.pipe.run(push * 0.0016) + this.gulp.run(n) * this.puff * 0.017);
  }
  whirr() {
    const s = clamp(this.speed);
    this.turn = (this.turn + (TURN * (0.3 + 0.7 * s)) / this.rate) % 1;
    const a = this.turn * TAU;
    const hum = Math.sin(a) + 0.7 * Math.sin(2 * a + 1) + 0.35 * Math.sin(5 * a + 2) + 0.16 * Math.sin(10 * a);
    return s * s * (0.0042 * hum + this.rush.run(this.noise.next()) * 0.007);
  }
}
