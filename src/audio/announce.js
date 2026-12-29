// The announcer: which recorded phrases make up a call, and the loudspeakers they are heard from.
// Clips lie in public/audio/voice: real/ is cut from recordings of the station announcer, made/ is the computer's voice for what was never recorded.
// fit/ is that voice brought to the pitch, pace and echo of the recorded one, for the odd station name missing from a recorded list of stops.
// Apart from those names a sentence is always wholly one voice or the other. Every call goes Marathi, Hindi, English.
export const LANGS = ['mr', 'hi', 'en'];

const PAUSE = { word: 0, clause: 0.05, sentence: 0.34, language: 0.75 }; // seconds, beside the little silence every clip ends with
const LATE = [5, 10, 15, 20, 30]; // minutes that can be said
/** Seconds between the end of the voice, not of its echo, and the next clip in a list of stops; `on` is measured on the recordings */
const FLOW = { on: 0.06, next: 0.3 };
export const SAFETY = ['tracks', 'moving', 'edge', 'roof', 'bags', 'door'];

/** Named expresses: clip name and how the timetable spells the train. The first that fits is used. */
export const EXPRESSES = Object.entries({
  mandovi: /mandovi/,
  nandigram: /nandigram/,
  tutari: /tutari/,
  queen: /deccan queen/,
  deccan: /deccan/,
  sinhagad: /sinhagad/,
  konark: /konark/,
  koyna: /koyna/,
  udyan: /udyan/,
  godan: /godan/,
  kamayani: /kamayani/,
  janshatabdi: /jan ?shta?a?b/,
  shatabdi: /shatabdi/,
  vidarbha: /vidarbha/,
  panchavati: /panchava?ti/,
  siddheshwar: /siddhesh?war/,
  pragati: /pragati/,
  punjab: /punjab mail/,
  sevagram: /sevagram/,
  chennai: /chennai/,
  duronto: /duronto/,
  pushpak: /pushpak/,
  matsyagandha: /matsyagand/,
  hussainsagar: /huss?ainsagar/,
  gitanjali: /gitanjali/,
  howrah: /howrah mail/,
  gujaratmail: /gujarat mail/,
  golden: /golde?n temple/,
  ranee: /flying ranee/,
  paschim: /paschim/,
  karnavati: /karnavati/,
  rajdhani: /rajdhani/,
  avantika: /avantika/,
  saurashtra: /saurashtra/,
  netravati: /netravat/,
  devagiri: /devagiri/,
  mahalaxmi: /mahalaxmi/,
  tapovan: /tapovan/,
  konkankanya: /konkan kanya/,
  vande: /vande ?bharat/,
  amrit: /amrit ?bharat/,
  tejas: /tejas/,
  indrayani: /indrayani/,
  mahanagari: /mahanagari/,
  humsafar: /humsafar/,
  garibrath: /garib ?rath/,
});

/** @param {string} [name] a train's name in the timetable @returns {string} its clip, or '' */
export const expressClip = (name = '') => EXPRESSES.find(([, re]) => re.test(name.toLowerCase()))?.[0] || '';

/* ---------- wording ---------- */

/**
 * What is known of a local train when it is announced.
 * @typedef {object} Local
 * @property {'CR'|'WR'|'HB'} sys
 * @property {string} pf platform number
 * @property {string} to code of its last station
 * @property {boolean} fast
 * @property {number} cars 12 or 15
 * @property {boolean} [ac] air conditioned
 * @property {'come'|'stand'} at
 * @property {[number, number]} [time] hour 0..23 and minute
 * @property {boolean} [sayTime] say the time even when only the computer's voice can
 * @property {boolean} [all] calls everywhere from here
 * @property {string} [upTo] it calls everywhere as far as this station
 * @property {string[]} [halts] the stations it calls at after that, as a fast train
 * @property {boolean} [thenAll] it calls everywhere after those
 * @property {[string, string][]} [runs] stretches between two stations it passes without stopping
 */

