// When the motormen of other trains use the horn. They do it where the rule book and good sense ask for it, and each one a little differently.
const RANGE = 620; // metres beyond which a horn is lost in the noise of the city
const EVERY = 0.2; // seconds between looks
const DARK = 2; // Path.flag of a tunnel
const BLIND = 1 / 900; // curves sharper than this hide what is coming

/** how different motormen sound off: seconds per blast */
const TOOTS = [[0.22], [0.2, 0.25], [0.45], [0.18, 0.5], [0.7], [0.3, 0.2]];
const LONG = [[0.9], [1.4], [0.5, 1.1]];
const URGENT = [
  [0.35, 0.3, 0.9],
  [0.6, 1.2],
];

/** a repeatable 0..1 for one train and one occasion */
function odds(id, n) {
  let k = n * 7919;
  for (const c of String(id)) k = (Math.imul(k, 31) + c.charCodeAt(0)) | 0;
  const x = Math.sin(k * 0.0137) * 43758.5453;
  return x - Math.floor(x);
}

/** a train coming the other way, about to go by the listener's train */
function meeting(o, own, gap) {
  if (!own || o.dir === own.dir || gap < 50 || gap > 260 || o.v < 7) return null;
  const blind = Math.abs(o.path.curv(o.p + 60)) > BLIND;
  return { key: 'meet', chance: o.express ? 0.45 : blind ? 0.4 : 0.2, set: TOOTS };
}
/** running through a platform full of people without stopping */
function runThrough(o, line, s) {
  if (o.v < 9) return null;
  for (const [code, at] of line.stations) {
    const ahead = at - s;
    if (ahead < 170 || ahead > 420 || o.stops.some((q) => q.c === code)) continue;
    return { key: `through ${code}`, chance: o.express ? 0.85 : 0.6, set: LONG };
  }
  return null;
}
/** people or cattle on the line */
function trespass(o, line, s, events) {
  for (const e of events) {
    if (e.line !== line.id || !/^(Trespassers|Cattle)/.test(e.text || '')) continue;
    if (e.s0 - s > 40 && e.s0 - s < 320) return { key: `people ${Math.round(e.s0)}`, chance: 0.95, set: URGENT };
  }
  return null;
}
function tunnel(o) {
  if (o.v < 4 || o.path.flag(o.p) === DARK || o.path.flag(o.p + 160) !== DARK) return null;
  return { key: `tunnel ${Math.round(o.p / 600)}`, chance: 0.85, set: LONG };
}

/** @typedef {{train: object, why: string, blasts: number[], pitch: number, along: number, off: number, closing: number}} Toot */
export class Motormen {
  constructor() {
    this.wait = 0;
    this.spot = {}; // scratch
    this.done = new WeakMap(); // train: occasions already decided, one way or the other
  }
  /**
   * @param {number} dt @param {{trains: object[], events: object[]}} sim @param {object | null} own the train the listener rides on, if any
   * @param {{x: number, y: number, vx: number, vy: number}} me listener on the map @returns {Toot[]} horns sounded at this moment
   */
  update(dt, sim, own, me) {
    this.wait -= dt;
    if (this.wait > 0) return [];
    this.wait = EVERY;
    const out = [];
    for (const o of sim.trains) {
      o.honked = true; // decided here and nowhere else
      if (o.player || o.v < 3) continue;
      const toot = this.look(o, sim, own, me);
      if (toot) out.push(toot);
    }
    return out;
  }
  look(o, sim, own, me) {
    const at = o.path.at(o.p, this.spot);
    const along = (me.x - at.x) * at.tx + (me.y - at.y) * at.ty; // listener is this far ahead of its front
    const off = Math.abs((me.x - at.x) * at.ty - (me.y - at.y) * at.tx);
    if (Math.hypot(along, off) > RANGE) return null;
    const piece = o.path.piece(o.p);
    const s = piece.s0 + o.p - piece.p0;
    const beside = off < 22;
    const cause = trespass(o, piece.line, s, sim.events) || tunnel(o) || runThrough(o, piece.line, s) || (beside && meeting(o, own, along));
    if (!cause || !this.first(o, cause.key)) return null;
    const n = cause.key.length + (this.done.get(o).size << 4);
    if (odds(o.id, n) > cause.chance) return null;
    const blasts = cause.set[Math.floor(odds(o.id, 5) * cause.set.length)];
    return {
      train: o,
      why: cause.key.split(' ')[0],
      blasts: blasts.map((x, i) => x * (0.85 + 0.3 * odds(o.id, n + i + 1))),
      pitch: (o.express ? 0.86 : 0.95) + 0.12 * odds(o.id, 3),
      along,
      off,
      closing: o.v - (me.vx * at.tx + me.vy * at.ty),
    };
  }
  /** each occasion is decided once */
  first(o, key) {
    if (!this.done.has(o)) this.done.set(o, new Set());
    const seen = this.done.get(o);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }
}
