// What a station's announcer says and when, decided from the trains that are really about.
// StationDesk is the person at the microphone of one station; PlatformCalls puts the listener on the platform or in the train beside it.
import { givenAt } from '../sim/platforming.js';
import { expressClip, sayableDelay, SAFETY } from '../audio/announce.js';
import { rng } from '../sim/random.js';
import { nextService } from '../sim/turnaround.js';
import { isEmpty } from '../sim/empties.js';
import { alongside } from '../world/alongside.js';

const RANGE = 340; // metres from the middle of a station at which its loudspeakers can still be made out
const HALF = 140; // metres from the middle of a platform to its end
const ENTERING = 300; // metres before the stopping mark: the front of the train is at the platform
const SET_OFF = [120, 600]; // metres after a stop in which a fast train tells where it runs through
const LONG_ENOUGH = 2200; // metres between two stops that leave time for that call and for the one before arriving
const AT_HAND = 1500; // metres from which a train is judged by its speed and no longer by the timetable
const LOOK = 2600; // metres of approach the desk watches

/** a train sent to another platform here is called once more, with the new number */
const again = (t, s) => (givenAt(t, s.c) ? `at ${s.pf} ` : '');
/** How much is announced: 2 a big station, 1 an ordinary one, 0.5 a halt, where only the trains themselves are called. */
const BIG = new Set('CSMT BY DR CLA GC TNA DI KYN CCG MMCT DDR BA ADH BVI BSR VR'.split(' '));
const HALT = new Set('VGI SHLU NRL KHPI TLA KDV VSD ASO KSRA BVS PDI KLY DLV LWJ ATG THS KE OMB'.split(' '));
const EXPRESS_CALLED = new Set('CSMT DR TNA KYN MMCT DDR BVI'.split(' '));
/** @param {string} code @returns {number} how busy the announcer of a station is */
export const voiceOf = (code) => (HALT.has(code) ? 0.5 : BIG.has(code) ? 2 : 1);

/** how full of trains the hour is: 1 in the rush, little at night. @param {number} t seconds of the day */
export function hustle(t) {
  const h = (t / 3600) % 24;
  if (h < 4.2) return 0.12;
  if (h < 6 || h > 22.8) return 0.35;
  return (h > 7.5 && h < 11.2) || (h > 17 && h < 21) ? 1 : 0.65;
}

const OF = { CR: /^CR/, WR: /^WR/, HB: /^(HB|TH)/ }; // the routes of each railway in net.json
/** a station's place along the route that serves both ends of a stretch */
function route(net, sys, a, b) {
  const all = Object.entries(net.routes || {}).filter(([id]) => OF[sys]?.test(id)).map(([, r]) => r.codes); // prettier-ignore
  return all.find((r) => r.includes(a) && r.includes(b)) || net.order[sys] || [];
}
/** @returns {number} stations a train passes between two of its stops */
export function passed(net, sys, a, b) {
  const r = route(net, sys, a, b);
  const [i, j] = [r.indexOf(a), r.indexOf(b)];
  return i < 0 || j < 0 ? 0 : Math.max(0, Math.abs(i - j) - 1);
}

const MOST_RUNS = 5; // with more stretches than this it is shorter to name the stops
const LONG_RUN = 3; // stations passed that make a stretch worth a warning of its own
export const RECORDED = new Set('CSMT BY DR CLA GC VK BND TNA DI KYN'.split(' ')); // Central stations whose names the announcer says on the recordings; script.mjs and cuts.py make the clips that go with them

/** the longest stretches without a stop that can be named, in the order they come */
function longRuns(net, sys, codes, jumps, most) {
  const far = (i) => passed(net, sys, codes[i - 1], codes[i]);
  return jumps
    .filter((i) => far(i) >= LONG_RUN && RECORDED.has(codes[i - 1]) && RECORDED.has(codes[i]))
    .sort((a, b) => far(b) - far(a))
    .slice(0, most)
    .sort((a, b) => a - b)
    .map((i) => [codes[i - 1], codes[i]]);
}

/**
 * Where a train stops from here on and where it does not. There is an answer for every train with a stop still to come.
 * Central trains are told by their stops, Western ones by the stretches they run through, as on the recordings.
 * @param {object} net the network @param {string} sys 'CR', 'WR' or 'HB' @param {string[]} codes its stops from here on
 * @returns {{all?: boolean, upTo?: string, halts?: string[], thenAll?: boolean, runs?: [string, string][]}} what stopClauses() of announce.js reads
 */