/** one clause: the ways it may be said, best first; made: how the computer says it when none is recorded in full */
const clause = (ways, made = ways[0], gap = PAUSE.clause) => ({ ways, made, gap });
const one = (name, gap) => clause([[name]], [name], gap);

/** a platform as it is spoken: the main line side of Mumbai Central has numbers of its own, M1 to M5 on the map */
export const spokenPlatform = (pf) => pf.replace(/^M/, '');
const west = (t) => t.sys === 'WR';
function platformClause(t) {
  const come = `arr-${spokenPlatform(t.pf)}`;
  const stand = `std-${spokenPlatform(t.pf)}`;
  if (t.at === 'stand') return clause([[stand]]);
  return clause(west(t) ? [[come], [stand]] : [[stand], [come]], [come]);
}
/** the hour as it is spoken, on a clock of twelve */
export function timeClips([h, m]) {
  const hour = h % 12 || 12;
  return m ? [`hr-${hour}`, `mn-${m}`] : [`oc-${hour}`];
}
function carClause(t) {
  const kind = `${t.cars >= 15 ? 15 : 12}-${t.fast ? 'f' : 's'}`;
  if (t.ac) return one(`a${kind}`);
  const [here, other] = west(t) ? ['c12w', 'c12'] : ['c12', 'c12w'];
  return kind.startsWith('12') ? clause([[kind.replace('12', here)], [kind.replace('12', other)]], [`c${kind}`]) : one(`c${kind}`);
}
/** "this local ...": the Central announcer and the Western one each have their own way of beginning, either will do */
function thisLocal(t, rest, made) {
  const ways = [
    ['loc', ...rest],
    ['locw', ...rest],
  ];
  return { ...clause(west(t) ? ways.reverse() : ways, [made, ...rest], PAUSE.sentence), flow: true };
}
/** names as English lists them: "Kurla, Dadar and Byculla." */
const listed = (codes) => [...codes.slice(0, -1).map((c) => `n-${c}`), `${codes.length > 1 ? 'an' : 'fin'}-${codes.at(-1)}`];
/** the stations a train calls at, by name */
function haltClause(t, lang) {
  const rest = lang === 'en' ? listed(t.halts) : [...t.halts.map((c) => `n-${c}`), 'halts'];
  const said = t.upTo ? clause([['then', ...rest]], [lang === 'en' ? 'then' : 'loc', ...rest], PAUSE.sentence) : thisLocal(t, rest, 'loc');
  return { ...said, flow: true, lend: true };
}
/** where a train stops from here on, and then where it does not */
function stopClauses(t, lang) {
  return stopParts(t, lang).map((c, i) => (i ? { ...c, after: FLOW.next } : c));
}
function stopParts(t, lang) {
  if (t.all) return [one('all', PAUSE.sentence)];
  const out = [];
  if (t.upTo) out.push(thisLocal(t, [`upto-${t.upTo}`], 'loc'));
  if (t.halts?.length) out.push(haltClause(t, lang), ...(t.thenAll ? [one('then-all')] : []));
  if (t.runs?.length) out.push(thisLocal(t, [...t.runs.map(([a, b]) => `g-${a}-${b}`), ...(lang === 'en' ? [] : ['nohalt'])], 'locw')); // English only names where it is fast
  if (t.runs?.length && !t.halts?.length && t.thenAll) out.push(one('then-all', PAUSE.sentence));
  return out;
}
/** a fast train on its way tells which stretch it now runs through. Without the stretch as one clip its two ends are named: "between these stations" follows. */
function skipClause(t, lang, have) {
  const [a, b] = t.skip;
  if (lang === 'en') return one(`skip-${a}-${b}`, PAUSE.sentence);
  const whole = [`g-${a}-${b}`, 'nohalt'];
  const ends = [`n-${a}`, `n-${b}`, 'nohalt'];
  const { ways } = thisLocal(t, whole, 'locw');
  const made = ['locw', ...(have.made.has(`g-${a}-${b}-${lang}`) ? whole : ends)];
  return { ...clause([...ways, ...thisLocal(t, ends, 'locw').ways], made, PAUSE.sentence), flow: true };
}
/** the time, where it is recorded, or where the computer's voice speaks anyway */
const timeIf = (t, lang, have, beside) => {
  const time = t.time && clause([timeClips(t.time)]);
  const real = (c) => voiceOf(c, lang, have)[0].startsWith('real/');
  return time && (t.sayTime || real(time) || !beside.every(real)) ? [time] : [];
};
/** the train itself: platform, time, destination, coaches */
function trainClauses(t, lang, have, withPlatform = true) {
  const where = withPlatform ? [platformClause(t)] : [];
  const kind = carClause(t);
  if (lang !== 'en') {
    const goal = one(`to-${t.to}`);
    return [...where, ...timeIf(t, lang, have, [...where, goal]), goal, kind];
  }
  const what = clause(
    kind.ways.map((w) => [...w, `n-${t.to}`]),
    [...kind.made, `n-${t.to}`],
  );
  return [...where, what, ...timeIf(t, lang, have, [what])];
}

