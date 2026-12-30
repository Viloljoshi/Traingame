// All sound of the metro but the words: the train as it is heard in the cab, in the saloon and from outside, the station, the street and the other trains.
// Beds are cut from real recordings (metro/data-src/sound/CREDITS.md); motors, gears, rail gaps and chimes are made here from what the train is doing.
import { doorTone, operatorOf, toBuffer } from './announcer/chime.js';
import { Bed } from './train/bed.js';
import { Drive } from './train/drive.js';
import { character, mix } from './train/mix.js';
import { aim, endless, filter, gain, knockSound, once, whiteNoise } from './train/nodes.js';
import { Rails } from './train/rails.js';

const FILES = ['saloon', 'cruise', 'tunnel', 'beside', 'hall', 'street', 'air', 'open', 'shut'];
const STEP = 0.04; // seconds between two looks at the train: often enough for the ear, and light
const KNOCKS = 7;
const BODY = 5; // dB: microphones that people carry miss the weight of a train
const DUCK = 0.62; // the train is turned down to this while somebody speaks
const PUMP = { rest: [38, 95], run: [6, 11] }; // seconds the compressor stands still and runs
const HORN = [311, 370, 466]; // Hz
const between = ([a, b]) => a + (b - a) * Math.random();
const PLAIN = { voice: { drive: 'igbt', base: 1000, steps: [9, 11, 15, 21], gear: 6.1, air: 0.5 }, id: 'plain', line: '2A' };