export function onward(net, sys, codes) {
  const jumps = [];
  for (let i = 1; i < codes.length; i++) if (passed(net, sys, codes[i - 1], codes[i])) jumps.push(i);
  if (!jumps.length) return codes.length > 1 ? { all: true } : {};
  const last = jumps.at(-1);
  const thenAll = last < codes.length - 1;
  const every = jumps.map((i) => [codes[i - 1], codes[i]]);
  if (sys === 'WR' && jumps.length <= MOST_RUNS) return { runs: every, thenAll };
  const slow = codes.slice(0, jumps[0]).findLastIndex((c) => RECORDED.has(c)); // the last stop that can be named up to which it calls everywhere
  const upTo = slow > 1 ? codes[slow] : '';
  const halts = codes.slice(upTo ? slow + 1 : 1, thenAll ? last + 1 : last); // the last station has been named as where the train goes
  if (!halts.length) return { upTo, halts, thenAll, runs: every };
  return { upTo, halts, thenAll, runs: longRuns(net, sys, codes, jumps, halts.length > 4 ? 1 : 2) }; // a long list of stops leaves time for one
}

const clock = (s) => [Math.floor((s / 3600) % 24), Math.floor((s / 60) % 60)];

/** The announcer of one station. */
export class StationDesk {
  /** @param {object} sim the running traffic @param {string} code @param {number} [seed] */
  constructor(sim, code, seed = 1) {
    this.sim = sim;
    this.code = code;
    this.rand = rng(seed + code.charCodeAt(0) * 31 + code.charCodeAt(1) * 7);
    this.said = new Map(); // what was announced, and when
    this.last = '';
    this.latest = null; // the call itself
    this.nextIdle = sim.t + 20 + this.rand() * 60;
    this.about = Math.floor(this.rand() * SAFETY.length);
  }
  /**
   * The most pressing thing to say now, or null.
   * @param {(call: object) => boolean} [fit] calls that may be made now
   * @returns {?{key: string, urgent: number, call: object}} urgent: 3 a train running through, 2 a train at hand, 1 may wait
   */
  poll(fit = () => true) {
    const voice = voiceOf(this.code);
    let best = null;
    for (const t of this.sim.trains) {
      const c = this.aboutTrain(t, voice);
      if (!c || this.said.has(c.key) || !this.unlikeLast(c.call) || !fit(c)) continue;
      if (!best || c.urgent > best.urgent || (c.urgent === best.urgent && c.eta < best.eta)) best = c;
    }
    return best || this.idle(voice, fit);
  }
  /** remembers that a call was made */
  done(c) {
    this.said.set(c.key, this.sim.t);
    this.last = this.text(c.call);
    this.latest = c.call;
    if (c.call.kind === 'safety') this.about++;
    this.nextIdle = Math.max(this.nextIdle, this.sim.t + 45);
    for (const [k, t] of this.said) if (this.sim.t - t > 2400) this.said.delete(k);
  }
  /** never the same sentence twice running: a second train like the last is told apart by its time, and one due in the same minute has been called with it */
  unlikeLast(call) {
    if (call.kind !== 'local' || this.what(call) !== this.what(this.latest)) return this.text(call) !== this.last;
    if (String(call.time) === String(this.latest.time)) return false;
    call.sayTime = true;
    return true;
  }
  what(call) {
    return call ? [call.kind, call.at, call.pf, call.to, call.fast, call.no, call.about].join(' ') : '';
  }
  text(call) {
    return `${this.what(call)} ${call.sayTime || call.kind === 'late' ? call.time : ''}`;
  }
  /** what there is to say about one train */
  aboutTrain(t, voice) {
    if (t.gone || t.crashed) return null;
    const i = t.stops.findIndex((s, k) => k >= t.si && s.c === this.code);
    if (i < 0) return this.through(t);
    const s = t.stops[i];
    if (!s.pf || i > t.si + 6 || (isEmpty(t.trip) && !t.trip.nx)) return null;
    const here = i === t.si && t.state === 'dwell';
    const away = s.p - t.p;
    const eta = here ? 0 : this.eta(t, s, away);
    if (t.express) return this.express(t, s, eta, here);
    if (i === t.stops.length - 1) return this.ending(t, s, eta, away, here);
    if (here) return i === 0 ? this.starting(t, s) : null;
    return this.behind(t, s, i, eta, voice) || this.arriving(t, s, i, eta, away);
  }
  /** seconds until a train is in: from its place and speed once it is on its way here, before that from the timetable and its delay */
  eta(t, s, away) {
    const least = away / 24;
    if (t.state !== 'dwell' && away < AT_HAND && t.v > 3) return Math.max(least, away / t.v);
    return Math.max(least, s.a + Math.max(0, t.delay) - this.sim.t);
  }
  local(t, s, i, more) {
    const call = { kind: 'local', sys: t.sys, pf: s.pf, to: t.trip.to, fast: !!t.trip.f, cars: t.cars, ac: !!t.rake.ac, ...more };
    return { ...call, ...onward(this.sim.net, t.sys, t.stops.slice(i).map((x) => x.c)) }; // prettier-ignore
  }
  /** a local one to three minutes out at a big station, or just coming in */
  arriving(t, s, i, eta, away) {
    if (eta > (voiceOf(this.code) > 1 ? 150 : 95) || away > LOOK || eta < 12) return null;
    const call = this.local(t, s, i, { at: 'come', time: clock(s.d) });
    return { key: `come ${again(t, s)}${t.id}`, urgent: 2, eta, call };
  }
  /** a local standing at the station it starts from */
  starting(t, s) {
    const left = s.d - this.sim.t;
    if (left > 150 || left < 22) return null;
    return { key: `start ${t.id}`, urgent: 2, eta: left, call: this.local(t, s, 0, { at: 'stand', time: clock(s.d) }) };
  }
  /** a local at the end of its line is called by where it goes next, as the announcers do; only one that goes to the sidings "terminates here" */
  ending(t, s, eta, away, here) {
    if (here ? t.v > 0.1 : eta > 60 || away > LOOK || eta < 8) return null;
    const next = nextService(this.sim, t);
    if (!next || isEmpty(next)) return here ? null : { key: `ends ${t.id}`, urgent: 2, eta, call: { kind: 'ends', sys: t.sys, pf: s.pf, at: 'come' } };
    const [, minute] = next.s[0];
    const call = { kind: 'local', sys: t.sys, pf: s.pf, to: next.to, fast: !!next.f, cars: t.cars, ac: !!t.rake.ac, time: clock(minute * 60) };
    const on = onward(this.sim.net, t.sys, next.s.map((x) => x[0])); // prettier-ignore
    return { key: `${here ? 'turns' : 'ends'} ${t.id}`, urgent: 2, eta: here ? 1 : eta, call: { ...call, ...on, at: here ? 'stand' : 'come' } };
  }
  behind(t, s, i, eta, voice) {
    const minutes = t.delay / 60;
    if (voice < 1 || minutes < 4.5 || minutes > 40 || eta < 100 || eta > 540) return null;
    const call = this.local(t, s, i, { kind: 'late', at: 'come', time: clock(s.d), late: sayableDelay(minutes) });
    return { key: `late ${t.id}`, urgent: 1, eta, call };
  }
  express(t, s, eta, here) {
    const starts = t.stops[0] === s && here;
    if (!EXPRESS_CALLED.has(this.code) || starts || here || eta > 230 || eta < 15) return null;
    return {
      key: `express ${again(t, s)}${t.id}`,
      urgent: 2,
      eta,
      call: { kind: 'express', sys: t.sys, pf: s.pf, no: String(t.id).slice(0, 5), name: expressClip(t.trip.nm) },
    };
  }
  /** a train closing on a platform it will not stop at */
  through(t) {
    if (t.v < 9 || !t.path) return null;
    const p = this.placeOn(t);
    if (!p) return null;
    const eta = (p.p - HALF - t.p) / t.v;
    if (eta < 7 || eta > 32) return null;
    return { key: `through ${t.id}`, urgent: 3, eta, call: { kind: 'through', sys: t.sys, pf: p.pf } };
  }
  /** where a train's road meets this station, if there is a platform beside it; worked out once per train */
  placeOn(t) {
    const kept = (t.passes ||= new Map());
    if (!kept.has(this.code)) {
      let found = null;
      for (const c of t.path.pc) {
        const s = c.line.st[this.code];
        if (s === undefined || s < c.s0 || s > c.s1) continue;
        const pf = this.sim.net.platform(c.line, this.code);
        if (pf) found = { p: c.p0 + s - c.s0, pf };
      }
      kept.set(this.code, found);
    }
    return kept.get(this.code);
  }
  /** between trains: a word about safety */
  idle(voice, fit) {
    if (this.sim.t < this.nextIdle || voice < 1) return null;
    const busy = hustle(this.sim.t);
    this.nextIdle = this.sim.t + (110 + 200 * this.rand()) / Math.max(0.3, busy);
    if (busy < 0.3) return null;
    const call = { kind: 'safety', about: SAFETY[this.about % SAFETY.length] };
    const c = { key: `safety ${this.about}`, urgent: 0, eta: 0, call };
    return fit(c) ? c : null;
  }
  /** seconds of quiet the announcer leaves after a call */
  breath() {
    return (3 + 9 * this.rand()) / Math.max(0.25, hustle(this.sim.t)) / Math.max(0.6, voiceOf(this.code));
  }
}