/** Every sort of call as clauses in one language. Each takes (call, language, clips on disk). */
export const CALLS = {
  /** a local arriving, or standing at the platform before it starts */
  local: (t, lang, have) => [...trainClauses(t, lang, have), ...stopClauses(t, lang)],
  /** a local that ends its run here */
  ends: (t) => [platformClause(t), one('ends')],
  /** a local that is behind time, in the order of the recording: time, destination, "slow local expected 15 minutes late today" */
  late: (t, lang, have) => {
    const sorry = one('sorry', PAUSE.sentence);
    if (lang === 'en') return [...trainClauses({ ...t, sayTime: true }, lang, have), one(`late-${t.late}`, PAUSE.sentence), sorry];
    return [clause([timeClips(t.time)]), one(`to-${t.to}`), one(`late-${t.fast ? 'f' : 's'}-${t.late}`), sorry];
  },
  /** a train that will not stop at this platform */
  through: (t) => [one('attn'), one(`thr-${spokenPlatform(t.pf)}`, PAUSE.sentence)],
  express: (t) => [
    one('attn'),
    clause([['trno', ...[...t.no].map((d) => `d-${d}`)]], undefined, PAUSE.sentence),
    ...(t.name ? [one(`x-${t.name}`)] : []),
    one(`xar-${spokenPlatform(t.pf)}`),
  ],
  safety: (t) => [one(`safe-${t.about}`, PAUSE.sentence)],
  /* inside the train */
  next: (t, lang, have) => [
    one(`nx-${t.code}`),
    ...(t.skip ? [skipClause(t, lang, have)] : []),
    ...(t.last ? [one('last', PAUSE.sentence)] : []),
    ...(t.door ? [one(`door-${t.door}`, PAUSE.sentence)] : []),
    ...(t.gap ? [one('gap', PAUSE.sentence)] : []),
  ],
  depart: (t, lang) => {
    const about = lang === 'en' ? [one(`this-${t.to}-${t.fast ? 'f' : 's'}`)] : [one(`to-${t.to}`), carClause(t)];
    return [...about, ...stopClauses(t, lang)];
  },
  runs: (t, lang) => stopClauses(t, lang),
};

/** @param {number} minutes behind time @returns {number} the nearest delay that can be said */
export const sayableDelay = (minutes) => LATE.reduce((a, b) => (Math.abs(b - minutes) < Math.abs(a - minutes) ? b : a));

