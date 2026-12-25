// Everything on the coach that is not wheels, motors or air: joints that creak, windows that rattle, wind at the open door, air conditioning.
import { Band, Mode, Noise, Soft, TAU, clamp, db, hash, terrain } from './filters.js';

const TWIST = 11; // metres of track between places where a coach may be twisted enough to creak
const PLANKS = [
  [410, 0.02],
  [930, 0.012],
  [1710, 0.008],
]; // Hz and seconds: panels and pillars held tight all round, so they knock rather than sing
const BLADES = [15.2, 17.1]; // fan blades passing in a second
const MASTS = 54; // metres between the masts of the overhead line

export class Body {
  constructor(rate) {
    this.rate = rate;
    this.noise = new Noise(901);
    this.draw = new Noise(902);
    this.creakBox = PLANKS.map(([hz, seconds]) => new Mode(rate, hz, seconds));
    this.pane = new Band(rate, 2300, 1.6);
    this.sash = new Band(rate, 950, 1.8);
    this.wind = [new Band(rate, 300, 0.5), new Band(rate, 900, 0.5)];
    this.duct = [new Band(rate, 240, 0.7), new Band(rate, 700, 0.6)];
    this.grille = new Soft(rate, 1100); // the air reaches the coach through lined ducts, as a rush and not as a hiss
    this.ease = new Soft(rate, 6);
    this.gust = new Soft(rate, 14);
    this.lee = new Soft(rate, 1900); // round the door pillar the rush loses its hiss
    Object.assign(this, {
      creak: 0,
      pulse: 0,
      pace: 60,
      length: 1,
      twist: 0,
      mast: 0,
      whup: 0,
      chatter: 0,
      gate: 0,
      hum: 0,
      was: 0,
      air: 0,
      breeze: 0,
      fans: 0,
      blade: 0,
      blade2: 0,
      slap: 0,
      rattle: 0,
    });
  }
  /**
   * a few hundred times a second
   * @param {{x: number, seed: number, v: number, a: number, shake: number, voice: object, wind: number, rough: number, stir?: number}} at place on the line, speed, pull, how hard the coach is being knocked, the rake's sound, how open the listener is to the wind, how near the ceiling fans are
   */
  settle({ x, seed, v, a, shake, voice, wind, rough, stir = 0 }) {
    const cell = Math.floor(x / TWIST);
    const lurch = Math.abs(a - this.was) > 0.012 && v < 6;
    this.was = a;
    const twisted = cell !== this.twist && hash(cell, seed + 71) > 1 - 0.13 * voice.creak && v > 0.6;
    this.twist = cell;
    if (this.creak < 0.02 && voice.creak > 0 && (twisted || (lurch && this.draw.share() < 0.04 * voice.creak))) this.groan(hash(cell, seed + 5), v);
    const mast = Math.floor(x / MASTS);
    if (mast !== this.mast) this.whup = 1;
    this.mast = mast;
    this.whup *= 0.93;
    // loose glass answers knocks, and buzzes along when the rail is bad
    this.rattle = voice.rattle * clamp(shake * 1.1 + 0.16 * rough * clamp(v / 20), 0, 1.2);
    this.breeze = wind * clamp(v / 27, 0, 1.3) ** 2 * (0.55 + 0.9 * terrain(x / 37, seed + 13)) * (1 + 0.5 * this.whup) * this.buffet();
    this.wind[0].tune(170 + v * 7, 0.5);
    this.wind[1].tune(520 + v * 16, 0.5);
    this.air = voice.blower;
    this.fans = voice.blower ? 0 : stir;
  }
  /** wind at a doorway comes in slaps, not as a stream */
  buffet() {
    this.slap += (this.draw.next() * 9 - this.slap) * 0.045;
    return db(clamp(this.slap, -2.2, 2.2) * 4.5);
  }
  /** steel sticking and slipping at a coupler, a door pillar or a bench: a quick run of ticks that slows down */
  groan(which, v) {
    this.creak = 1;
    this.pace = 38 + 60 * which + v * 2;
    this.length = 0.035 + 0.075 * this.draw.share();
    PLANKS.forEach(([hz, seconds], i) => this.creakBox[i].tune(hz * (0.7 + 0.6 * hash(Math.floor(which * 4096), i)), seconds));
  }
  run() {
    const n = this.noise.next();
    let y = 0;
    if (this.creak > 0.004) {
      this.creak -= this.creak / (this.length * this.rate);
      this.pulse += (this.pace * (0.55 + 0.45 * this.creak)) / this.rate;
      let tick = 0;
      if (this.pulse >= 1) {
        this.pulse -= 1 + 0.6 * n; // never two alike, or it would be a note
        tick = Math.min(1, 4 * this.creak * (1.05 - this.creak)) * (0.4 + 0.6 * Math.abs(n));
      }
      tick *= 0.075;
      y += this.creakBox[0].run(tick) + 0.7 * this.creakBox[1].run(tick) + 0.4 * this.creakBox[2].run(tick);
    }
    const loose = this.ease.run(this.rattle);
    if (loose > 0.002) {
      this.gate += 26 / this.rate + (n > 0.9985 ? 0.45 : 0);
      if (this.gate >= 1) {
        this.gate = 0.85 * Math.abs(this.draw.next()); // loose things have no beat
        this.chatter = 0.3 + 0.7 * Math.abs(n);
      }
      this.chatter *= 1 - 75 / this.rate;
      y += loose * this.chatter * (this.pane.run(n) * 0.3 + this.sash.run(n) * 0.36);
    }
    const breeze = this.gust.run(this.breeze);
    if (breeze > 1e-3) y += breeze * this.lee.run(this.wind[0].run(n) * 0.13 + this.wind[1].run(n) * 0.03);
    if (this.fans) {
      // rows of caged fans under the ceiling, no two at one speed: a stir of air that breathes
      this.blade = (this.blade + BLADES[0] / this.rate) % 1;
      this.blade2 = (this.blade2 + BLADES[1] / this.rate) % 1;
      const beat = 1 + 0.3 * Math.sin(this.blade * TAU) + 0.3 * Math.sin(this.blade2 * TAU);
      y += this.fans * beat * (this.duct[0].run(n) * 0.014 + this.duct[1].run(n) * 0.003);
    }
    if (this.air) {
      this.hum = (this.hum + 99.4 / this.rate) % 1;
      y += this.air * (this.grille.run(this.duct[0].run(n) * 0.034 + this.duct[1].run(n) * 0.012) + 0.0011 * Math.sin(this.hum * TAU));
    }
    return y;
  }
}
