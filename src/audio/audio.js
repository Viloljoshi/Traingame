// The sound desk. Trains are worked out from their wheels, motors and air (src/audio/dsp); the horn and the crowds are cut from recordings made on Mumbai locals.
import { Crew } from './crew.js';
import { moveDoors } from './doors.js';
import { drive, panOf, placeOf } from './drive.js';
import { distantHorn, ownHorn } from './horn.js';
import { Motormen } from './motormen.js';
import { TrainVoice, loadTrainSound } from './trainVoice.js';

const FILES = {
  busy: 'audio/busy.mp3',
  platform: 'audio/platform.mp3',
  horn: 'audio/horn.mp3',
  knocks: 'audio/knocks.wav',
  clatter: 'audio/clatter.wav',
};
const OWN_LEVEL = { cab: 0.72, coach: 0.85, door: 0.95, under: 1, out: 1 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export class Sound {
  constructor() {
    this.on = false;
    this.vol = 0.85;
    this.buf = {};
    this.spot = {}; // scratch: a place on the map
  }
  start() {
    if (this.ctx) return void this.ctx.resume();
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -5; // only there to catch pile-ups; it must not pump on every knock
    limiter.ratio.value = 12;
    limiter.knee.value = 4;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.12;
    limiter.connect(c.destination);
    this.out = this.gain(this.vol, limiter); // everything
    this.master = this.gain(1, this.out); // the world: ducked under announcements
    this.white = this.noise(17, () => Math.random() * 2 - 1);
    let b = 0;
    this.brown = this.noise(13, () => (b = (b + 0.03 * (Math.random() * 2 - 1)) / 1.03) * 3.4);
    this.room = c.createConvolver();
    this.room.buffer = this.impulse(1.6);
    this.wet = this.gain(0, this.master);
    this.room.connect(this.wet);
    this.slap = c.createDelay(1); // houses beside the line throw a horn back
    this.slap.delayTime.value = 0.31;
    this.slap.connect(this.filter('lowpass', 1500, 0.5)).connect(this.gain(0.35, this.master));
    this.buildLoops();
    this.crew = new Crew();
    this.motormen = new Motormen();
    this.on = true;
    this.load().catch((e) => console.error('Track sound could not be loaded', e));
  }
  buildLoops() {
    this.rain = this.loop(this.white, 'highpass', 2400, 0.3);
    this.rainLow = this.loop(this.brown, 'bandpass', 420, 0.5);
    this.release = null;
  }
  async load() {
    await Promise.all(Object.entries(FILES).map(async ([k, url]) => (this.buf[k] = await this.fetchClip(url))));
    this.crowds = ['busy', 'platform'].map((k, i) => this.bed(this.buf[k], i));
    await loadTrainSound(this.ctx);
    this.own = new TrainVoice(this.ctx, [this.master, this.room], { seed: 11 });
    this.own.give(this.buf);
    this.outside = this.filter('lowpass', 12000, 0.5); // what the coach walls let in from the next track
    this.beside = this.ctx.createStereoPanner(); // and from which side
    this.outside.connect(this.beside).connect(this.master);
    this.outside.connect(this.room);
    this.met = new TrainVoice(this.ctx, [this.outside], { seed: 29, drives: false });
    this.met.give(this.buf);
  }
  /** the murmur of a platform: two copies far apart in a long recording, so the ear never finds the join */
  bed(buffer, i) {
    const level = this.gain(0, this.master);
    level.connect(this.room);
    for (const k of [0, 1]) {
      const s = this.ctx.createBufferSource();
      Object.assign(s, { buffer, loop: true });
      s.playbackRate.value = 1 - 0.031 * k - 0.013 * i;
      s.connect(this.gain(0.7, level));
      s.start(0, buffer.duration * (0.07 + 0.47 * k));
    }
    return level.gain;
  }
  async fetchClip(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return this.ctx.decodeAudioData(await r.arrayBuffer());
  }
  /** Freezes every sound where it is, voices included; false carries on from the same point. */
  pause(v) {
    if (!this.ctx) return;
    if (v) this.horn(false);
    this.set(this.out.gain, v ? 0 : this.vol, 0.01);
    if (v) this.ctx.suspend();
    else this.ctx.resume();
  }
  mute(v) {
    this.vol = v ? 0 : 0.85;
    if (this.on) this.set(this.out.gain, this.vol);
  }

  /* ---------- building blocks ---------- */
  gain(v, to) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }
  noise(s, f) {
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * s, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = f();
    return b;
  }
  impulse(s) {
    const c = this.ctx;
    const b = c.createBuffer(2, c.sampleRate * s, c.sampleRate);
    for (const ch of [0, 1]) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    }
    return b;
  }
  filter(type, f, q) {
    const l = this.ctx.createBiquadFilter();
    l.type = type;
    l.frequency.value = f;
    l.Q.value = q;
    return l;
  }
  loop(buf, type, f, q) {
    const s = this.ctx.createBufferSource();
    const l = this.filter(type, f, q);
    const g = this.gain(0, this.master);
    s.buffer = buf;
    s.loop = true;
    s.connect(l).connect(g);
    g.connect(this.room);
    s.start(0, Math.random() * buf.duration);
    return { g: g.gain, f: l.frequency, r: s.playbackRate };
  }
  /** sends something out into the open: a dull answer from the houses, and the long wash behind it */
  echo(node, level) {
    const g = this.gain(level, this.slap);
    g.connect(this.room);
    node.connect(g);
  }
  set(p, v, t = 0.06) {
    p.setTargetAtTime(v, this.ctx.currentTime, t);
  }
  /** one noise burst: buffers, couplers, door clunks. @param {number} rise seconds until it is loudest */
  hit(f, dur, vol, when = 0, q = 1.2, buf = this.brown, rise = 0.006) {
    if (!this.on || vol < 0.001) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    const g = this.gain(0, this.master);
    s.buffer = buf;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(this.filter('bandpass', f, q)).connect(g);
    g.connect(this.room);
    s.start(t, Math.random() * 2, dur + 0.1);
  }
  /** a small electric motor at work, `when` seconds from now */
  whir(when, dur, { from, to, level }) {
    if (!this.on) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.gain(0, this.master);
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(from * 0.6, t);
    o.frequency.linearRampToValueAtTime(to, t + dur * 0.3);
    o.frequency.setValueAtTime(to, t + dur * 0.8);
    o.frequency.linearRampToValueAtTime(from * 0.7, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + dur * 0.2);
    g.gain.setValueAtTime(level, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(this.filter('lowpass', 900, 0.7)).connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  tone(f, dur, vol, when = 0, type = 'sine') {
    if (!this.on) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.gain(0, this.master);
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  /* ---------- one-off sounds ---------- */
  bell(n = 2) {
    for (let i = 0; i < n; i++)
      for (const [f, v] of [
        [1480, 0.13],
        [2230, 0.06],
        [3520, 0.03],
      ])
        this.tone(f, 0.5, v, i * 0.42);
  }
  caution() {
    this.tone(880, 0.18, 0.08);
    this.tone(660, 0.24, 0.08, 0.2);
  }
  buzzer() {
    for (let i = 0; i < 8; i++) this.tone(720, 0.16, 0.08, i * 0.22, 'square');
  }
  doorsMoving() {
    if (this.on) moveDoors(this, { open: !!this.player?.doors, ac: !!this.player?.t.rake.ac });
  }
  /** the couplers take up the slack, coach by coach. @param {number} k 0..1 how hard she pulls */
  pullAway(k = 1) {
    for (let i = 0; i < 4; i++) this.hit(92 - i * 7, 0.15, 0.4 * k * 0.6 ** i, 0.1 + i * 0.15);
  }
  /** the last small lurch as the coaches rock back. @param {number} k 0..1: nothing when the brake was eased off in time */
  standstill(k) {
    this.hit(68, 0.28, 0.75 * k);
    this.hit(83, 0.22, 0.36 * k, 0.34);
    this.hit(320, 0.06, 0.2 * k, 0.05);
  }
  horn(on) {
    if (!this.on || !this.buf.horn || on === !!this.release) return;
    if (on) {
      this.release = ownHorn(this, this.buf.horn);
      return;
    }
    this.release();
    this.release = null;
  }
  /** another motorman's horn. @param {number} near 0..1 @param {{pitch: number, blasts: number[], closing: number}} how blasts in seconds, closing speed in m/s */
  farHorn(near, how) {
    if (this.on && this.buf.horn) distantHorn(this, this.buf.horn, { along: (1 - near) * 480, off: 6, ...how });
  }
  crash(k) {
    this.hit(70, 2.6, 2.4 * k);
    this.hit(240, 1.8, 2 * k, 0.02, 0.6);
    this.hit(2600, 1.5, 0.8 * k, 0.04, 0.5, this.white);
    for (let i = 0; i < 26; i++) this.hit(300 + Math.random() * 3200, 0.3 + Math.random() * 0.6, 0.7 * k * Math.random(), 0.1 + Math.random() * 2.6, 3, this.white);
    for (let i = 0; i < 12; i++) this.tone(400 + Math.random() * 1700, 0.5, 0.07 * k, Math.random() * 1.8, 'triangle');
  }

  /* ---------- every frame ---------- */
  /**
   * @param {number} dt seconds @param {object} p the player
   * @param {{view: string, cam?: string, ear?: number, off?: number, near?: number, at?: {x: number, y: number, lx: number, ly: number}, pass?: object, flag: number, wet: boolean, crowd: number, roof: boolean, speaking: boolean, thunk: boolean}} env
   * cam: name of the camera view; at: where the listener is on the map and which way they look
   */
  update(dt, p, env) {
    if (!this.on) return;
    this.player = p;
    const near = env.near ?? 1; // 1 beside the train, 0 far away
    const place = placeOf(env, p.t.len);
    this.set(this.master.gain, env.speaking ? 0.6 : 1, 0.15);
    this.set(this.wet.gain, env.flag === 2 ? 0.55 : env.roof ? 0.16 : env.flag === 1 ? 0.1 : 0.03, 0.25);
    if (this.own) this.trains(dt, p, env, place, near);
    this.lurch(p.t, OWN_LEVEL[place] * near);
    this.weather(env);
    this.crowdBed(env.crowd * (place === 'cab' ? 0.12 : env.view === 'cab' ? 0.4 : 1)); // the platform is hardly heard through a closed cab
    if (env.thunk) this.hit(230, 0.09, 0.16);
  }
  trains(dt, p, env, place, near) {
    const indoors = env.view === 'cab';
    this.own.update(p.t.path, drive(p, { ear: env.ear ?? 3, off: env.off ?? 1, near: near * OWN_LEVEL[place], place }));
    if (this.crew.update(dt, p)) this.own.dump();
    const m = env.pass;
    if (m) {
      this.met.update(m.path, m.state);
      this.set(this.beside.pan, m.pan ?? 0, 0.1);
    } else this.met.silence();
    this.set(this.outside.frequency, indoors ? (p.t.rake.ac || p.t.rake.autoDoors ? 1100 : place === 'cab' ? 1900 : 5200) : 12000, 0.2);
    this.others(dt, p, env, indoors);
  }
  /** horns of the other trains around */
  others(dt, p, env, indoors) {
    if (!p.sim || !this.buf.horn) return;
    const me = this.listener(p, env);
    for (const toot of this.motormen.update(dt, p.sim, p.t, me)) {
      const a = toot.train.path.at(toot.train.p, {});
      distantHorn(this, this.buf.horn, toot, indoors ? 0.46 : 0.62, panOf(me, a.x - me.x, a.y - me.y));
    }
  }
  /** where the ear is on the map and how it moves; without word from the game, at the front of the player's train */
  listener(p, env) {
    const a = p.t.path.at(p.t.p, this.spot);
    const riding = env.view === 'cab' || !env.at;
    const v = riding ? p.t.v : 0;
    return { x: env.at?.x ?? a.x, y: env.at?.y ?? a.y, vx: a.tx * v, vy: a.ty * v, lx: env.at?.lx ?? a.tx, ly: env.at?.ly ?? a.ty };
  }
  lurch(t, k) {
    if (this.moving && t.v < 0.02) this.standstill(clamp((this.slowing - 0.18) / 0.8) * k);
    else if (this.moving === false && t.v > 0.08) this.pullAway(clamp(0.2 + t.a) * k);
    this.moving = this.moving ? t.v >= 0.02 : t.v > 0.08;
    if (t.v > 0.05) this.slowing = Math.max(0, -t.a); // how hard she was still braking just before the stand
  }
  weather(env) {
    const open = env.wet && env.flag !== 2;
    this.set(this.rain.g, open ? (env.view === 'cab' ? 0.05 : 0.11) : 0, 0.3);
    this.set(this.rainLow.g, open ? 0.3 : 0, 0.3);
  }
  crowdBed(level) {
    if (!this.crowds) return;
    this.set(this.crowds[0], level * 0.6, 0.4);
    this.set(this.crowds[1], level * 0.45, 0.4);
  }
}
