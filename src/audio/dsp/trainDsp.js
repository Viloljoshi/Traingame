// One whole train as the ear at one place along it hears it. Runs inside the audio thread; the game only tells it where the train is and what the driver does.
import { Air } from './air.js';
import { Body } from './body.js';
import { Box, Lineside } from './box.js';
import { Band, Noise, Soft, clamp, db, hash, terrain } from './filters.js';
import { Floor } from './floor.js';
import { Friction } from './friction.js';
import { Hits } from './hits.js';
import { Motor } from './motor.js';
import { placeOn } from './places.js';
import { soundOf } from './rakeSound.js';
import { Blows, Roll } from './wheels.js';

export const COACH = 21; // metres
/** wheel positions within a coach, metres behind its leading end */
export const AXLES = [1.74, 4.63, 16.37, 19.26];
const REACH = 2; // coaches either side of the ear whose wheels are heard one by one
const NEAR = (REACH * 2 + 1) * AXLES.length;
const GRAIN = 1.3; // metres between small spots on the rail head
const JUMP = 12; // metres out of step before the sound gives up gliding and starts afresh
const STEP = 64; // samples between slow updates
const TRIPLE = 3; // one motor coach in every three
const [BRIDGE, TUNNEL, PLATFORM] = [1, 2, 3];