const NONE = new Set();
/** a list of stops may borrow names that are not on the recordings, as long as most of it is */
function borrowed(ways, on, fit) {
  const names = (w) => w.filter((n) => n.startsWith('n-'));
  return ways.find((w) => w.every((n) => on(n) || (n.startsWith('n-') && fit(n))) && names(w).filter(on).length * 2 >= names(w).length);
}
/** the first way that is recorded in full, otherwise the computer's voice for the whole clause */
function voiceOf({ ways, made, lend }, lang, have) {
  const on = (n) => have.real.has(`${n}-${lang}`);
  const real = ways.find((w) => w.every(on)) || (lend && borrowed(ways, on, (n) => have.fit.has(`${n}-${lang}`)));
  return (real || made).map((n) => `${!real ? 'made' : on(n) ? 'real' : 'fit'}/${n}-${lang}`);
}

/** clauses gathered into sentences: a long pause begins a new one */
const sentences = (clauses) => clauses.reduce((all, c) => (all.length && c.gap < PAUSE.sentence ? [...all.slice(0, -1), [...all.at(-1), c]] : [...all, [c]]), []);

/**
 * A call in one language, every sentence of it in one voice from beginning to end: the recorded announcer's where all its words are on the
 * recordings, otherwise the computer's. English has too little on tape to change voices within a call.
 */
function spoken(call, lang, have) {
  const say = (clips) => sentences(CALLS[call.kind](call, lang, clips).map((c) => ({ gap: c.gap, flow: c.flow, after: c.after, files: voiceOf(c, lang, clips) })));
  const isReal = (s) => s.every((c) => c.files[0].startsWith('real/'));
  const real = say(have);
  if (real.every(isReal)) return real.flat();
  const made = say({ ...have, real: NONE });
  return lang === 'en' ? made.flat() : real.flatMap((s, i) => (isReal(s) ? s : made[i]));
}

/**
 * A call as the files to play, one after another.
 * @param {{kind: string, langs?: string[]}} call its kind (a key of CALLS) and what that kind needs to know
 * @param {{real: Set<string>, made: Set<string>, fit: Set<string>}} have clips on disk
 * @returns {{file: string, gap: number, lang: string, after?: number}[]} gap: seconds of silence before the file; after: instead, seconds from the end of the voice before it, whose echo goes on beneath
 */
export function sentence(call, have) {
  const out = [];
  for (const lang of call.langs || LANGS) {
    let first = true;
    for (const { files, gap, flow, after } of spoken(call, lang, have)) {
      const close = (i) => (i ? flow && FLOW.on : !first && after) || undefined;
      files.forEach((file, i) => out.push({ file, gap: i ? PAUSE.word : first ? PAUSE.language : gap, lang, after: close(i) }));
      first = false;
    }
  }
  if (out.length) out[0].gap = 0;
  return out;
}
/** @returns {{real: Set<string>, made: Set<string>, fit: Set<string>}} */
export const clipSets = (index) => ({ real: new Set(index.real), made: new Set(index.made), fit: new Set(index.fit) });
/**
 * When each clip of a call begins.
 * @param {{from: number, said: number, to: number}[]} clips where in the clip the sound begins, the voice ends and its echo has died away
 * @param {{gap: number, after?: number}[]} parts of sentence() @param {number} [at] when to begin @returns {{starts: number[], end: number}} seconds
 */
export function schedule(clips, parts, at = 0) {
  let [voice, end] = [at, at];
  const starts = clips.map(({ from, said, to }, i) => {
    const { gap, after } = parts[i];
    const start = after === undefined ? end + gap : voice + after;
    voice = start + said - from;
    end = Math.max(end, start + to - from);
    return start;
  });
  return { starts, end };
}

/* ---------- loudspeakers ---------- */

