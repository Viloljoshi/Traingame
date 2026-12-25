// Traction motors, gears and cooling air. Every pitch is worked out from the speed of the wheels, sample by sample, so nothing can step or slip.
import { Band, Noise, Soft, TAU, clamp } from './filters.js';
import { Inverter } from './inverter.js';
import { SeriesMotor } from './seriesMotor.js';

const ROUND = Math.PI * 0.92; // metres a half-worn wheel rolls in one turn
export const RATIO = 4.9; // motor turns for one wheel turn

export class Motor {
  constructor(rate) {
    Object.assign(this, { rate, turn: 0, load: 0, eased: 0, flutter: 0, sway: 0 });
    this.noise = new Noise(77);
    this.series = new SeriesMotor(rate);
    this.inverter = new Inverter(rate);
    this.air = new Band(rate, 620, 0.5);
    this.whirl = new Band(rate, 1700, 0.8);
    this.teeth = new Band(rate, 200, 3);
    this.count = 0;
    this.floor = new Soft(rate, 2400); // everything a motor says comes up through the floor
    this.floor2 = new Soft(rate, 5200);
  }
  /**
   * @param {number} v m/s @param {number} pull 0..1 current drawn or, in electric braking, given back
   * @param {object} s the rake's sound @param {number} bend how far a passing train's notes are raised or lowered
   */
  run(v, pull, s, bend = 1) {
    this.eased += (pull - this.eased) * (9 / this.rate);
    this.load += (this.eased - this.load) * (9 / this.rate);
    const spin = (v * bend) / ROUND;
    this.turn += spin / this.rate;
    if (this.turn > 1000) this.turn -= 1000;
    if (s.motor === 'none') return 0;
    // no two motors along the train wear alike: the sum drifts a little all the time
    this.flutter += (this.noise.next() * 14 - this.flutter) * (6 / this.rate);
    this.sway += (this.flutter - this.sway) * (12 / this.rate);
    const alive = 1 + 0.5 * clamp(this.sway, -0.8, 0.8);
    let out = this.gears(v, this.load, s) * alive;
    if (s.motor === 'dc') out += this.series.run(this.turn * RATIO, v, this.load);
    else out += this.inverter.run(spin * RATIO * 2, v, this.load, s) * alive;
    return this.floor2.run(this.floor.run(out)) * 1.15 + this.fans(v, s);
  }
  /** teeth meeting: a growl that climbs with the train, louder the harder it pulls; almost gone when it coasts. Wear and backlash roughen it, so it never sings. */
  gears(v, load, s) {
    if (v < 0.2) return 0;
    if ((this.count++ & 63) === 0) this.teeth.tune(clamp((v / ROUND) * s.teeth, 40, 1600), 2.8);
    const wheel = this.turn * TAU;
    const mesh = wheel * s.teeth;
    const strong = s.gear * clamp(v / 9) * (0.05 + 0.95 * load) * (1 - 0.6 * clamp((v - 13) / 12));
    const wobble = 1 + 0.22 * Math.sin(wheel) + 0.16 * Math.sin(wheel * RATIO); // no gear is perfectly round
    const grit = this.teeth.run(this.noise.next());
    const sway = 1.6 * this.sway * 6;
    return strong * wobble * (0.05 * grit + 0.007 * Math.sin(mesh + sway) + 0.004 * Math.sin(mesh * 2 + 1 + 2 * sway));
  }
  /** air through the motors: blown on the new stock, stirred by the motor's own fan on the old */
  fans(v, s) {
    const n = this.noise.next();
    const own = s.motor === 'dc' ? (v / 26) ** 2 : 0.35 + 0.65 * this.load;
    return (this.air.run(n) * 0.02 + this.whirl.run(n) * 0.0022) * s.fan * own;
  }
}