const SOFT = { near: 0.36, far: 0.12 }; // a little below the train's own announcer, never above the train
const WALLS = { ac: { level: 0.5, muffle: 2600 }, open: { level: 0.85, muffle: 7000 }, none: { level: 1, muffle: 14000 } }; // closed doors, open doors and windows, on the platform
const AWAY = 0.62; // how loud a call for a train at another platform is
const ASIDE = 14; // seconds at least between two calls from the other railway's platforms
const ACROSS = 13; // metres: further than this the train is at another platform

export class PlatformCalls {
  constructor(game) {
    this.g = game;
    this.desks = new Map();
    this.tick = 3;
    this.rest = 5;
    this.pause = 9; // seconds until the platforms of the other railway may be heard
    this.at = {};
    game.ann.rider = { train: () => this.ownTrain(), next: (code) => this.ownStop(code) };
  }
  update(dt, pos) {
    this.rest -= dt;
    this.pause -= dt;
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = 0.5;
    this.fastRun();
    const st = this.ownStation();
    const { ann } = this.g;
    if (!st) {
      if (this.here) ann.quiet('near');
      if (this.here) ann.quiet('far');
      this.here = null;
      return;
    }
    if (this.here !== st.code) this.arriveAt(st.code);
    this.listen(st);
    if (ann.speaking) return;
    const near = ann.left('near');
    if (!near && this.rest <= 0) this.speak(st, pos, 'near');
    else if (near > 6 && near < 50 && !ann.left('far') && voiceOf(st.code) > 1) this.speak(st, pos, 'far');
    else if (!near && this.pause <= 0 && !ann.left('far')) this.across(st);
  }
  /** the station the player's train is drawing into or standing at. Those it runs through, and the one it has just left, keep silent. */
  ownStation() {
    const { p, stations } = this.g;
    const stop = p.t.stops[p.t.si];
    if (!stop || p.crashed || (p.t.state !== 'dwell' && stop.p - p.t.p > ENTERING)) return null;
    for (const st of stations.live.values()) if (st.code === stop.c && st.dist < RANGE) return st;
    return null;
  }
  arriveAt(code) {
    this.g.ann.quiet('near');
    this.g.ann.quiet('far');
    this.here = code;
    this.rest = Math.min(this.rest, 1.5);
    this.g.ann.layout(((code.charCodeAt(0) * 17 + code.charCodeAt(1) * 5) % 100) / 100);
  }
  desk(code, sim = this.g.sim) {
    const key = `${sim.sys} ${code}`;
    if (!this.desks.has(key)) this.desks.set(key, new StationDesk(sim, code, sim.o.seed));
    return this.desks.get(key);
  }
  /** a call from the platforms of the other railway at this station, heard from over there between the calls on this side */
  across(st) {
    for (const sim of this.g.neighbours?.sims.values() ?? []) {
      const desk = this.desk(st.code, sim);
      const c = desk.poll((x) => x.urgent === 2);
      if (!c) continue;
      desk.done(c);
      this.pause = ASIDE + desk.breath();
      this.at.far = AWAY;
      this.g.ann.say(c.call, { on: 'far', ...this.loudness(st, 'far') });
      return;
    }
    this.pause = 2;
  }
  speak(st, pos, on) {
    const desk = this.desk(st.code);
    // the second loudspeaker only carries calls from other platforms, and only for trains that are really coming
    const c = desk.poll((x) => x.call.kind !== 'through' && (on === 'near' || (x.urgent === 2 && this.aside(st, x.call.pf, pos) > ACROSS)));
    if (!c) return;
    desk.done(c);
    if (on === 'near') this.rest = 3 + desk.breath();
    this.at[on] = c.call.pf && this.aside(st, c.call.pf, pos) > ACROSS ? AWAY : 1;
    const { level, muffle } = this.loudness(st, on);
    this.g.ann.say(c.call, { on, level, muffle });
  }
  /** metres sideways from the listener to the track of a platform */
  aside(st, pf, pos) {
    const side = st.sides.find((s) => this.g.net.platform(s.line, st.code) === pf);
    if (!side) return ACROSS * 2;
    const a = side.line.at(side.s0, (this.spot ||= {}));
    return Math.abs((pos.x - a.x) * a.ty - (-pos.z - a.y) * a.tx);
  }
  /** what reaches the ear, on the platform or through the windows and walls of a coach */
  loudness(st, on) {
    const { cams, p } = this.g;
    const wall = WALLS[!cams.inside ? 'none' : p.t.rake.ac ? 'ac' : 'open'];
    const far = Math.max(0, 1 - st.dist / (RANGE * 1.06)) ** 0.8;
    return { level: SOFT[on] * wall.level * far * (this.at[on] || 1), muffle: wall.muffle };
  }
  listen(st) {
    for (const on of ['near', 'far']) {
      const { level, muffle } = this.loudness(st, on);
      this.g.ann.hear(on, level, muffle);
    }
  }

