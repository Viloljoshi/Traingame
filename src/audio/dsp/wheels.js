// Wheels on rails: the roll of steel on steel, and the blow each time a wheel meets a gap.
import { Band, Mode, Noise, Soft, clamp, db, hash, terrain } from './filters.js';

const VOICES = 32;
/** steel that is left singing after a blow: pitch (Hz), time to die away (s), loudness */
const RINGS = [
  [930, 0.09, 1],
  [1490, 0.13, 0.8],
  [2380, 0.16, 0.6],
  [3620, 0.12, 0.35],
];

/**
 * A blow is a short burst of grinding steel, not a note: about a hundredth of a second of noise, strongest around 350 Hz, with the weight
 * of the coach under it and its fittings over it. The coach box (box.js) then draws it out.
 */
export class Blows {
  constructor(rate) {
    this.rate = rate;
    this.noise = new Noise(5);
    this.env = new Float32Array(VOICES);
    this.size = new Float32Array(VOICES);
    this.hard = new Float32Array(VOICES);
    this.wait = new Float32Array(VOICES);
    this.rise = new Float32Array(VOICES); // how far the wheel is into the gap, 0..1
    this.step = new Float32Array(VOICES);
    this.fall = new Float32Array(VOICES);
    this.next = 0;
    this.busy = 0;
    this.body = new Band(rate, 340, 0.75);
    this.bite = new Band(rate, 1150, 0.6);
    this.edge = new Band(rate, 3300, 0.6);
    this.thud = [new Mode(rate, 58, 0.17), new Mode(rate, 97, 0.13), new Mode(rate, 168, 0.09)];
    this.rings = RINGS.map(([hz, s]) => new Mode(rate, hz, s));
    this.lid = [new Soft(rate, 2000), new Soft(rate, 3000)]; // a dull blow has nothing to say up high, a sharp one everything
    this.reach = this.toReach = 0.4;
    this.tune = this.toTune = 0.5;
    this.sing = this.was = 0;
    this.steel = 1;
    this.shake = 0; // how hard the coach was knocked lately; loose fittings listen to this
  }
  /** @param {object} s the rake's sound */
  suit(s) {
    this.fit = { thump: s.thump, clack: s.clack, ring: s.ring, stiff: s.stiff, tone: s.tone };
  }
  voice(size, hard, wait, ms, fall) {
    const i = (this.next = (this.next + 1) % VOICES);
    this.size[i] = size;
    this.hard[i] = hard;
    this.wait[i] = wait * this.rate;
    this.env[i] = 0;
    this.rise[i] = 0;
    this.step[i] = 1000 / (ms * this.rate);
    this.fall[i] = 1 / (fall * this.rate);
    this.busy = Math.max(this.busy, Math.ceil((wait + ms / 1000 + fall * 9) * this.rate));
  }
  /** the sharpest blow of the moment decides how far up the sound reaches */
  open(size, hard) {
    if (size > this.shake * 0.5) this.toReach = hard;
  }
  /** @param {number} size loudness @param {number} hard 0 dull (rounded joint, far bogie) .. 1 sharp (open gap, crossing nose) @param {number} tune 0..1, which joint: gives each its own colour, always the same @param {boolean} points a crossing: the wheel is handed from rail to rail in several small steps @param {number} [steel] how much of the made-up steel is wanted beside the weight of the coach @param {number} [v] m/s @param {number} [late] seconds the sound is on its way */
  strike(size, hard, tune, points = false, steel = 1, v = 12, late = 0) {
    const { stiff } = this.fit;
    this.steel = steel;
    this.toTune = tune;
    hard *= stiff;
    this.open(size, hard * (0.45 + 0.75 * hash((tune * 8192) | 0, 11)));
    this.voice(size, hard, late, 4.2 - 2.4 * hard, 0.016 + 0.014 * tune);
    // the wheel drops into the gap, then the far rail end throws it up again
    const across = clamp((0.05 + 0.06 * tune) / Math.max(v, 0.5), 0.006, 0.055); // seconds from one rail end to the other: at a crawl the two can be told apart
    this.voice(size * (0.35 + 0.3 * hash((tune * 4096) | 0, 3)), hard * 0.7, late + across, 4, 0.026);
    // steel springs with nothing soft in them let the coach jump and land once more
    if (stiff > 1) this.voice(size * 0.42 * hash((tune * 2048) | 0, 7), hard * 0.8, late + 0.034 + 0.02 * tune, 3, 0.016);
    if (points) for (let i = 1; i < 4; i++) this.voice(size * 0.34 * hash((tune * 977) | 0, i), 1, late + 0.012 * i + 0.01 * hash((tune * 511) | 0, i), 1.4, 0.006);
    this.sing = Math.max(this.sing, size * hard);
    this.shake = Math.max(this.shake, size);
  }
  /** a small spot on the rail head: a chip, a burr, a tired sleeper. Barely a sound alone; many make the restless grain of rolling. @param {number} size @param {number} hard @param {number} [wait] seconds until the wheel gets there */
  scuff(size, hard, wait = 0) {
    this.open(size, hard * 0.7);
    this.voice(size, hard, wait, 2.6, 0.015);
    this.shake = Math.max(this.shake, size * 0.5);
  }
  run() {
    this.shake *= 1 - 9 / this.rate;
    let push = 0;
    let bite = 0;
    if (this.busy > 0) {
      this.busy--;
      for (let i = 0; i < VOICES; i++) {
        if (this.size[i] === 0) continue;
        if (this.wait[i] > 0) {
          this.wait[i]--;
          continue;
        }
        if (this.rise[i] < 1) {
          this.rise[i] = Math.min(1, this.rise[i] + this.step[i]);
          this.env[i] = this.rise[i] * this.rise[i] * (3 - 2 * this.rise[i]);
        } else this.env[i] -= this.env[i] * this.fall[i];
        if (this.env[i] < 1e-4) {
          this.size[i] = 0;
          continue;
        }
        const e = this.env[i] * this.size[i];
        push += e;
        bite += e * this.env[i] * this.hard[i];
      }
      this.tune += (this.toTune - this.tune) * (400 / this.rate);
      this.reach += (this.toReach - this.reach) * (500 / this.rate);
      if ((this.busy & 31) === 0) {
        this.body.tune((275 + 150 * this.tune) * this.fit.tone, 0.75);
        this.bite.tune((980 + 420 * this.tune) * this.fit.tone, 0.6);
        this.lid[0].tune(900 + 9000 * this.reach ** 2);
        this.lid[1].tune(1700 + 12000 * this.reach ** 2);
      }
    }
    const n = this.noise.next();
    const m = this.noise.next();
    const { thump, clack, ring } = this.fit;
    const jolt = (push - this.was) * 2.4; // the coach answers to how fast the load comes on, not to the load itself
    this.was = push;
    const weight = this.thud[0].run(jolt * 0.26) - this.thud[1].run(jolt * 0.46) + this.thud[2].run(jolt * 0.44);
    let y =
      weight * thump +
      this.lid[1].run(this.lid[0].run(this.body.run(n * push) * 9 + this.bite.run(m * (0.2 * push + bite)) * 1.9 + this.edge.run(n * bite) * 0.3)) * clack * this.steel;
    if (this.sing > 1e-3) {
      this.sing *= 1 - 5 / this.rate;
      const x = m * bite * 0.022 * ring;
      for (let i = 0; i < RINGS.length; i++) y += this.rings[i].run(x) * RINGS[i][2];
    }
    return y;
  }
}

