// What a coach makes of a knock before it reaches the ear: a tinny one clangs, a heavy one booms, a sealed one swallows everything but the weight.
import { Band, Soft } from './filters.js';

const DEEP = 210; // Hz, below this is weight
const BOOM = 0.45; // share of the weight that is let through: on the recordings a knock is mostly body, 200 to 800 Hz, with little boom under it
const BODY = 1.7;
const STEEL = 1.65;
const EDGE = 950; // Hz, above this is steel
const GLIDE = 0.06; // share of the way to a new stretch of track taken at every slow update

export class Floor {
  constructor(rate) {
    this.deep = new Soft(rate, DEEP);
    this.edge = new Soft(rate, EDGE);
    this.drum = new Band(rate, 130, 2);
    this.bogie = new Band(rate, 420, 2);
    this.tint = 0.5;
    this.unit = 0.5;
  }
  /** @param {object} s the rake's sound: floor [Hz, strength], bogie [Hz, strength], low, mid and high */
  suit(s) {
    this.s = s;
    this.aim(this.tint, this.unit, 1);
  }
  /**
   * @param {number} tint 0..1, the stretch of track: 0 timber on deep soft ballast, dull and hollow, 1 concrete on a hard bed, short and bright
   * @param {number} unit 0..1, which train of its kind this is; no two are worn alike @param {number} [share] of the way to go at once
   */
  aim(tint, unit, share = GLIDE) {
    this.tint += (tint - this.tint) * share;
    this.unit = unit;
    const pitch = (0.8 + 0.4 * this.tint) * (0.93 + 0.14 * unit);
    this.drum.tune(this.s.floor[0] * pitch, 2.2);
    this.bogie.tune(this.s.bogie[0] * pitch, 1.8);
    this.low = this.s.low * (1.3 - 0.6 * this.tint);
    this.high = this.s.high * (0.55 + 0.9 * this.tint) * (0.85 + 0.3 * unit);
  }
  /** @param {number} x the wheels @returns {number} the same as this coach passes it on */
  run(x) {
    const deep = this.deep.run(x);
    const under = this.edge.run(x);
    return (
      (deep * this.low + this.drum.run(x) * this.s.floor[1]) * BOOM +
      (under - deep) * this.s.mid * BODY +
      (x - under) * this.high * STEEL +
      this.bogie.run(x) * this.s.bogie[1]
    );
  }
}
