// Compressed air. How loud a hiss is and how long it lasts follow from the pressure behind the valve and the amount that has to go, so a touch of brake says next to nothing.
import { Compressor } from './compressor.js';
import { Band, Noise, Soft, clamp } from './filters.js';

const COACHES = 5; // coaches near enough to be heard letting go
const LAG = [0.02, 0.07, 0.12, 0.2, 0.3]; // seconds before each one's valve opens: the electric brake wire tells them almost at once
const FAR = [1, 0.4, 0.28, 0.16, 0.1];
export const FULL = 3.8; // bar in the brake cylinders at full service

/** one cylinder or pipe emptying through one valve */
class Vent {
  constructor(rate, seed) {
    this.rate = rate;
    this.noise = new Noise(seed);
    this.jet = new Band(rate, 1500, 0.5);
    this.pipe = new Band(rate, 520, 1.1);
    this.cover = new Soft(rate, 3200);
    this.cover2 = new Soft(rate, 4200);
    Object.assign(this, { open: 0, bar: 0, left: 0, wait: 0, level: 0, choke: 1, tone: 1, gurgle: 0, rough: 0, n: 0 });
  }
  /** @param {number} bar pressure behind the valve @param {number} left how much of it is to go @param {{wait?: number, choke?: number, level: number, tone?: number, rough?: number}} how seconds to wait, seconds for the pressure to fall to a third, loudness, brightness, spluttering */
  release(bar, left, { wait = 0, choke = 0.55, level, tone = 1, rough = 0 }) {
    this.bar = Math.max(this.bar, bar);
    this.left = Math.min(this.bar, this.left + left);
    if (this.open < 0.05) this.wait = wait * this.rate;
    this.fall = 1 / (choke * this.rate);
    this.level = level;
    this.tone = tone;
    this.rough = rough;
  }
  run() {
    if (this.wait > 0) {
      this.wait--;
      return 0;
    }
    const going = this.left > 0.015;
    if (!going && this.open < 1e-3) return (this.open = this.bar = 0);
    // the valve lifts and settles softly, it never snaps; with little left to give it is already closing
    const lift = going ? clamp(0.25 + this.left / 0.7) : 0;
    this.open += (lift - this.open) * ((going ? 32 : 14) / this.rate);
    const flow = this.bar * this.fall * this.open;
    this.bar = Math.max(0, this.bar - flow);
    this.left = Math.max(0, this.left - flow);
    if ((this.n++ & 63) === 0) {
      this.jet.tune((620 + 330 * this.bar) * this.tone, 0.5);
      this.pipe.tune((330 + 60 * this.bar) * this.tone, 1.1);
      this.cover.tune((1300 + 620 * this.bar) * this.tone);
      this.gurgle += (this.noise.next() * 2 - this.gurgle) * 0.2;
    }
    const strength = (this.bar / FULL) ** 1.35 * this.open * (1 + this.rough * this.gurgle);
    if (strength < 1e-5) return 0;
    const x = this.noise.next();
    return this.cover2.run(this.cover.run(this.jet.run(x) + 0.7 * this.pipe.run(x))) * strength * this.level;
  }
}

/** brake cylinders along the train, the brake pipe, the compressor and its dryer */
export class Air {
  constructor(rate) {
    this.rate = rate;
    this.coaches = Array.from({ length: COACHES }, (_, i) => new Vent(rate, 31 + i * 17));
    this.pipe = new Vent(rate, 709);
    this.dryer = new Vent(rate, 401);
    this.compressor = new Compressor(rate);
    this.fill = new Band(rate, 360, 0.7);
    this.noise = new Noise(9);
    this.draw = new Noise(1234);
    this.reset();
  }
  /** a different train, or the same one after a jump: nothing carries over */
  reset() {
    this.bar = 0; // pressure in the brake cylinders
    this.want = 0;
    this.flow = 0;
    this.pending = 0;
    this.tank = 0.62 + 0.3 * this.draw.share(); // 0 low, 1 full
  }
  /** called a few hundred times a second @param {number} want 0..1.2 friction brake asked for */
  brake(want) {
    this.want = want * FULL;
    const give = this.bar - this.want;
    if (give <= 0.02) return;
    // small corrections leak away unheard until enough has been given back to open the valve properly
    this.pending += give;
    if (this.pending > 0.22) {
      this.letGo(this.bar, this.pending);
      this.pending = 0;
    }
    this.bar = this.want;
  }
  letGo(bar, left) {
    const uneven = () => 0.8 + 0.4 * this.draw.share();
    this.coaches.forEach((c, i) => c.release(bar, left * uneven(), { wait: LAG[i] * uneven(), choke: 0.5 * uneven(), level: 0.2 * FAR[i] }));
    this.tank = Math.max(0, this.tank - left * 0.022);
  }
  /** the brake pipe thrown open: an emergency, or the crew shutting down one cab */
  dump() {
    this.pipe.release(5, 5, { choke: 2.1 + 0.9 * this.draw.share(), level: 0.17, tone: 0.72, rough: 0.35 });
    this.tank = Math.max(0, this.tank - 0.2);
  }
  /** @param {number} v m/s @param {object} s the rake's sound */
  run(v, s) {
    let y = 0;
    const need = this.want - this.bar;
    this.flow += (clamp(need * 6, 0, 3.4) - this.flow) * (18 / this.rate);
    if (this.flow > 0.01) {
      this.bar = Math.min(Math.max(this.want, this.bar), this.bar + this.flow / this.rate);
      y += this.fill.run(this.noise.next()) * 0.062 * (this.flow / 3.4) ** 1.4; // air rushing in: a short breath
    }
    this.tank -= (0.006 + this.flow * 0.012) / this.rate;
    if (!this.compressor.on && this.tank < 0.35) this.compressor.on = true;
    else if (this.compressor.on) {
      this.tank += 0.034 / this.rate;
      if (this.tank >= 1) {
        this.compressor.on = false;
        this.dryer.release(2.6, 2.6, { wait: 0.15, choke: 0.16, level: 0.17, rough: 0.8 }); // the dryer spits out its water
      }
    }
    y += this.compressor.run(!!s.old) * (1 - 0.8 * clamp(v / 14));
    for (const c of this.coaches) y += c.run();
    return y + this.pipe.run() + this.dryer.run();
  }
}