/** Three places a voice comes from. The clips carry the colour of a horn loudspeaker already, so little is added here. The platform's loudspeakers have the tone of the ones in the train, with only the air of the platform about them. taps: the next loudspeakers along the platform, as [seconds later, level, highest frequency, left/right]. */
const SPEAKERS = {
  car: { low: 230, high: 6200, bump: 1.5, at: 2300, drive: 1.3, dry: 1, taps: [[0.009, 0.16, 5000, 0.5]], room: 0.05 },
  near: { low: 230, high: 6200, bump: 1.5, at: 2300, drive: 1.3, dry: 1, taps: [[0.031, 0.16, 5000, -0.5], [0.083, 0.08, 3600, 0.6]], room: 0.12 },
  far: { low: 260, high: 4200, bump: 1.5, at: 2100, drive: 1.3, dry: 0.75, taps: [[0.062, 0.22, 3400, 0.7], [0.127, 0.12, 2600, -0.6]], room: 0.34 },
}; // prettier-ignore

const HISS = 0.02; // before its top is taken off; it ends up some 30 dB below the speech

/** One loudspeaker system. Its nodes are made once and kept; only the clips change. */
class Speaker {
  constructor(sound, kind, room) {
    const o = SPEAKERS[kind];
    const c = sound.ctx;
    this.c = c;
    this.until = 0;
    this.live = [];
    this.out = sound.gain(0, sound.out);
    this.in = c.createGain();
    this.voices = [sound.gain(1, this.in), sound.gain(1, this.in)]; // two in turn, so that a call broken off can fade while the next one begins
    this.wall = sound.filter('lowpass', 14000, 0.4); // coach walls and doors between the loudspeaker and the ear
    this.wall.connect(this.out);
    const horn = this.horn(sound, o);
    horn.connect(sound.gain(o.dry, this.wall));
    this.taps = o.taps.map(([late, level, high, side]) => this.tap(sound, horn, late, level, high, side));
    const wet = sound.gain(o.room, this.wall);
    const send = c.createConvolver();
    send.buffer = room;
    horn.connect(send).connect(wet);
    this.hiss = this.openMicrophone(sound);
  }
  /** the faint hiss of the amplifier while the microphone is open: it lies under recorded and computer clauses alike and binds them */
  openMicrophone(sound) {
    const c = this.c;
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const soft = 1 - Math.exp((-2 * Math.PI * 900) / c.sampleRate); // dull, like the hum and hiss on the recordings, not a bright rush of air
    let v = 0;
    noise.getChannelData(0).forEach((_, i, d) => (d[i] = v += (Math.random() * 2 - 1 - v) * soft));
    const src = c.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const level = sound.gain(0, this.in);
    src.connect(level);
    src.start();
    return level.gain;
  }
  /** a small horn loudspeaker: no bass, no top, a hard middle and a little distortion */
  horn(sound, o) {
    const low = sound.filter('highpass', o.low, 0.8);
    const bump = sound.filter('peaking', o.at, 0.9);
    const high = sound.filter('lowpass', o.high, 0.8);
    const bend = this.c.createWaveShaper();
    bump.gain.value = o.bump;
    bend.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * o.drive) / Math.tanh(o.drive));
    bend.oversample = '2x';
    this.in.connect(low).connect(bump).connect(bend).connect(high);
    return high;
  }
  tap(sound, from, late, level, high, side) {
    const wait = this.c.createDelay(0.5);
    const pan = this.c.createStereoPanner();
    wait.delayTime.value = late;
    pan.pan.value = side;
    pan.connect(this.wall);
    from
      .connect(wait)
      .connect(sound.filter('lowpass', high, 0.5))
      .connect(sound.gain(level, pan));
    return { wait, late };
  }
  /** loudspeakers stand a little differently at every station. @param {number} k 0..1 */
  layout(k) {
    for (const [i, t] of this.taps.entries()) t.wait.delayTime.value = t.late * (0.8 + 0.45 * ((k * (i + 1) * 3.7) % 1));
  }
  get speaking() {
    return this.c.currentTime < this.until;
  }
  /** seconds of speech still to come */
  get left() {
    return Math.max(0, this.until - this.c.currentTime);
  }
  level(v, muffle = 14000, t = 0.12) {
    this.out.gain.setTargetAtTime(v, this.c.currentTime, t);
    this.wall.frequency.setTargetAtTime(muffle, this.c.currentTime, t);
  }
  /** @param {{buffer: AudioBuffer, from: number, said: number, to: number}[]} clips @param {object[]} parts of sentence() */
  play(clips, parts, wait = 0.08) {
    const at = this.c.currentTime + wait;
    const { starts, end } = schedule(clips, parts, at);
    this.hiss.cancelScheduledValues(0);
    this.hiss.setTargetAtTime(HISS, at, 0.02);
    this.voices.reverse();
    const [voice] = this.voices;
    voice.gain.cancelScheduledValues(0);
    voice.gain.setValueAtTime(1, this.c.currentTime);
    this.live = clips.map(({ buffer, from, to }, i) => {
      const src = this.c.createBufferSource();
      src.buffer = buffer;
      src.connect(voice);
      src.start(starts[i], from, to - from);
      return src;
    });
    this.hiss.setTargetAtTime(0, end + 0.15, 0.03);
    this.until = end;
  }
  /** ends what is being said with a short fade */
  hush(t = 0.08) {
    if (!this.speaking) return;
    const now = this.c.currentTime;
    this.voices[0].gain.setTargetAtTime(0, now, t / 5);
    this.hiss.cancelScheduledValues(0);
    this.hiss.setTargetAtTime(0, now, t / 3);
    for (const s of this.live) s.stop(now + t);
    this.live = [];
    this.until = 0;
  }
}

