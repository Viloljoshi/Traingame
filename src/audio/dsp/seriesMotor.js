// The older DC stock: series motors fed through banks of resistance that are cut out one by one as the train gathers speed.
import { Band, Mode, Noise, TAU, clamp, hash } from './filters.js';
import { dcStep } from '../../sim/notches.js';

export class SeriesMotor {
  constructor(rate) {
    Object.assign(this, { rate, step: 0, surge: 0, clack: 0, kick: 0, hum: 0, stray: 0, was: false });
    this.noise = new Noise(177);
    this.box = new Band(rate, 760, 1.4); // the steel case under the floor that the contactors sit in
    this.thump = new Mode(rate, 74, 0.16);
    this.frame = new Mode(rate, 131, 0.1);
    this.brush = new Band(rate, 1500, 0.8);
  }
  /** a contactor drops in: a clack from its case, a tug in the couplers */
  notch(load) {
    this.clack = 0.3 + 0.7 * load;
    this.surge = load;
    this.kick = 0.011 * this.rate;
  }
  /** @param {number} turns of the motor so far @param {number} v m/s @param {number} load 0..1 */
  run(turns, v, load) {
    const step = dcStep(v);
    const on = load > 0.06;
    if (on && (step > this.step || !this.was)) this.notch(load * (this.was ? 0.25 + 0.4 * hash(step, 7) : 0.75)); // no two contactors land alike
    if (!on && this.was) this.notch(0.55); // the line breakers open
    this.step = step;
    this.was = on;
    this.clack *= 1 - 95 / this.rate;
    this.surge *= 1 - 7 / this.rate;
    const push = this.kick > 0 ? (this.kick--, this.surge * 0.009) : 0;
    let y = this.thump.run(push) + 0.6 * this.frame.run(push);
    const n = this.noise.next();
    y += this.box.run(n) * this.clack * 0.2;
    if (load < 1e-3) return y;
    const a = turns * TAU;
    // the armature growls at twice and more its own speed, rough at the edges; the brushes add a dry hiss
    this.stray += (n * 40 - this.stray) * 0.0016; // brushes and worn bearings: it never holds a clean note
    const b = a + this.stray;
    const growl =
      Math.sin(a * 2 + 0.5 * Math.sin(a)) + 0.62 * Math.sin(b * 4 + 0.7) + 0.3 * Math.sin(b * 7 + 1.9 + this.stray) + 0.12 * Math.sin(b * 11 + this.stray * 2);
    this.hum = (this.hum + 100 / this.rate) % 1;
    const weight = load * (1 + this.surge * 0.5) * (1 - 0.6 * clamp((v - 11) / 13));
    y += weight * (0.026 * growl * (0.55 + 1.2 * n * n) * clamp(0.2 + v / 6) + 0.005 * Math.sin(this.hum * TAU));
    return y + this.brush.run(n) * weight * 0.016 * clamp(v / 8);
  }
}
