// People on their feet. Each one moves on its own turn, and only to where nobody else is: so two people never share a place,
// however thick the crowd. A step that is blocked is tried a little to the side, and those who only wait make room.
import { FOLK } from './wardrobe.js';

/** nobody's middle comes nearer to another's than this, metres */
export const APART = 0.45;
export const M = { wait: 0, come: 1, stage: 2, enter: 3, inside: 4, cross: 5, run: 6, leave: 7, climb: 8, descend: 9, aside: 10 };
const TURNS = [0, 0.45, -0.45, 0.95, -0.95, 1.45, -1.45, 2.1, -2.1];
const BIN = 1;

/** one person on a platform; made once and used again for others */
class Walker {
  constructor() {
    this.link = null;
  }
  reset(face, who, d, o, m) {
    this.face = face;
    this.who = who;
    this.d = d;
    this.o = o;
    this.m = m;
    this.td = d;
    this.to = o;
    this.v = 0; // speed over the platform, m/s
    this.hd = 0; // where they walk or face, angle from `d` towards `o`
    this.phase = who * 0.37;
    this.pace = FOLK.pace[who];
    this.stuck = 0;
    this.side = who & 1 ? 1 : -1; // the side they try first when somebody is in the way
    this.spot = null;
    this.door = -1;
    this.lane = 0;
    this.e = 0; // on the way through a door: metres from the platform's edge
    this.held = false; // moves with the train
    this.back = false; // got down only to let others out
    this.limit = 0;
    this.skip = null;
    this.time = 0;
    this.way = null;
    this.was = m; // what they did before stepping aside, and where
    this.hold = d;
    this.holdO = o;
    this.gone = false;
    return this;
  }
}
const pool = [];
/** a person from the store */
export const enlist = (...a) => (pool.pop() || new Walker()).reset(...a);
/** back into the store */
export function release(a) {
  if (a.spot) a.spot.taken = false;
  a.spot = null;
  a.way = null;
  a.link = null;
  pool.push(a);
}
/** finds who is near a place quickly: everybody is listed by the metre of the platform they are on */
export class Near {
  constructor(from, to) {
    this.from = from - 20;
    this.bins = new Array(Math.ceil((to - from + 40) / BIN)).fill(null);
  }
  bin(d) {
    return Math.max(0, Math.min(this.bins.length - 1, Math.floor((d - this.from) / BIN)));
  }
  clear() {
    this.bins.fill(null);
  }
  add(a) {
    const i = this.bin(a.d);
    a.link = this.bins[i];
    this.bins[i] = a;
  }
  /** somebody nearer than r to (d, o) other than a, or null */
  hit(a, d, o, r) {
    const i = this.bin(d);
    for (let k = Math.max(0, i - 1); k <= i + 1 && k < this.bins.length; k++)
      for (let b = this.bins[k]; b; b = b.link) {
        if (b === a || b.gone) continue;
        const x = b.d - d;
        const y = b.o - o;
        if (x * x + y * y < r * r) return b;
      }
    return null;
  }
}
/** can a go to (d, o)? not into somebody, not further into something solid or over the edge */
export function free(near, ground, a, d, o) {
  const b = near.hit(a, d, o, APART);
  if (b) return false;
  const deep = ground.inside(d, o);
  return deep === 0 || deep < ground.inside(a.d, a.o) - 1e-6;
}
/**
 * One step towards the target at up to speed v.
 * @returns {boolean} true once there
 */
export function stepTo(near, ground, a, v, dt) {
  const dx = a.td - a.d;
  const dy = a.to - a.o;
  const l = Math.hypot(dx, dy);
  if (l < 0.04) {
    a.v = 0;
    return true;
  }
  const want = Math.min(v, l * 3.5 + 0.25);
  a.v += Math.max(-5 * dt, Math.min(3 * dt, want - a.v));
  const s = Math.min(l, a.v * dt);
  if (s <= 0) return false;
  const h = Math.atan2(dy, dx);
  const ahead = Math.min(l, 0.32);
  // first a way that stays open for a pace, then any way at all
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < (pass ? TURNS.length : 7); i++) {
      const b = h + TURNS[i] * a.side;
      const [c, n] = [Math.cos(b), Math.sin(b)];
      if (!pass && !free(near, ground, a, a.d + c * ahead, a.o + n * ahead)) continue;
      if (!free(near, ground, a, a.d + c * s, a.o + n * s)) continue;
      a.d += c * s;
      a.o += n * s;
      if (TURNS[i] < 0) a.side = -a.side; // keeps going round the same side
      turn(a, b, dt);
      a.stuck = i > 4 ? a.stuck + dt * 0.5 : Math.max(0, a.stuck - dt);
      return l - s < 0.04;
    }
  a.v = 0;
  a.stuck += dt;
  if (a.stuck > 0.35) makeRoom(near, a, h);
  return false;
}
/** turns towards a heading, not in one jerk */
export function turn(a, to, dt, rate = 7) {
  let x = (to - a.hd) % (Math.PI * 2);
  if (x > Math.PI) x -= Math.PI * 2;
  if (x < -Math.PI) x += Math.PI * 2;
  a.hd += Math.max(-rate * dt, Math.min(rate * dt, x));
}
/** whoever stands idly in the way of a takes a step aside */
function makeRoom(near, a, h) {
  const b = near.hit(a, a.d + Math.cos(h) * 0.35, a.o + Math.sin(h) * 0.35, APART);
  if (!b || (b.m !== M.wait && b.m !== M.stage) || (b.spot && b.spot.sit)) return;
  const s = (b.d - a.d) * -Math.sin(h) + (b.o - a.o) * Math.cos(h) > 0 ? 1 : -1;
  b.was = b.m;
  b.m = M.aside;
  b.time = 1.6;
  b.hold = b.td;
  b.holdO = b.to;
  b.td = b.d - Math.sin(h) * s * 0.55 + Math.cos(h) * 0.15;
  b.to = b.o + Math.cos(h) * s * 0.55 + Math.sin(h) * 0.15;
}
/** those who stepped aside go back after a moment */
export function returnFromAside(near, ground, a, dt) {
  a.time -= dt;
  stepTo(near, ground, a, 0.9, dt);
  if (a.time > 0) return;
  a.m = a.was;
  a.td = a.hold;
  a.to = a.holdO;
}