const QUIET = 0.004; // below this a clip has not begun yet
const ECHO = 0.04; // of the loudest moment: what is weaker after the last word is only the echo
/** where the voice itself ends, before its echo @param {Float32Array} d @param {number} n samples in a hundredth of a second */
function voiceEnd(d, n) {
  const loud = Array.from({ length: Math.floor(d.length / n) }, (_, i) => Math.sqrt(d.subarray(i * n, (i + 1) * n).reduce((s, v) => s + v * v, 0) / n));
  const top = Math.max(...loud);
  return (loud.findLastIndex((v) => v > top * ECHO) + 1) * n;
}
/** where the speech in a clip begins and ends; mp3 adds a little silence at both ends */
function speech(buffer) {
  const d = buffer.getChannelData(0);
  let a = 0;
  let b = d.length - 1;
  while (a < b && Math.abs(d[a]) < QUIET) a++;
  while (b > a && Math.abs(d[b]) < QUIET) b--;
  const to = Math.min(buffer.duration, b / buffer.sampleRate + 0.012);
  const said = Math.min(to, voiceEnd(d, Math.round(buffer.sampleRate / 100)) / buffer.sampleRate);
  return { buffer, from: Math.max(0, a / buffer.sampleRate - 0.004), said, to };
}

/** noise dying away: the air under a platform roof */
function hall(ctx, seconds) {
  const b = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (const ch of [0, 1]) {
    const d = b.getChannelData(ch);
    let soft = 0;
    for (let i = 0; i < d.length; i++) {
      const k = i / d.length;
      soft += (Math.random() * 2 - 1 - soft) * (0.75 - 0.5 * k); // the echo grows duller as it fades
      d[i] = soft * Math.exp(-5.5 * k) * Math.min(1, i / (ctx.sampleRate * 0.012));
    }
  }
  return b;
}

const KEPT = 100; // decoded clips held in memory, about 30 MB; the longest call needs 50
const CAR_LEVEL = 0.46;

