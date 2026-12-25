// Small building blocks for the train sound. No memory is allocated while sound is running.

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** decibels to a factor */
export const db = (v) => Math.exp(v * 0.11512925);

/** a ringing part: strike it and it sounds at one pitch and dies away */
export class Mode {
  constructor(rate, hz = 100, seconds = 0.05) {
    this.rate = rate;
    this.y1 = this.y2 = 0;
    this.tune(hz, seconds);
  }
  /** @param {number} hz pitch @param {number} seconds time to fall by 60 dB */
  tune(hz, seconds) {
    const r = Math.exp(-6.9 / (seconds * this.rate));
    const w = (TAU * hz) / this.rate;
    this.a1 = 2 * r * Math.cos(w);
    this.a2 = -r * r;
    this.g = Math.sin(w);
  }
  run(x) {
    const y = x * this.g + this.a1 * this.y1 + this.a2 * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}
/** band-pass filter whose pitch can glide */
export class Band {
  constructor(rate, hz, q) {
    this.rate = rate;
    this.lo = this.bp = this.low = 0;
    this.tune(hz, q);
  }
  tune(hz, q) {
    this.f = Math.tan((Math.PI * Math.min(hz, this.rate * 0.45)) / this.rate);
    this.k = 1 / q;
    this.a = 1 / (1 + this.f * (this.f + this.k));
  }
  run(x) {
    const hp = (x - this.lo - (this.f + this.k) * this.bp) * this.a;
    const b = this.f * hp;
    const bp = b + this.bp;
    this.bp = b + bp;
    const l = this.f * bp;
    const lo = l + this.lo;
    this.lo = l + lo;
    this.low = lo;
    return bp * this.k;
  }
}
/** one-pole low-pass */
export class Soft {
  constructor(rate, hz) {
    this.rate = rate;
    this.y = 0;
    this.tune(hz);
  }
  tune(hz) {
    this.c = 1 - Math.exp((-TAU * hz) / this.rate);
  }
  run(x) {
    return (this.y += (x - this.y) * this.c);
  }
}
/** cheap white noise, -1 to 1, the same every time for the same seed */
export class Noise {
  constructor(seed = 1) {
    this.s = seed | 0 || 1;
  }
  next() {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) | 0;
    return this.s / 2147483648;
  }
  /** 0 to 1, taken from the better mixed upper bits */
  share() {
    this.next();
    return ((this.s >>> 8) & 0xffff) / 65536;
  }
}
/** repeatable 0..1 for a whole number and a seed */
export function hash(n, seed) {
  let h = (Math.imul(n | 0, 374761393) + Math.imul(seed | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** smooth 0..1 random value that belongs to a place: the same spot always gives the same number */
export function terrain(x, seed) {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash(i, seed);
  return a + (hash(i + 1, seed) - a) * f * f * (3 - 2 * f);
}
/** a delay line that can be read at a gliding distance */
export class Delay {
  constructor(rate, seconds) {
    this.buf = new Float32Array(1 << Math.ceil(Math.log2(rate * seconds + 4)));
    this.mask = this.buf.length - 1;
    this.at = 0;
  }
  push(x) {
    this.at = (this.at + 1) & this.mask;
    this.buf[this.at] = x;
  }
  /** @param {number} back samples ago, may lie between two samples */
  tap(back) {
    const i = back | 0;
    const a = this.buf[(this.at - i) & this.mask];
    return a + (this.buf[(this.at - i - 1) & this.mask] - a) * (back - i);
  }
}