/** index of the first value beyond x */
export function firstAfter(list, x) {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
/**
 * How hard a wheel lands in a gap. At a crawl a coach still falls into it with its whole weight, and with nothing else to be heard every joint stands out;
 * from there the blow grows with speed.
 * @param {number} v m/s @returns {number} 0..1
 */
export const blowForce = (v) => clamp(v / 0.7) * (0.46 + 0.54 * clamp(v / 25) ** 0.8);
const RECORDED = 0.3; // share of the made-up steel that stays when recorded knocks are there
const HIT = 0.95;
const OPEN_BED = 15000; // Hz
const ROLL = 0.36; // the bed of steel on steel that joins one knock to the next
const UNEVEN = 9; // decibels between the softest and the hardest wheel over one joint, as on the recordings: wheels wear and springs tire one by one
const SOUND = 343; // m/s
const SHELL = 0.68; // the floor adds to what it is given; this takes the sum back to where it was
const none = new Float32Array(0);
const EMPTY = { p: none, g: none, k: none, n: none, at: none, rough: none, worn: none, grit: none, hollow: none, place: none, base: none, seed: none, tint: none };
const START = {
  p: 0,
  v: 0,
  a: 0,
  ear: 3,
  earV: 0,
  off: 1,
  level: 0,
  pull: 0,
  brake: 0,
  regen: 0,
  cars: 12,
  load: 0.5,
  place: 'cab',
  curv: 0,
  bend: 1,
  who: 0,
  unit: 0.5,
};

export class TrainDsp {
  constructor(rate, { rake = 'siemens', seed = 11, drives = true } = {}) {
    this.rate = rate;
    this.drives = drives; // false for a train heard in passing, which pushes a wave of air ahead of it
    this.motor = new Motor(rate);
    this.blows = new Blows(rate);
    this.hits = new Hits(rate);
    this.floor = new Floor(rate);
    this.roll = new Roll(rate, seed);
    this.air = new Air(rate);
    this.friction = new Friction(rate);
    this.body = new Body(rate);
    this.box = new Box(rate);
    this.lineside = new Lineside(rate);
    this.wall = new Soft(rate, 9000);
    this.wall2 = new Soft(rate, 9000);
    this.under = new Soft(rate, 1500); // below this nothing is gained by hearing the wheels directly
    this.bed = [new Soft(rate, OPEN_BED), new Soft(rate, OPEN_BED)]; // knocks reach a closed cab sharp, the hiss between them does not
    this.boom = new Band(rate, 118, 1.3); // the girders of a bridge
    this.lift = new Soft(rate, 5);
    this.wave = new Band(rate, 95, 0.6); // the push of air as another train's front goes by
    this.noise = new Noise(seed + 7);
    this.next = new Int32Array(NEAR);
    this.back = new Float64Array(NEAR);
    this.spot = new Int32Array(NEAR);
    Object.assign(this, { seg: 0, count: 0, near: 0, gust: 0, bore: 0, toBore: 0, deep: 0, toDeep: 0, close: 1, seed: 1, base: 0, grit: 0, route: EMPTY, fresh: true });
    this.now = { p: 0, v: 0, ear: 3, level: 0 };
    this.to = { ...START };
    this.suit(rake);
  }
  suit(rake) {
    this.rake = rake;
    this.voice = soundOf(rake);
    this.blows.suit(this.voice);
    this.hits.suit(this.voice);
    this.floor.suit(this.voice);
    this.stand(this.to?.place);
  }
  /** the listener has moved */
  stand(place) {
    this.place = place;
    this.here = placeOn(place, this.voice);
    this.wall.tune(this.here.hush);
    this.wall2.tune(this.here.hush * 1.6);
    for (const s of this.bed) s.tune(this.here.bed ?? OPEN_BED);
    this.box.fit(this.here.long, Math.min(4200, this.here.hush));
  }
  /** @param {import('../railMap.js').RailMap} route where the hits are and what the rail is like between them */
  setRoute(route) {
    this.route = route ? { ...EMPTY, ...route } : EMPTY;
    this.fresh = true;
  }
  /** @param {object} state from drive() or meet() */
  set(state) {
    if (state.who !== undefined && state.who !== this.to.who) {
      this.air.reset(); // another train altogether
      this.fresh = true;
    }
    Object.assign(this.to, state);
    if (state.rake && state.rake !== this.rake) this.suit(state.rake);
    else if (this.to.place !== this.place) this.stand(this.to.place);
    if (Math.abs(this.to.p - this.now.p) > JUMP) this.fresh = true;
  }
  /** pick up from a new place without striking everything in between */
  restart() {
    Object.assign(this.now, { p: this.to.p, v: this.to.v, ear: this.to.ear });
    this.fresh = false;
    this.settle();
    this.aim(true);
  }
  /** which wheels are near enough to hear, and the next thing each will meet */
  aim(all) {
    const near = clamp(Math.floor(this.now.ear / COACH), 0, Math.max(0, this.to.cars - 1));
    if (!all && near === this.near) return;
    this.near = near;
    for (let c = 0; c <= REACH * 2; c++)
      for (let a = 0; a < 4; a++) {
        const i = c * 4 + a;
        const car = near - REACH + c;
        this.back[i] = car < 0 || car >= this.to.cars ? NaN : car * COACH + AXLES[a];
        this.next[i] = firstAfter(this.route.p, this.now.p - this.back[i]);
        this.spot[i] = Math.floor((this.now.p - this.back[i] + this.base) / GRAIN);
      }
    // motor coaches are the second of every three; how far is the nearest?
    const coach = this.now.ear / COACH - 0.5;
    const off = Math.abs(((((coach - 1) % TRIPLE) + TRIPLE + 1.5) % TRIPLE) - 1.5);
    this.close = 1 / (1 + (off * 0.75) ** 2);
  }
  /** how much of a wheel d metres from the ear is heard */
  hears(d) {
    const { to } = this;
    const indoors = this.place === 'cab' || this.place === 'coach';
    return 1 / (1 + (d * d + to.off * to.off) / (indoors ? 26 : 60));
  }
  strikes(p) {
    const { now, to, route } = this;
    for (let i = 0; i < NEAR; i++) {
      const back = this.back[i];
      if (back !== back) continue;
      const k = this.next[i];
      const spot = Math.floor((p - back + this.base) / GRAIN);
      if (spot !== this.spot[i]) {
        this.spot[i] = spot;
        this.grain(spot, back);
      }
      if (k >= route.p.length || route.p[k] > p - back) continue;
      this.next[i]++;
      const close = this.hears(back - now.ear);
      const points = route.k[k] === 1;
      const force = blowForce(now.v) * (0.82 + 0.3 * to.load);
      const own = db(UNEVEN * (hash((route.n[k] * 65536) | 0, Math.floor(back * 10)) - 0.5)); // the same wheel lands the same way in the same gap
      const size = route.g[k] * close * force * own * (0.97 + 0.06 * this.noise.next());
      const late = Math.abs(back - now.ear) / SOUND;
      const hard = clamp((points ? 0.7 : 0.5) + now.v / 140) * (0.55 + 0.45 * close);
      if (size < 0.012) continue;
      // recorded steel for the ear, with the made-up weight of the coach under it
      this.blows.strike(size, hard, route.n[k], points, this.hits.bank ? RECORDED : 1, now.v, late);
      this.hits.strike(size, route.n[k], i, points, now.v, hard, late);
    }
  }
  /** one wheel over one small spot. Most are nothing; the few that are something are always in the same place. */
  grain(spot, back) {
    const r = hash(spot, this.seed + 3);
    if (r > this.grit * 0.55) return;
    const size = this.grit * this.voice.grain * hash(spot, this.seed + 4) ** 3 * this.hears(back - this.now.ear) * clamp(this.now.v / 24) ** 0.9 * 0.5;
    // somewhere within this length of rail, never at even steps
    if (size > 0.006) this.blows.scuff(size, 0.15 + 0.75 * hash(spot, this.seed + 5), (hash(spot, this.seed + 6) * GRAIN) / Math.max(1, this.now.v));
  }
  /** the slow things: what rail this is, how loud everything should be heading */
  settle() {
    const { now, to, voice, route, here } = this;
    const at = now.p - now.ear;
    const last = route.at.length - 1;
    while (this.seg < last && route.at[this.seg + 1] <= at) this.seg++;
    while (this.seg > 0 && (this.seg > last || route.at[this.seg] > at)) this.seg--;
    const known = last >= 0;
    const rough = known ? route.rough[this.seg] : 0.5;
    const place = route.place[this.seg] ?? 0;
    this.seed = route.seed[this.seg] ?? 1;
    this.base = route.base[this.seg] ?? 0;
    this.grit = route.grit[this.seg] ?? 0;
    const x = at + this.base;
    this.roll.settle(x, this.seed, now.v, rough * voice.roar, known ? route.worn[this.seg] : 0, voice.tone * (0.86 + 0.28 * this.floor.tint));
    this.floor.aim(route.tint[this.seg] ?? 0.5, to.unit);
    this.friction.settle(now.v, this.air.bar, to.curv, x, this.seed, voice);
    this.air.brake(to.brake);
    this.body.settle({ x, seed: this.seed, v: now.v, a: to.a, shake: this.blows.shake, voice, wind: this.drives ? here.wind : 0, rough, stir: here.fans });
    // walls, sheds and standing rakes come and go beside the open line; a platform face is close and unbroken
    const wall = place === PLATFORM ? 0.75 : place === TUNNEL ? 1 : clamp((terrain(x / 71, this.seed + 21) - 0.6) * 3) * 0.7;
    this.lineside.aim(wall * here.lineside, place === PLATFORM ? 1.6 : 2.2 + 3.5 * terrain(x / 53, this.seed + 22));
    this.toBore = place === TUNNEL ? 1.3 * here.lineside : 0; // rock all round throws everything back in at the doors
    this.toDeep = place === BRIDGE ? 1 : place === TUNNEL ? 0.5 : 0;
    const beyond = Math.max(0, -now.ear, now.ear - to.cars * COACH);
    now.level = to.level / (1 + (beyond / 26) ** 2);
    if (!this.drives) this.front();
    this.aim(false);
  }
  /** the bow wave of a train going the other way, once, as its front passes the ear */
  front() {
    const passed = this.now.ear > 0;
    if (passed && this.passed === false && this.to.off < 8) this.gust = clamp((this.to.earV - 8) / 40) * this.to.level;
    this.passed = passed;
    this.gust *= 0.991;
  }
  /** @param {Float32Array} left @param {Float32Array} [right] leave out for mono */
  render(left, right) {
    if (this.fresh) this.restart();
    const { now, to, voice, rate } = this;
    const glideV = 9 / rate; // chases the game's speed over about a tenth of a second
    const glideP = 2.2 / rate;
    for (let i = 0; i < left.length; i++) {
      if (this.count++ % STEP === 0) this.settle();
      now.v += to.a / rate + (to.v - now.v) * glideV;
      if (now.v < 0.02 && to.v === 0) now.v = 0;
      to.p += to.v / rate; // the game's own position runs on between its messages
      to.ear += to.earV / rate;
      const dp = Math.max(0, now.v / rate + (to.p - now.p) * glideP); // never backwards: a joint is only crossed once
      now.p += dp;
      now.ear += to.earV / rate + (to.ear - now.ear) * glideP;
      if (dp > 0) this.strikes(now.p);
      const near = this.lift.run(now.level);
      if (near < 1e-4 && now.level < 1e-4) {
        left[i] = 0;
        if (right) right[i] = 0;
        continue;
      }
      this.mix(near, voice);
      left[i] = this.l;
      if (right) right[i] = this.r;
      else left[i] = (this.l + this.r) * 0.5;
    }
  }
  /** everything heard at this moment, left and right */
  mix(near, voice) {
    const { now, to, here } = this;
    this.deep += (this.toDeep - this.deep) * (5 / this.rate);
    this.bore += (this.toBore - this.bore) * (3 / this.rate);
    let steel = (this.blows.run() * 0.62 + this.hits.run() * voice.clack * HIT + this.bed[1].run(this.bed[0].run(this.roll.run(here.rush))) * ROLL) * here.wheels;
    const bright = steel - this.under.run(steel);
    steel = this.floor.run(steel) * SHELL + bright * (here.open ?? 0);
    if (this.deep > 0.01) steel += this.deep * (this.boom.run(steel) * 1.7 + steel * 0.12);
    const drive = this.motor.run(now.v, to.pull + to.regen * 0.6, voice, to.bend) * here.motor * (0.4 + 0.6 * this.close);
    const outside = (steel + this.friction.run() + this.lineside.run(steel)) * (1 + this.bore);
    let dry = this.wall2.run(this.wall.run(outside + drive)) + this.body.run() * (0.25 + 0.75 * here.body);
    dry += this.air.run(now.v, voice) * here.air;
    if (this.gust > 1e-3) dry += this.wave.run(this.noise.next()) * this.gust * 0.5;
    this.box.run(dry);
    const wet = here.box * 0.42;
    const l = (dry + this.box.l * wet) * near;
    const r = (dry + this.box.r * wet) * near;
    this.l = l / (1 + Math.abs(l) * 0.35); // very loud moments lean over gently instead of tripping a limiter
    this.r = r / (1 + Math.abs(r) * 0.35);
  }
}
