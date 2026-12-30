// The sound of the motors: the inverter's switching as pairs of tones around its rate that drift apart with speed, blurred so that they whirr and never sing, and the teeth of the gears.
import { motor } from './motor.js';
import { aim, endless, filter, gain, wander } from './nodes.js';

/** tones around the switching rate: times the rate, times the field, loudness */
const SIDES = [
  [1, -2, 0.5],
  [1, 2, 0.62],
  [2, -1, 0.34],
  [2, 1, 0.3],
];
const BLUR = 0.05; // how far the tones wander, as a share of their pitch
const CHANGE = 0.16; // seconds a change of pulses takes to fade over
const LEVEL = 0.0185;
const HIGHEST = 7000;

/** one set of switching tones; there are two, so that one can fade out at its old pitch while the other comes in */
class Tones {
  constructor(ctx, blur, to) {
    this.out = gain(ctx, to, 0);
    this.parts = SIDES.map(([, , loud]) => {
      const tone = ctx.createOscillator();
      const g = gain(ctx, this.out, loud);
      const depth = gain(ctx, tone.frequency, 10);
      tone.frequency.value = 600;
      tone.connect(g);
      endless(ctx, blur, depth);
      tone.start();
      return { tone, g, depth };
    });
  }
  tune(ctx, carrier, field, glide) {
    this.parts.forEach(({ tone, g, depth }, i) => {
      const hz = Math.max(30, SIDES[i][0] * carrier + SIDES[i][1] * field);
      aim(ctx, tone.frequency, Math.min(hz, HIGHEST), glide);
      aim(ctx, depth.gain, 10 + hz * BLUR, 0.1);
      aim(ctx, g.gain, SIDES[i][2] / (1 + (hz / 2600) ** 2), 0.1);
    });
  }
}

export class Drive {
  /** @param {BaseAudioContext} ctx @param {AudioBuffer} noise @param {AudioNode} to */
  constructor(ctx, noise, to) {
    this.ctx = ctx;
    this.now = {};
    const blur = wander(ctx, 38);
    this.soft = filter(ctx, 'lowpass', 3200, 0.5, to);
    this.sets = [new Tones(ctx, blur, this.soft), new Tones(ctx, blur, this.soft)];
    this.live = 0;
    this.pulses = 0;
    this.teeth = gain(ctx, to, 0);
    this.mesh = [1, 2].map((n) => ({ n, band: filter(ctx, 'bandpass', 200, 7, gain(ctx, this.teeth, n === 1 ? 1 : 0.45)) }));
    this.humLoud = gain(ctx, to, 0);
    this.hum = filter(ctx, 'bandpass', 60, 2.5, this.humLoud);
    const hiss = gain(ctx, null, 1);
    for (const { band } of this.mesh) hiss.connect(band);
    hiss.connect(this.hum);
    endless(ctx, noise, hiss);
  }
  /** @param {object} voice of the rake @param {number} v m/s @param {number} notch -1..1 @param {{motor: number, gear: number}} levels how much comes through where the listener is */
  update(voice, v, notch, levels) {
    const { ctx } = this;
    const m = motor(voice, v, notch, this.now);
    if (m.pulses !== this.pulses) {
      this.pulses = m.pulses;
      this.live = 1 - this.live;
    }
    this.sets[this.live].tune(ctx, m.carrier, m.field, 0.05);
    const loud = m.loud * levels.motor * LEVEL;
    aim(ctx, this.sets[this.live].out.gain, loud, CHANGE);
    aim(ctx, this.sets[1 - this.live].out.gain, 0, CHANGE);
    for (const { n, band } of this.mesh) aim(ctx, band.frequency, Math.max(60, Math.min(HIGHEST, m.mesh * n)), 0.08);
    aim(ctx, this.teeth.gain, levels.gear * (0.035 + 0.11 * m.effort), 0.15);
    aim(ctx, this.hum.frequency, Math.max(40, m.field * 2), 0.1);
    aim(ctx, this.humLoud.gain, m.effort * levels.motor * 0.09 * (v > 0.2 ? 1 : 0.3), 0.2);
  }
}
