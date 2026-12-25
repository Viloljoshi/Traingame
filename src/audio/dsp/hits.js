// Real knocks, cut one by one from recordings made aboard Mumbai locals, and struck again whenever a wheel of this train meets a gap.
import { clamp, hash } from './filters.js';

const VOICES = 40;
const DRY = 0.1; // seconds of each knock kept as it was; after that it is mostly the wind of the recording,
const OWN = 9; // knocks out of the sheet that one kind of train has for itself
const FADE = 0.05; // which is faded out this fast
/** how many knocks each sheet in public/audio holds, as cut by tools/cut_track_sound.py */
export const KNOCKS = 22;
export const CLATTERS = 24;

/**
 * Knocks laid end to end in one sheet, cut apart.
 * @param {Float32Array} sheet @param {number} count how many it holds @param {number} from its samples in a second @returns {{from: number, list: Float32Array[]}}
 */
export function cutSheet(sheet, count, from) {
  const each = Math.floor(sheet.length / count);
  const cut = (i) => sheet.slice(i * each, (i + 1) * each).map((x, k) => x * Math.exp(-Math.max(0, k / from - DRY) / FADE));
  return { from, list: Array.from({ length: count }, (_, i) => cut(i)) };
}

/** Plays the knocks. Until it is given some it is silent and the made-up ones of Blows are heard alone. */
export class Hits {
  constructor(rate) {
    this.rate = rate;
    this.voices = Array.from({ length: VOICES }, () => ({ wave: null, at: 0, step: 1, gain: 0, wait: 0, open: 1, one: 0, two: 0 }));
    this.turn = 0;
    this.live = 0;
  }
  /** @param {number} kit which knocks this rake has for its own @param {number} tone pitch of its floor and bogies */
  suit({ kit, tone }) {
    const order = (count, salt) => Array.from({ length: count }, (_, i) => i).sort((a, b) => hash(a + salt, kit) - hash(b + salt, kit)).slice(0, OWN); // prettier-ignore
    this.own = { knocks: order(KNOCKS, 0), clatter: order(CLATTERS, 500) };
    this.tone = tone;
  }
  /** @param {{knocks: object, clatter: object}} bank from cutSheet(): single joints, and the longer rattle of points */
  give(bank) {
    this.bank = bank;
  }
  /**
   * @param {number} gain @param {number} which 0..1, the joint: always the same knock at the same place @param {number} axle the second wheel of a pair is not a copy of the first
   * @param {boolean} points @param {number} v m/s: a slow wheel falls into the gap deep and heavy and is heard to climb out again, a fast one snaps across @param {number} hard 0..1: a wheel far off has lost its edge, one underfoot has all of it @param {number} [late] seconds the sound is on its way
   */
  strike(gain, which, axle, points, v, hard, late = 0) {
    if (!this.bank) return;
    this.play(gain, which, axle, points, v, hard, late);
    const slow = 1 - clamp((v - 4) / 9);
    if (slow > 0) this.play(gain * 0.55 * slow, (which + 0.381) % 1, axle, points, v, hard, late + clamp(0.09 / Math.max(v, 0.8), 0.014, 0.1));
  }
  /** @param {number} late seconds until it is heard */
  play(gain, which, axle, points, v, hard, late) {
    const { from, list } = points ? this.bank.clatter : this.bank.knocks;
    const own = points ? this.own.clatter : this.own.knocks;
    const pick = own[Math.floor(hash((which * 65536) | 0, 17) * own.length)] % list.length;
    const vary = 0.9 + 0.2 * hash((which * 65536) | 0, 23 + (axle & 3));
    const voice = this.voices[(this.turn = (this.turn + 1) % VOICES)];
    voice.wave = list[pick];
    voice.at = 0;
    voice.step = (from / this.rate) * vary * (0.78 + 0.3 * clamp(v / 26)) * this.tone ** 0.7;
    voice.gain = gain;
    voice.open = 1 - Math.exp((-2 * Math.PI * (3600 + 13000 * hard)) / this.rate);
    voice.one = voice.two = 0;
    voice.wait = Math.floor((late + (axle & 1 ? 0.002 : 0)) * this.rate);
    this.live = Math.max(this.live, Math.ceil(voice.wave.length / voice.step) + voice.wait + 1);
  }
  run() {
    if (this.live <= 0) return 0;
    this.live--;
    let y = 0;
    for (let i = 0; i < VOICES; i++) {
      const o = this.voices[i];
      if (!o.wave) continue;
      if (o.wait > 0) {
        o.wait--;
        continue;
      }
      const k = o.at | 0;
      if (k + 1 >= o.wave.length) {
        o.wave = null;
        continue;
      }
      const a = o.wave[k];
      o.one += ((a + (o.wave[k + 1] - a) * (o.at - k)) * o.gain - o.one) * o.open; // every knock is as bright as its own wheel is near
      o.two += (o.one - o.two) * o.open;
      y += o.two;
      o.at += o.step;
    }
    return y;
  }
}