  /* ---------- the train's own announcer ---------- */

  /** what the call before the start says about the player's train */
  ownTrain() {
    const t = this.g.p.t;
    return { sys: t.sys, to: t.trip.to, fast: !!t.trip.f, cars: t.cars, ac: !!t.rake.ac, ...onward(this.g.net, t.sys, t.stops.slice(t.si).map((s) => s.c)) }; // prettier-ignore
  }
  /** doors and gap at the next station */
  ownStop(code) {
    const t = this.g.p.t;
    const door = t.rake.autoDoors ? this.doorSide(t, code) : '';
    this.stopsCalled = (this.stopsCalled || 0) + 1;
    return { door, gap: !!t.rake.ac && this.stopsCalled % 3 === 1 };
  }
  /** @returns {'l'|'r'|''} on which side of the train the platform lies; '' where there is one on both sides */
  doorSide(t, code) {
    const s = t.stops.find((x) => x.c === code && x.p >= t.p - 30);
    if (!s) return '';
    const { line: track } = t.path.piece(s.p);
    const line = track.over || track; // a track lent to the other direction has the platforms of the line below it, on the other hand
    const sides = this.g.net.plats.filter((r) => r[0] === code && (r[1] === line.id || r[2] === line.id)).map((r) => platformSide(this.g.net, line, r, code));
    const known = new Set(sides.filter(Boolean));
    if (known.size !== 1) return '';
    const [side] = known;
    return track.over ? { l: 'r', r: 'l' }[side] : side;
  }
  /** each time a fast train sets off past stations it does not serve, it says where it stops next and between which stations it does not */
  fastRun() {
    const { p, ann, cams, net } = this.g;
    const t = p.t;
    if (this.ranTo === t.si || t.si < 2 || t.state === 'dwell' || t.v < 5) return; // the first stretch was part of the call before the start
    const [a, b] = [t.stops[t.si - 1], t.stops[t.si]];
    if (!b || ann.speaking || t.p - a.p < SET_OFF[0] || t.p - a.p > SET_OFF[1] || b.p - a.p < LONG_ENOUGH) return;
    this.ranTo = t.si;
    if (passed(net, t.sys, a.c, b.c)) ann.runThrough(b.c, [a.c, b.c], t.sys, cams.inside ? 1 : 0.4);
  }
}

/** which side of a track, seen in its direction of travel, a platform row [code, line, line, ...] of the network lies on */
function platformSide(net, line, [, l, r], code) {
  const s = line.st[code];
  if (s === undefined) return '';
  const other = net.lines[l === line.id ? r : l];
  if (other) {
    const a = line.at(s, {});
    const q = other.at(other.project(a.x, a.y).s, {});
    return (q.x - a.x) * a.ty - (q.y - a.y) * a.tx > 0 ? 'r' : 'l';
  }
  // a platform with one edge lies away from the nearest track
  const tracks = alongside(Object.values(net.lines), line, s, 40).filter((q) => q.line !== line); // prettier-ignore
  const near = tracks.sort((p, q) => Math.abs(p.off) - Math.abs(q.off))[0];
  return near && near.off > 0 ? 'l' : 'r';
}
