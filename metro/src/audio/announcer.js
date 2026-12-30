// The metro's announcers: Marathi first, then Hindi, then English. What is said is put together in announcer/compose.js from clips made by tools/voice.
import { compose, EVENTS, labelOf } from './announcer/compose.js';
import { callTone, operatorOf, toBuffer } from './announcer/chime.js';

const BETWEEN = { clips: 0.16, langs: 0.42 }; // seconds of silence
const KEEP = 60; // decoded clips kept at hand
const FADE = 0.1; // seconds in which an announcement that is cut short dies away
/** events with a chime in front of them */
const CHIMES = new Set(['welcome', 'next', 'arriving', 'terminus', 'turn', 'reversed', 'platform', 'delay', 'crowd']);
/** Announcements wait for each other, except these, which make what is being said out of date. */
const REPLACES = {
  arriving: ['next', 'welcome', 'reversed', 'delay', 'crowd'],
  terminus: ['next', 'welcome', 'reversed', 'delay', 'crowd', 'arriving'],
  doors: ['welcome', 'stop', 'mind', 'platform', 'crowd', 'delay', 'reversed', 'arriving'],
  turn: ['stop', 'mind', 'next'],
  next: ['welcome', 'stop', 'mind', 'platform', 'crowd'],
};

export class Announcer {
  /**
   * @param {import('./sound.js').MetroSound | AudioContext} sound the game's sound, or any audio context
   * @param {{base?: string}} [where] folder of the audio files, relative to the page
   */
  constructor(sound, { base = 'metro/audio/' } = {}) {
    this.sound = sound;
    this.base = `${base}voice/`;
    this.clips = new Map();
    this.tones = new Map();
    this.listeners = new Set();
    /** clips that were asked for and are not there */
    this.missing = new Set();
    this.level = 1;
    this.now = null;
    this.waiting = null;
  }
  get ctx() {
    return this.sound.createGain ? this.sound : this.sound.ctx;
  }
  /** loads the list of clips; `say` does it by itself when it is needed */
  async ready() {
    this.index ??= fetch(`${this.base}index.json`).then((r) => {
      if (!r.ok) throw new Error(`No announcements: ${r.status} for ${r.url}`);
      return r.json();
    });
    try {
      return await this.index;
    } catch (e) {
      this.index = null; // the next one may try again
      throw e;
    }
  }
  /** @param {(line: {lang: 'mr'|'hi'|'en', text: string} | null) => void} cb told whenever a language begins, and null when all has been said @returns {() => void} call it to be told no more */
  onLine(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  /**
   * Announces something. It waits until the one before has been said, or takes its place if that is no longer true; it is dropped if a newer one is waiting too.
   * @param {'welcome'|'next'|'arriving'|'stop'|'terminus'|'turn'|'reversed'|'doors'|'platform'|'mind'|'delay'|'crowd'} event
   * @param {{line?: string, stop?: object, dest?: object, side?: 'left'|'right', last?: boolean, change?: string[], mins?: number}} [data]
   * @returns {Promise<boolean>} whether it was said to the end
   */
  async say(event, data = {}) {
    if (!this.ctx || !EVENTS[event] || data.open) return false; // doors that open speak for themselves
    const mine = { event, data, over: false };
    this.waiting = mine;
    if (this.now && REPLACES[event]?.includes(this.now.event)) this.hush(this.now);
    while (this.now && this.waiting === mine) await this.now.done;
    if (this.waiting !== mine) return false;
    this.waiting = null;
    this.now = mine;
    mine.done = this.perform(mine)
      .catch((e) => {
        this.missing.add(String(e.message || e));
        return false;
      })
      .finally(() => {
        if (this.now === mine) this.now = null;
        this.tell(null);
        this.sound.duck?.(false);
      });
    return mine.done;
  }
  tell(line) {
    for (const cb of this.listeners) cb(line);
  }
  async perform(mine) {
    const index = await this.ready();
    const { parts, missing } = compose(index, mine.event, mine.data);
    for (const id of missing) this.missing.add(id);
    if (!parts.length) return false;
    const sounds = parts.map((p) => Promise.all(p.clips.map((id) => this.clip(p.lang, id))));
    const first = await sounds[0];
    if (mine.over) return false;
    mine.out = this.output(mine.event);
    this.sound.duck?.(true);
    if (CHIMES.has(mine.event)) await this.play(mine, [this.tone(labelOf(index, mine.data.line))]);
    for (const [k, part] of parts.entries()) {
      const buffers = (k ? await sounds[k] : first).filter(Boolean);
      if (mine.over) return false;
      if (!buffers.length) continue;
      this.tell({ lang: part.lang, text: part.text });
      await this.play(mine, buffers, k < parts.length - 1 ? BETWEEN.langs : 0);
    }
    return !mine.over;
  }
  /** its own volume, so that it can be faded, on the loudspeakers of the train or of the station */
  output(event) {
    const out = this.ctx.createGain();
    out.gain.value = this.level;
    out.connect(this.sound.speaker?.(event === 'platform' ? 'hall' : 'train') || this.ctx.destination);
    return out;
  }
  /** plays clips one after the other; done when the last one ends */
  play(mine, buffers, rest = 0) {
    let at = this.ctx.currentTime + 0.02;
    return new Promise((resolve) => {
      mine.release = resolve;
      buffers.forEach((buffer, i) => {
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(mine.out);
        source.start(at);
        at += buffer.duration + BETWEEN.clips;
        if (i === buffers.length - 1) source.onended = () => (rest && !mine.over ? this.pause(mine, rest, resolve) : resolve());
      });
    });
  }
  /** a silence, on the clock of the sound so that it stops when the game is paused */
  pause(mine, seconds, then) {
    const wait = this.ctx.createConstantSource();
    wait.offset.value = 0;
    wait.connect(mine.out);
    wait.onended = then;
    wait.start();
    wait.stop(this.ctx.currentTime + seconds);
  }
  tone(label) {
    const operator = operatorOf(label);
    if (!this.tones.has(operator)) this.tones.set(operator, toBuffer(this.ctx, callTone(operator)));
    return this.tones.get(operator);
  }
  /** @returns {Promise<AudioBuffer | null>} null, and noted in `missing`, when there is none */
  clip(lang, id) {
    const key = `${lang}/${id}`;
    const known = this.clips.get(key);
    this.clips.delete(key);
    const clip = known || this.load(key);
    this.clips.set(key, clip); // the latest used is the last
    if (this.clips.size > KEEP) this.clips.delete(this.clips.keys().next().value);
    return clip;
  }
  async load(key) {
    try {
      const r = await fetch(`${this.base}${key}.mp3`);
      if (!r.ok) throw new Error(`${r.status}`);
      return await this.ctx.decodeAudioData(await r.arrayBuffer());
    } catch {
      this.missing.add(key);
      this.clips.delete(key);
      return null;
    }
  }
  hush(one) {
    one.over = true;
    if (!one.out) return;
    one.out.gain.setTargetAtTime(0, this.ctx.currentTime, FADE / 3);
    setTimeout(
      () => {
        one.out.disconnect();
        one.release?.();
      },
      FADE * 1000 + 40,
    );
  }
  /** silence at once, and nothing of what was waiting */
  stop() {
    this.waiting = null;
    if (this.now) this.hush(this.now);
  }
  /** @param {number} k 0..1 */
  volume(k) {
    this.level = Math.max(0, Math.min(1, k));
    if (this.now?.out) this.now.out.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.05);
  }
}