export class MetroSound {
  /** @param {BaseAudioContext} [ctx] made by start() if there is none @param {{base?: string}} [where] folder of the audio files, relative to the page */
  constructor(ctx = null, { base = 'metro/audio/' } = {}) {
    this.ctx = ctx;
    this.base = base;
    this.rake = PLAIN;
    this.level = 1;
    this.rails = new Rails();
    this.gains = {};
    this.since = 0;
    this.run = 0;
    this.missing = new Set();
    /** a context that renders to memory runs by itself */
    this.offline = !!ctx && 'startRendering' in ctx;
  }
  /** Begins, from a click or a key, as browsers want it. May be called again: it then only wakes the sound up. */
  async start() {
    this.ctx ??= new AudioContext({ latencyHint: 'interactive' });
    this.paused = false;
    clearTimeout(this.rest);
    if (this.ctx.state === 'suspended' && !this.offline) this.ctx.resume();
    this.begun ??= this.build();
    return this.begun;
  }
  async build() {
    const { ctx } = this;
    this.master = gain(ctx, null, this.level);
    const guard = ctx.createDynamicsCompressor(); // only touches what would be too loud for the speakers
    Object.entries({ threshold: -9, knee: 8, ratio: 8, attack: 0.004, release: 0.2 }).forEach(([k, v]) => (guard[k].value = v));
    this.master.connect(guard).connect(ctx.destination);
    this.speakers = { train: filter(ctx, 'lowpass', 9000, 0.4, gain(ctx, this.master, 1)), hall: filter(ctx, 'lowpass', 9000, 0.4, gain(ctx, this.master, 1)) };
    this.spoken = { train: gain(ctx, this.speakers.train, 1), hall: gain(ctx, this.speakers.hall, 1) };
    this.train = gain(ctx, this.master, 1);
    this.make();
    const files = await Promise.all(FILES.map((name) => this.load(name)));
    this.files = Object.fromEntries(FILES.map((name, i) => [name, files[i]]));
    this.beds = {};
    const homes = {
      saloon: this.body,
      cruise: this.body,
      tunnel: this.body,
      beside: this.body,
      pass: this.around,
      hall: this.around,
      street: this.around,
      air: this.around,
    };
    for (const [name, to] of Object.entries(homes)) {
      const sound = this.files[name === 'pass' ? 'beside' : name];
      if (sound) this.beds[name] = new Bed(ctx, sound, to);
    }
  }
  /** everything that is made rather than recorded */
  make() {
    const { ctx } = this;
    const noise = whiteNoise(ctx);
    // the train's own colour, then the walls between it and the listener
    this.cut = filter(ctx, 'lowpass', 1200, 0.3, this.train);
    this.colour = [filter(ctx, 'lowshelf', 170, 0.7, this.cut), null];
    this.colour[1] = filter(ctx, 'peaking', 620, 0.8, this.colour[0]);
    this.body = this.colour[1];
    this.around = gain(ctx, this.train, 1);
    this.drive = new Drive(ctx, noise, this.around);
    this.knocks = Array.from({ length: KNOCKS }, () => knockSound(ctx));
    this.knockOut = gain(ctx, filter(ctx, 'lowpass', 2600, 0.4, this.train), 1);
    const hiss = gain(ctx, null, 1);
    endless(ctx, noise, hiss);
    /** noise through a filter, silent until it is wanted */
    const layer = (type, hz, q, to = this.around) => {
      const out = gain(ctx, to, 0);
      const band = filter(ctx, type, hz, q, out);
      hiss.connect(band);
      return { band, level: out.gain };
    };
    const below = filter(ctx, 'highpass', 26, 0.5, this.around);
    this.press = layer('lowpass', 70, 0.6, below);
    this.squeal = [layer('bandpass', 2350, 24), layer('bandpass', 3720, 30)];
    this.friction = layer('bandpass', 420, 0.9);
    this.pump = layer('bandpass', 165, 1.6);
    this.slide = layer('bandpass', 760, 1.1);
    this.rain = layer('bandpass', 2600, 0.5);
    this.dress();
  }
  async load(name) {
    try {
      const r = await fetch(`${this.base}${name}.mp3`);
      if (!r.ok) throw new Error(`${r.status}`);
      return await this.ctx.decodeAudioData(await r.arrayBuffer());
    } catch {
      this.missing.add(name); // the rest of the sound does without it
      return null;
    }
  }
  /** @param {import('../sim/rakes.js').Rake} rake whose sound it is from now on */
  setRake(rake) {
    this.rake = rake || PLAIN;
    if (this.train) this.dress();
  }
  /** no two trains have quite the same body */
  dress() {
    const [low, mid, where, pace] = character(this.rake.id);
    aim(this.ctx, this.colour[0].gain, BODY + low * 2, 0.3);
    aim(this.ctx, this.colour[1].gain, mid * 2.6, 0.3);
    aim(this.ctx, this.colour[1].frequency, 620 * 2 ** (where * 0.7), 0.3);
    this.pace = 1 + pace * 0.045;
    this.chimeTone = null;
  }
  /**
   * Call every frame.
   * @param {{dt: number, v: number, a?: number, notch?: number, kind?: 'via'|'ramp'|'bore'|'yard', curve?: number, grade?: number, inside?: 'cab'|'saloon'|'out', load?: number, gap?: number,
   *   doors?: {left: number, right: number}, station?: boolean, street?: number, rain?: number, others?: {d: number, v: number}[], points?: boolean}} state gap: metres from the listener to the train when outside
   */
  update(state) {
    if (!this.train || this.paused) return;
    if (this.asleep) this.wake();
    this.since += state.dt;
    this.run += Math.abs(state.v || 0) * state.dt;
    if (this.since < STEP) return;
    const m = mix(state, this.rake.voice, this.gains);
    this.roll(state, m);
    this.machines(state, m, this.since);
    this.since = 0;
    this.run = 0;
  }
  roll(state, m) {
    const { ctx, beds } = this;
    const v = Math.abs(state.v || 0);
    aim(ctx, this.cut.frequency, m.cut, 0.2);
    if (beds) {
      const rate = this.pace * (0.86 + 0.0075 * v);
      for (const name of ['saloon', 'cruise', 'tunnel', 'beside']) beds[name]?.set(m[name], 0.35, rate);
      beds.pass?.set(m.pass, 0.12, 1.02);
      for (const name of ['hall', 'street', 'air']) beds[name]?.set(m[name], 0.5);
    }
    this.drive.update(this.rake.voice, v, state.notch ?? Math.max(-1, Math.min(1, state.a || 0)), m);
    aim(ctx, this.press.level, m.press, 0.4);
    aim(ctx, this.rain.level, m.rain, 0.8);
    this.rails.advance(this.run, v, state.points ? 'points' : state.kind || 'via', state.inside, (after, strength) => {
      const sound = this.knocks[Math.floor(Math.random() * KNOCKS)];
      once(ctx, sound, this.knockOut, { at: ctx.currentTime + 0.02 + after, loud: strength * m.knock * 0.3, rate: 0.92 + 0.16 * Math.random() });
    });
  }
  machines(state, m, dt) {
    const { ctx } = this;
    const v = Math.abs(state.v || 0);
    const drift = 1 + 0.012 * Math.sin(ctx.currentTime * 1.7) + 0.008 * Math.sin(ctx.currentTime * 4.3);
    this.squeal.forEach(({ band, level }, i) => {
      aim(ctx, band.frequency, (i ? 3720 : 2350) * drift * (0.94 + v * 0.004), 0.15);
      aim(ctx, level, m.squeal * (i ? 0.02 : 0.034), 0.3);
    });
    aim(ctx, this.friction.level, m.friction * 0.055, 0.12);
    aim(ctx, this.friction.band.frequency, 260 + 120 * v, 0.15);
    if (this.moving && v < 0.02) this.settle(m);
    this.moving = v > 0.15 || (this.moving && v >= 0.02);
    this.pumpFor = (this.pumpFor ?? between(PUMP.rest)) - dt;
    if (this.pumpFor < 0) {
      this.pumping = !this.pumping;
      this.pumpFor = between(this.pumping ? PUMP.run : PUMP.rest);
    }
    aim(ctx, this.pump.level, this.pumping ? 0.05 * m.air : 0, 0.7);
    const place = m.speech * (state.inside === 'out' ? 0.9 : 1);
    aim(ctx, this.spoken.train.gain, place, 0.2);
    aim(ctx, this.speakers.train.frequency, state.inside === 'out' ? 2200 : 9000, 0.2);
    aim(ctx, this.spoken.hall.gain, state.inside === 'out' ? 1 : 0.35, 0.2);
    aim(ctx, this.speakers.hall.frequency, state.inside === 'out' ? 9000 : 1800, 0.2);
  }
  /** the train comes to rest: the body rocks back once, and the parking brakes take hold */
  settle(m) {
    const { ctx } = this;
    once(ctx, this.knocks[0], this.knockOut, { at: ctx.currentTime + 0.12, loud: 0.07 * m.knock, rate: 0.55 });
    once(ctx, this.knocks[2], this.knockOut, { at: ctx.currentTime + 0.85, loud: 0.035 * m.knock, rate: 1.25 });
  }
  /** the tones that say the doors are about to close */
  chime() {
    if (!this.train) return;
    this.chimeTone ??= toBuffer(this.ctx, doorTone(operatorOf(this.rake.line)));
    once(this.ctx, this.chimeTone, this.train, { loud: 0.55 * Math.max(0.25, this.gains.door ?? 1) });
  }
  /** the same as chime() */
  doorChime() {
    this.chime();
  }
  /** @param {boolean} open whether they begin to open or to close */
  doors(open) {
    if (!this.train) return;
    const { ctx, slide } = this;
    const [now, loud] = [ctx.currentTime, this.gains.door ?? 1];
    const lasts = open ? 1.5 : 2.1;
    const from = now + (open ? 0.35 : 0.05);
    slide.band.frequency.setTargetAtTime(open ? 820 : 640, from, 0.3);
    slide.level.cancelScheduledValues(now);
    slide.level.setTargetAtTime(0.016 * loud, from, 0.16);
    slide.level.setTargetAtTime(0, from + lasts, 0.12);
    const clip = this.files?.[open ? 'open' : 'shut'];
    if (clip) once(ctx, clip, this.train, { at: open ? now + 0.02 : from + lasts - 0.02, loud: (open ? 0.2 : 0.24) * loud });
  }
  /** @param {boolean} on held down or let go */
  horn(on) {
    if (!this.train || on === !!this.blowing) return;
    const { ctx } = this;
    if (on) {
      const out = gain(ctx, filter(ctx, 'lowpass', this.gains.speech < 0.5 ? 2600 : 1500, 0.6, this.train), 0);
      const tones = HORN.map((hz, i) => {
        const tone = ctx.createOscillator();
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(hz * 0.985, ctx.currentTime);
        tone.frequency.setTargetAtTime(hz, ctx.currentTime, 0.05);
        tone.connect(gain(ctx, out, [0.5, 0.36, 0.3][i]));
        tone.start();
        return tone;
      });
      out.gain.setTargetAtTime(0.2, ctx.currentTime, 0.035);
      this.blowing = { out, tones };
      return;
    }
    const { out, tones } = this.blowing;
    this.blowing = null;
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
    for (const tone of tones) tone.stop(ctx.currentTime + 0.6);
    tones[0].onended = () => out.disconnect();
  }
  /** where an announcer's voice goes in @param {'train'|'hall'} which loudspeakers @returns {AudioNode | null} null before start() */
  speaker(which) {
    return this.spoken?.[which] || null;
  }
  /** @param {boolean} on somebody speaks: the train steps back a little */
  duck(on) {
    if (this.train && !this.asleep) aim(this.ctx, this.train.gain, on ? DUCK : 1, on ? 0.15 : 0.6);
  }
  /** @param {boolean} on */
  pause(on) {
    this.paused = on;
    if (!this.ctx?.suspend) return;
    if (on) this.ctx.suspend();
    else this.ctx.resume();
  }
  /** Silence, until the next update(): the same sound serves one drive after the other. */
  stop() {
    this.paused = false;
    if (!this.train) return;
    this.horn(false);
    this.asleep = true;
    aim(this.ctx, this.train.gain, 0, 0.12);
    clearTimeout(this.rest);
    this.rest = setTimeout(() => this.asleep && this.ctx.suspend(), 1500); // saves the battery in the menu
  }
  wake() {
    this.asleep = false;
    clearTimeout(this.rest);
    if (this.ctx.state === 'suspended' && !this.offline) this.ctx.resume();
    aim(this.ctx, this.train.gain, 1, 0.3);
  }
  /** @param {number} k 0..1; it stays so through updates, pauses and new drives until it is called again */
  volume(k) {
    this.level = Math.max(0, Math.min(1, k));
    if (this.master) aim(this.ctx, this.master.gain, this.level, 0.05);
  }
}
