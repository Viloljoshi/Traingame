// Three-phase drives: the whirr of an inverter and its motors as the train gathers speed. It rises with the wheels without steps or gears, and it is
// a rough, breathing sound: motors along a train never turn quite alike, so what reaches the ear is a band of pitches and never a clean note.
import { Band, Noise, Soft, TAU, clamp } from './filters.js';

const DETUNE = [1, 1.013, 0.978]; // motor coaches near enough to hear, on wheels turned down by different amounts
const PULL = 4.5; // loud enough to be felt pulling, still under the knocks of the rail
const SHAKE = 0.03; // how far each pitch wanders from true, as a share

export class Inverter {
  constructor(rate) {
    this.rate = rate;
    this.noise = new Noise(78);
    this.draw = new Noise(178);
    this.turns = new Float64Array(DETUNE.length);
    this.stray = new Float32Array(DETUNE.length);
    this.breath = new Band(rate, 300, 3); // the rush that rises with the motors
    this.upper = new Band(rate, 600, 3);
    this.buzz = new Band(rate, 1000, 4); // the switching itself, heard as a rustle close by
    this.soft = new Soft(rate, 1500);
    this.count = 0;
  }
  /** @param {number} f field frequency in Hz @param {number} v m/s @param {number} load 0..1 @param {object} s the rake's sound */
  run(f, v, load, s) {
    const hz = clamp(f * s.climb * 0.5, 40, 1500);
    if ((this.count++ & 63) === 0) this.follow(hz, s);
    // loudest while she pulls away, sinking into the noise of running once she is off
    const swell = clamp(v / 1.6) * (1 - 0.72 * clamp((v - 10) / 15));
    const n = this.noise.next();
    let hum = 0;
    for (let i = 0; i < DETUNE.length; i++) {
      this.turns[i] = (this.turns[i] + (hz * DETUNE[i] * (1 + this.stray[i])) / this.rate) % 1;
      const a = this.turns[i] * TAU;
      hum += Math.sin(a) + 0.4 * Math.sin(2 * a + i);
    }
    const whirr = this.breath.run(n) * 0.055 + this.upper.run(n) * 0.026 + this.soft.run(hum * (0.6 + 0.8 * Math.abs(n))) * 0.0045;
    const rustle = this.buzz.run(n) * 0.006 * (1 - clamp((v - 5) / 9));
    return (whirr * swell * s.sprint * PULL + rustle) * load;
  }
  /** a few hundred times a second: the pitches follow the wheels, each straying a little on its own */
  follow(hz, s) {
    for (let i = 0; i < DETUNE.length; i++) {
      this.stray[i] += (this.draw.next() * SHAKE * 3 - this.stray[i]) * 0.09;
    }
    this.breath.tune(hz, 2.6);
    this.upper.tune(hz * 2.1, 2.2);
    this.buzz.tune(s.carrier, 4);
  }
}