/** how much each part of the roll swells and sinks over stretches of 0.9, 4, 17 and 83 metres, in decibels */
const SWELL = [
  [0.9, 10],
  [4.3, 9],
  [17, 7],
  [83, 6],
];
const BANDS = 5;
const SPOT = 0.42; // metres: how close together the rusty and polished patches of the running surface lie
const WHEELBASE = 2.896; // metres between the two axles of a bogie: each patch is met twice
const QUICK = [130, 130, 230, 230, 130]; // how fast each band may follow the rail, per second
/** steel rolling on steel. Louder and rounder with speed, and different at every place because the rail head is. */
export class Roll {
  constructor(rate, seed) {
    this.rate = rate;
    this.noise = new Noise(seed);
    this.floor = new Band(rate, 62, 0.7);
    this.body = new Band(rate, 150, 0.7);
    this.mid = new Band(rate, 380, 0.6);
    this.hiss = new Band(rate, 1300, 0.6);
    this.dull = new Soft(rate, 2600);
    this.round = new Soft(rate, 330); // steel wheels are heavy: the roll has little to say above the voice
    this.growl = new Band(rate, 400, 5);
    this.g = new Float32Array(BANDS);
    this.to = new Float32Array(BANDS);
    this.draw = new Noise(seed + 91);
    this.loose = new Float32Array(BANDS); // the part of the restlessness that is air and springs, not rail
  }
  /**
   * Seen closely, steel does not hum over steel, it spits: short spurts on the rough patches with near silence between, and the second axle repeats the first.
   * @param {number} x @param {number} seed as in settle @param {number} soft share of the roll that is always there
   */
  spurts(x, seed, soft) {
    const one = terrain(x / SPOT, seed + 211);
    const two = terrain((x - WHEELBASE) / SPOT, seed + 211);
    const crowd = 0.35 + 1.3 * terrain(x / 6.1, seed + 223); // they come in swarms
    return soft + (1 - soft) * 4.6 * crowd * Math.max(one ** 4, 0.75 * two ** 4);
  }
  /** the ups and downs of the rail here, in decibels. Every band hears its own: rust, ripples and hollow sleepers are not found in the same spots. */
  patch(x, seed, band, much) {
    let d = 0;
    for (let i = 0; i < SWELL.length; i++) d += SWELL[i][1] * (terrain(x / SWELL[i][0] + band * 7.3, seed + i * 31 + band) - 0.5);
    this.loose[band] += (this.draw.next() * 9 - this.loose[band]) * 0.05;
    return db(d * much * 1.35 + this.loose[band] * 3.2 * much);
  }
  /**
   * a few hundred times a second: how the rail is here, and what that does at this speed
   * @param {number} x metres along the line itself @param {number} seed which line @param {number} v m/s @param {number} rough 0..1 @param {number} worn 0..1 ripples @param {number} tone pitch of this rake's bogies and floors, 1 is middling
   */
  settle(x, seed, v, rough, worn, tone = 1) {
    const k = clamp(v / 28, 0, 1.3);
    const much = 0.45 + 0.55 * clamp(rough);
    this.to[0] = 0.5 * k ** 1.15 * (0.45 + 0.55 * rough) * this.patch(x, seed, 0, much);
    this.to[1] = 0.95 * k ** 1.4 * (0.3 + 0.7 * rough) * this.patch(x, seed, 1, much) * this.spurts(x, seed, 0.55);
    this.to[2] = 0.26 * k ** 0.95 * rough * this.patch(x, seed, 2, much) * this.spurts(x, seed, 0.2);
    this.to[3] = 0.026 * k ** 0.75 * rough * this.patch(x, seed, 3, much) * this.spurts(x, seed, 0.12);
    this.to[4] = 0.34 * worn * k ** 1.2 * terrain(x / 31, seed + 9);
    this.body.tune((118 + v * 2.4) * tone, 0.7);
    this.mid.tune((300 + v * 5) * tone, 0.6);
    this.growl.tune(Math.max(60, v / 0.066), 5); // rail worn into ripples about 6.6 cm long
  }
  /** @param {number} [rush] 0..1, how much of the airy top of the roll reaches the ear: next to none inside a closed cab */
  run(rush = 1) {
    const { g, to } = this;
    for (let i = 0; i < BANDS; i++) g[i] += ((to[i] - g[i]) * QUICK[i]) / this.rate;
    if (g[0] < 1e-4) return 0;
    const m = this.noise.next();
    const n = this.round.run(this.noise.next()) * 3;
    return (
      this.floor.run(n) * g[0] * 1.6 +
      this.body.run(n) * g[1] +
      this.mid.run(n) * g[2] * (0.45 + 0.55 * rush) +
      this.hiss.run(this.dull.run(m)) * g[3] * rush +
      this.growl.run(n) * g[4]
    );
  }
}