export class Announcer {
  constructor(sound) {
    this.s = sound;
    this.cache = new Map();
    this.rider = null; // set by the game: what the train's own announcer knows about its run
  }
  /** is the train's own announcer talking */
  get speaking() {
    return !!this.speakers?.car.speaking;
  }
  /** @param {'near'|'far'} where @returns {number} seconds it will still be talking */
  left(where) {
    return this.waiting?.[where] ? 60 : this.speakers?.[where].left || 0;
  }
  /** loudspeakers and list of clips, made when first needed */
  async ready() {
    if (!this.speakers) {
      // one set for as long as the page is open, handed from one run to the next
      const make = (room) => Object.fromEntries(Object.keys(SPEAKERS).map((k) => [k, new Speaker(this.s, k, room)]));
      this.speakers = this.s.loudspeakers ||= make(hall(this.s.ctx, 1.1));
      this.waiting = {};
      this.turn = { car: 0, near: 0, far: 0 };
    }
    this.have ||= fetch('audio/voice/index.json').then((r) => {
      if (!r.ok) throw new Error(`audio/voice/index.json: HTTP ${r.status}`);
      return r.json().then(clipSets);
    });
    this.have.catch(() => (this.have = null)); // asked for again with the next call
    return this.have;
  }
  /**
   * Fetches and decodes a whole call first, then says it: nothing is loaded while it runs.
   * @param {object} call see sentence()
   * @param {{on?: 'car'|'near'|'far', level?: number, muffle?: number}} how
   */
  async say(call, { on = 'car', level = 1, muffle } = {}) {
    if (!this.s.on) return;
    let turn = 0;
    try {
      const have = await this.ready();
      turn = ++this.turn[on];
      this.waiting[on] = true;
      const list = sentence(call, have);
      const clips = await Promise.all(list.map((x) => this.clip(x.file)));
      if (turn !== this.turn[on] || (on !== 'car' && this.speaking)) return;
      if (on === 'car') for (const k of ['near', 'far']) this.quiet(k);
      const sp = this.speakers[on];
      sp.hush(0.02);
      sp.level(level, muffle, 0.01);
      sp.play(clips, list);
    } catch (e) {
      console.error('Announcement could not be played', e);
    } finally {
      if (this.waiting && turn === this.turn[on]) this.waiting[on] = false;
    }
  }
  clip(file) {
    const kept = this.cache.get(file);
    if (kept) this.cache.delete(file); // put back at the end: the least used one leaves first
    const clip = kept || this.s.fetchClip(`audio/voice/${file}.mp3`).then(speech);
    this.cache.set(file, clip);
    if (!kept) clip.catch(() => this.cache.delete(file));
    if (this.cache.size > KEPT) this.cache.delete(this.cache.keys().next().value);
    return clip;
  }
  /** how loud and how muffled a station loudspeaker is from where the listener stands now */
  hear(on, level, muffle) {
    const sp = this.speakers?.[on];
    if (sp?.speaking) sp.level(level, muffle);
  }
  layout(k) {
    this.speakers?.near.layout(k);
    this.speakers?.far.layout(1 - k);
  }
  quiet(on) {
    if (!this.speakers) return;
    this.turn[on]++;
    this.waiting[on] = false;
    this.speakers[on].hush(0.9);
  }
  stop() {
    for (const k of Object.keys(SPEAKERS)) this.quiet(k);
  }
  /** "next station ..." @param {string} code @param {boolean} last the train ends there @param {number} level 0..1 */
  next(code, last, level = 1) {
    return this.say({ kind: 'next', code, last, ...this.rider?.next?.(code, last) }, { level: level * CAR_LEVEL });
  }
  /** what train this is, said before it starts */
  depart(to, fast, level = 1) {
    return this.say({ kind: 'depart', sys: 'CR', cars: 12, to, fast, ...this.rider?.train?.() }, { level: level * CAR_LEVEL });
  }
  /** a fast train that has just set off: where it stops next, and between which stations it does not. @param {string} code @param {[string, string]} skip @param {string} sys @param {number} level 0..1 */
  runThrough(code, skip, sys, level = 1) {
    return this.say({ kind: 'next', sys, code, skip }, { level: level * CAR_LEVEL });
  }
}
