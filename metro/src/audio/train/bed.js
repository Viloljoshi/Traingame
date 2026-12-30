// A recording that goes on for as long as it is wanted without ever being heard to repeat:
// overlapping stretches of it, each from another place, of another length and at a slightly different speed.
import { aim, gain } from './nodes.js';

const STRETCH = [4.6, 8.4]; // seconds
const OVER = [2, 3.4]; // seconds of crossfade
const AHEAD = 0.6; // seconds before a stretch is due that it is prepared
const SPREAD = 0.55; // how far apart the two streams are heard
const STAY = 3; // seconds a bed goes on after it was turned down to nothing
const RECENT = 4; // places that are not used again at once
const STEPS = 48;
const RISE = Float32Array.from({ length: STEPS }, (_, i) => Math.sin(((i / (STEPS - 1)) * Math.PI) / 2));
const FALL = RISE.slice().reverse();
const between = ([a, b]) => a + (b - a) * Math.random();

/** one stream of stretches */
class Stream {
  constructor(ctx, sound, to, pan) {
    this.ctx = ctx;
    this.sound = sound;
    this.out = ctx.createStereoPanner();
    this.out.pan.value = pan;
    this.out.connect(to);
    this.due = 0;
    this.over = 0.4;
    this.used = [];
  }
  /** a place in the recording away from the last few */
  place(length) {
    const room = Math.max(0, this.sound.duration - length - 0.05);
    let at = 0;
    for (let i = 0; i < 8; i++) {
      at = Math.random() * room;
      if (this.used.every((u) => Math.abs(u - at) > 1.7)) break;
    }
    this.used.push(at);
    if (this.used.length > RECENT) this.used.shift();
    return at;
  }
  tick(rate) {
    const { currentTime: now } = this.ctx;
    if (this.due < now) {
      this.due = now + 0.01;
      this.over = 0.4;
    }
    if (this.due > now + AHEAD) return;
    const speed = rate * (0.97 + 0.06 * Math.random());
    const length = Math.min(between(STRETCH), (this.sound.duration - 0.1) / speed);
    const next = Math.min(between(OVER), length * 0.45);
    const s = this.ctx.createBufferSource();
    const g = gain(this.ctx, this.out, 0);
    s.buffer = this.sound;
    s.playbackRate.value = speed;
    s.connect(g);
    g.gain.setValueCurveAtTime(RISE, this.due, Math.min(this.over, length * 0.45));
    g.gain.setValueCurveAtTime(FALL, this.due + length - next, next);
    s.start(this.due, this.place(length * speed));
    s.stop(this.due + length + 0.02);
    s.onended = () => g.disconnect();
    this.due += length - next;
    this.over = next;
  }
}

export class Bed {
  /** @param {BaseAudioContext} ctx @param {AudioBuffer} sound @param {AudioNode} to */
  constructor(ctx, sound, to) {
    this.ctx = ctx;
    this.out = gain(ctx, to, 0);
    this.streams = [-SPREAD, SPREAD].map((pan) => new Stream(ctx, sound, this.out, pan));
    this.quiet = -STAY;
  }
  /** @param {number} level gain wanted @param {number} [glide] seconds @param {number} [rate] speed of the recording for the stretches that begin now */
  set(level, glide = 0.25, rate = 1) {
    aim(this.ctx, this.out.gain, level, glide);
    if (level > 0.0008) this.quiet = this.ctx.currentTime;
    if (this.ctx.currentTime - this.quiet < STAY) for (const s of this.streams) s.tick(rate);
  }
}
